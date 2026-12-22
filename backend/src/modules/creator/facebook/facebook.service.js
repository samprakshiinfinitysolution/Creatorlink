import crypto from "crypto";
import mongoose from "mongoose";
import createApiError from "../../../utils/ApiError.js";
import {
    getSigningSecret,
    generateOAuthState,
    consumeOAuthState,
    getVerifiedOriginFromState,
    generateAccountSelectionTicket,
    parseAndVerifySelectionTicket,
    CLAIM_LEASE_DURATION_MS,
    normalizeOAuthOrigin
} from "./facebookOAuthState.helper.js";
import FacebookOAuthState from "./facebookOAuthState.model.js";
import { encryptToken, decryptToken } from "../../../utils/helpers/encryption.helper.js";
import FacebookAccount from "./facebook.model.js";
import FacebookProfile from "./facebookProfile.model.js";
import CreatorProfile from "../profile/profile.model.js";
import { invalidateHomepageCache } from "../../homepage/homepage.service.js";

const extractUsernameFromLink = (link) => {
    if (!link || typeof link !== "string") return "";
    try {
        const url = new URL(link);
        const pathname = url.pathname.replace(/^\/+|\/+$/g, "");
        if (pathname.toLowerCase() === "profile.php" || pathname.toLowerCase().startsWith("pages/")) {
            return "";
        }
        return pathname;
    } catch {
        return "";
    }
};

// In-flight concurrency lock for self-healing profile syncs
const activeSyncLocks = new Set();
const activeRefreshLocks = new Set();

// Helper to determine the configured frontend base URL without trailing slashes.
const getFrontendBaseUrl = () => {
    return (process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "");
};

const META_RATE_LIMIT_CODES = new Set([4, 17, 32, 613]);
const RETRY_DELAY_MS_BY_FAILURE_COUNT = [
    1 * 60 * 60 * 1000,   // 1st consecutive failure: 1 hour
    6 * 60 * 60 * 1000,   // 2nd consecutive failure: 6 hours
    24 * 60 * 60 * 1000   // 3rd+ consecutive failures: 24 hours
];

const sanitizeSyncErrorMessage = (err) => {
    const raw =
        (typeof err?.userFriendlyReason === "string" && err.userFriendlyReason.trim()) ||
        (typeof err?.message === "string" && err.message.trim()) ||
        "Facebook sync failed.";
    return raw
        .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
        .replace(/EA[A-Za-z0-9_-]{10,}/g, "[REDACTED_TOKEN]")
        .slice(0, 300);
};

const computeNextRetryDate = (consecutiveFailures, now = new Date()) => {
    const idx = Math.min(Math.max(Number(consecutiveFailures) || 1, 1), RETRY_DELAY_MS_BY_FAILURE_COUNT.length) - 1;
    const delayMs = RETRY_DELAY_MS_BY_FAILURE_COUNT[idx];
    return new Date(now.getTime() + delayMs);
};

/**
 * Standardized Meta Graph API error classification.
 * Strictly detects Code 190 (OAuthException - token invalidation / revocation / expiration)
 * and Meta rate-limit responses (HTTP 429 or Codes 4, 17, 32, 613).
 */
const classifyMetaError = (errorPayload, httpStatus = null) => {
    const isHttp429 = Number(httpStatus) === 429;

    if (!errorPayload || typeof errorPayload !== "object") {
        return {
            isInvalidToken: false,
            isRateLimited: isHttp429,
            code: null,
            subcode: null,
            type: isHttp429 ? "RateLimitException" : "UnknownError",
            metaMessage: isHttp429 ? "Meta Graph API rate limit reached." : "Unknown Meta API error.",
            userFriendlyReason: isHttp429 ? "Meta API rate limit reached. Please try again later." : "Meta API request failed."
        };
    }

    const rawError = errorPayload.error || errorPayload;
    const code = Number.isInteger(Number(rawError.code)) ? Number(rawError.code) : null;
    const subcode = Number.isInteger(Number(rawError.error_subcode)) ? Number(rawError.error_subcode) : null;
    const type = typeof rawError.type === "string" ? rawError.type.trim() : "OAuthException";
    const metaMessage = typeof rawError.message === "string" ? rawError.message.trim() : "";
    const fbtraceId = typeof rawError.fbtrace_id === "string" ? rawError.fbtrace_id.trim() : null;
    const isRateLimited = isHttp429 || (code !== null && META_RATE_LIMIT_CODES.has(code));

    if (code === 190) {
        let userFriendlyReason = "Facebook access token has expired or is no longer valid. Please reconnect.";

        if (subcode === 458) {
            userFriendlyReason = "Facebook connection was revoked or the application was uninstalled.";
        } else if (subcode === 460) {
            userFriendlyReason = "Facebook session was reset or password was changed. Please reconnect.";
        } else if (subcode === 463) {
            userFriendlyReason = "Facebook access token has expired. Please reconnect.";
        } else if (subcode === 467) {
            userFriendlyReason = "Facebook access token has been invalidated or user logged out.";
        }

        return {
            isInvalidToken: true,
            isRateLimited: false,
            code,
            subcode,
            type,
            metaMessage,
            userFriendlyReason,
            fbtraceId
        };
    }

    return {
        isInvalidToken: false,
        isRateLimited,
        code,
        subcode,
        type,
        metaMessage,
        userFriendlyReason: isRateLimited
            ? "Meta API rate limit reached. Please try again later."
            : (code === 10
                ? "Application does not have permission or capability for this action."
                : (metaMessage || "Meta API request failed.")),
        fbtraceId
    };
};

/**
 * Confirmed MongoDB server error signatures indicating transactions are not supported
 * by the current deployment topology (e.g. standalone mongod instance).
 */
const CONFIRMED_UNSUPPORTED_TRANSACTION_SIGNATURES = [
    /transaction numbers are only allowed on a replica set member or mongos/i,
    /cannot start a transaction on a standalone/i,
    /cannot run transaction on standalone/i,
    /this mongodb deployment does not support transactions/i,
    /transactions are not supported on standalone/i,
    /standalone instances do not support transactions/i
];

const isTransactionUnsupportedError = (err) => {
    if (!err) return false;
    const msg = typeof err.message === "string" ? err.message : "";
    if (!msg) return false;

    const matchesSignature = CONFIRMED_UNSUPPORTED_TRANSACTION_SIGNATURES.some((regex) => regex.test(msg));
    if (!matchesSignature) {
        return false;
    }

    const code = err.code;
    const codeName = typeof err.codeName === "string" ? err.codeName : "";
    const isIllegalOp = code === 20 || codeName === "IllegalOperation";

    return isIllegalOp || matchesSignature;
};

/**
 * Centrally handles Meta Graph API errors for Facebook.
 * Updates MongoDB status to EXPIRED if token is revoked/invalid (Code 190).
 */
const handleMetaGraphApiError = async (errorPayload, context = {}) => {
    const classification = classifyMetaError(errorPayload, context.httpStatus ?? null);
    const operation = context.operation || "MetaFacebookGraphApi";

    console.error(`[Meta Facebook Graph API Error] [${operation}]:`, {
        code: classification.code,
        subcode: classification.subcode,
        type: classification.type,
        message: classification.metaMessage,
        isInvalidToken: classification.isInvalidToken,
        isRateLimited: classification.isRateLimited,
        fbtraceId: classification.fbtraceId
    });

    if (classification.isInvalidToken) {
        const query = {};
        if (context.creatorId) {
            query.creator = context.creatorId;
        } else if (context.pageId) {
            query.pageId = context.pageId.toString().trim();
        }

        if (Object.keys(query).length > 0) {
            try {
                await FacebookAccount.findOneAndUpdate(
                    query,
                    {
                        $set: {
                            status: "EXPIRED",
                            disconnectionReason: classification.userFriendlyReason
                        }
                    }
                );
            } catch (dbErr) {
                console.error("[Meta Facebook Graph API Error] Failed to update account status to EXPIRED:", dbErr.message);
            }
        }
    }

    return classification;
};

// Generates the official Meta Unified Login OAuth authorization URL for Facebook Pages.
const generateFacebookConnectUrl = async (creatorId, origin = "settings") => {
    if (!creatorId) {
        throw createApiError(400, "Creator ID is required to generate Facebook connection URL.");
    }

    const appId = process.env.META_APP_ID;
    const configId = process.env.META_FACEBOOK_CONFIG_ID;
    const redirectUri = process.env.META_FACEBOOK_REDIRECT_URI;

    if (!appId || !configId || !redirectUri) {
        throw createApiError(
            500,
            "Meta Facebook integration is not properly configured. Missing required environment variables."
        );
    }

    const cleanOrigin = normalizeOAuthOrigin(origin);
    const state = await generateOAuthState(creatorId, cleanOrigin);

    const authUrl = new URL("https://www.facebook.com/dialog/oauth");
    authUrl.searchParams.set("client_id", appId.trim());
    authUrl.searchParams.set("config_id", configId.trim());
    authUrl.searchParams.set("display", "popup");
    authUrl.searchParams.set("override_default_response_type", "true");
    authUrl.searchParams.set("redirect_uri", redirectUri.trim());
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("state", state);

    return authUrl.toString();
};

// Exchanges Meta authorization code for a user access token via Graph API v27.0.
const exchangeMetaAuthorizationCode = async (code) => {
    if (!code || typeof code !== "string" || code.trim().length === 0) {
        throw new Error("Authorization code is required for token exchange.");
    }

    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    const redirectUri = process.env.META_FACEBOOK_REDIRECT_URI;

    if (!appId || !appSecret || !redirectUri) {
        throw new Error("Meta Facebook integration is missing required environment variables.");
    }

    const params = new URLSearchParams({
        client_id: appId.trim(),
        client_secret: appSecret.trim(),
        redirect_uri: redirectUri.trim(),
        code: code.trim()
    });

    const tokenUrl = `https://graph.facebook.com/v27.0/oauth/access_token?${params.toString()}`;

    let response;
    try {
        response = await fetch(tokenUrl, {
            method: "GET",
            headers: {
                Accept: "application/json"
            }
        });
    } catch {
        throw new Error("Network error occurred while contacting Meta OAuth service.");
    }

    let data;
    try {
        data = await response.json();
    } catch {
        throw new Error("Received malformed or non-JSON response from Meta OAuth service.");
    }

    if (
        !response.ok ||
        !data ||
        typeof data !== "object" ||
        Array.isArray(data) ||
        data.error ||
        typeof data.access_token !== "string" ||
        data.access_token.trim().length === 0
    ) {
        throw new Error("Meta OAuth service rejected the authorization code or failed to return a valid access token.");
    }

    let expiresIn = null;
    if (data.expires_in !== undefined && data.expires_in !== null) {
        const parsedExpiresIn = Number(data.expires_in);
        if (Number.isFinite(parsedExpiresIn) && parsedExpiresIn > 0) {
            expiresIn = Math.floor(parsedExpiresIn);
        }
    }

    const tokenType = typeof data.token_type === "string" && data.token_type.trim().length > 0
        ? data.token_type.trim().toLowerCase()
        : "bearer";

    let finalAccessToken = data.access_token.trim();

    // Exchange short-lived user token for a 60-day long-lived user token so Page tokens never expire
    try {
        const exchangeParams = new URLSearchParams({
            grant_type: "fb_exchange_token",
            client_id: appId,
            client_secret: appSecret,
            fb_exchange_token: finalAccessToken
        });
        const exchangeRes = await fetch(
            `https://graph.facebook.com/v27.0/oauth/access_token?${exchangeParams.toString()}`,
            { method: "GET" }
        );
        if (exchangeRes.ok) {
            const exchangeData = await exchangeRes.json().catch(() => null);
            if (exchangeData && typeof exchangeData.access_token === "string" && exchangeData.access_token.trim()) {
                finalAccessToken = exchangeData.access_token.trim();
                const longExpires = Number(exchangeData.expires_in);
                if (Number.isFinite(longExpires) && longExpires > 0) {
                    expiresIn = Math.floor(longExpires);
                }
            }
        }
    } catch {
        // Non-fatal fallback to initial access token
    }

    return {
        accessToken: finalAccessToken,
        tokenType,
        expiresIn
    };
};

const PAGE_GRANULAR_SCOPES = new Set(["pages_show_list", "pages_read_engagement"]);

const inspectMetaAccessToken = async (accessToken) => {
    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    if (!appId || !appSecret) throw new Error("Meta token inspection is not configured.");
    const url = new URL("https://graph.facebook.com/v27.0/debug_token");
    url.searchParams.set("input_token", accessToken);
    let response;
    try {
        response = await fetch(url, {
            headers: { Authorization: `Bearer ${appId.trim()}|${appSecret.trim()}`, Accept: "application/json" }
        });
    } catch {
        throw new Error("Network error occurred while verifying Facebook access token type.");
    }
    const payload = await response.json().catch(() => null);
    if (!response.ok || payload?.error || payload?.data?.is_valid !== true) {
        throw new Error("Meta could not verify the Facebook access token.");
    }

    const authorizedPageIdSet = new Set();
    const granularScopes = Array.isArray(payload.data.granular_scopes) ? payload.data.granular_scopes : [];
    for (const entry of granularScopes) {
        if (!entry || !PAGE_GRANULAR_SCOPES.has(entry.scope) || !Array.isArray(entry.target_ids)) {
            continue;
        }
        for (const targetId of entry.target_ids) {
            if (typeof targetId === "string" && targetId.trim().length > 0) {
                authorizedPageIdSet.add(targetId.trim());
            }
        }
    }

    return {
        type: typeof payload.data.type === "string" ? payload.data.type.toUpperCase() : "UNKNOWN",
        scopes: Array.isArray(payload.data.scopes) ? payload.data.scopes.filter((scope) => typeof scope === "string") : [],
        authorizedPageIds: Array.from(authorizedPageIdSet)
    };
};

// Facebook identity and granted scopes are fetched independently from Page discovery.
const fetchFacebookIdentity = async (accessToken, context = {}) => {
    const request = async (path, fields) => {
        const url = new URL(`https://graph.facebook.com/v27.0/${path}`);
        if (fields) url.searchParams.set("fields", fields);
        const response = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}`, Accept: "application/json" } });
        const data = await response.json().catch(() => null);
        if (!response.ok || data?.error) {
            if (data?.error) await handleMetaGraphApiError(data.error, { ...context, operation: `fetchFacebook${path}` });
            throw new Error(`Meta API rejected the request to fetch Facebook ${path}.`);
        }
        return data;
    };
    const [identity, permissionData] = await Promise.all([
        request("me", "id,name,picture.type(large)"),
        request("me/permissions")
    ]);
    if (typeof identity?.id !== "string" || typeof identity?.name !== "string") {
        throw new Error("Meta returned an invalid Facebook user identity.");
    }
    const permissions = Array.isArray(permissionData?.data)
        ? permissionData.data.filter((item) => item?.status === "granted").map((item) => item.permission).filter(Boolean)
        : [];
    return {
        facebookUserId: identity.id,
        name: identity.name,
        profilePictureUrl: identity.picture?.data?.url || "",
        permissions
    };
};

const persistFacebookIdentity = async (creatorId, identity, tokenData) => {
    const encryptedUserAccessToken = encryptToken(tokenData.accessToken);
    const tokenExpiresAt = tokenData.expiresIn ? new Date(Date.now() + tokenData.expiresIn * 1000) : null;
    return FacebookProfile.findOneAndUpdate(
        { creator: creatorId },
        { $set: { ...identity, encryptedUserAccessToken, tokenExpiresAt, status: "CONNECTED", disconnectionReason: "" } },
        { upsert: true, new: true, runValidators: true }
    );
};

// Fetches managed Facebook Pages via Meta Graph API v27.0 (/me/accounts) with bounded pagination.
const fetchManagedFacebookPages = async (accessToken, context = {}) => {
    if (!accessToken || typeof accessToken !== "string" || accessToken.trim().length === 0) {
        throw new Error("Access token is required for Facebook Pages discovery.");
    }

    const MAX_DISCOVERY_PAGES = 100;
    const BATCH_SIZE = 50;
    const rawPages = [];
    let currentCursor = null;
    let pagesFetched = 0;

    while (pagesFetched < MAX_DISCOVERY_PAGES) {
        const tokenModel = (process.env.META_FACEBOOK_TOKEN_MODEL || "user").trim().toLowerCase();
        const edge = tokenModel === "business_scoped_user" ? "me/assigned_pages" : "me/accounts";
        if (!["user", "business_scoped_user"].includes(tokenModel)) {
            throw new Error("META_FACEBOOK_TOKEN_MODEL must be user or business_scoped_user.");
        }
        const discoveryUrl = new URL(`https://graph.facebook.com/v27.0/${edge}`);
        // Note: 'username' is intentionally omitted from fields to prevent Meta API (#100) Tried accessing nonexisting field errors
        discoveryUrl.searchParams.set("fields", "id,name,category,link,tasks,access_token,followers_count,fan_count,picture");
        discoveryUrl.searchParams.set("limit", String(BATCH_SIZE));
        if (currentCursor) {
            discoveryUrl.searchParams.set("after", currentCursor);
        }

        let response;
        try {
            response = await fetch(discoveryUrl.toString(), {
                method: "GET",
                headers: {
                    Authorization: `Bearer ${accessToken.trim()}`,
                    Accept: "application/json"
                }
            });
        } catch {
            throw new Error("Network error occurred while discovering managed Facebook Pages.");
        }

        let data;
        try {
            data = await response.json();
        } catch {
            throw new Error("Received malformed or non-JSON response during Facebook Pages discovery.");
        }

        if (!response.ok || !data || data.error) {
            if (data && typeof data === "object" && data.error) {
                await handleMetaGraphApiError(data.error, {
                    ...context,
                    operation: "fetchManagedFacebookPages"
                });
            }
            throw new Error("Meta API rejected the request to discover managed Facebook Pages.");
        }

        if (!data || !Array.isArray(data.data)) {
            throw new Error("Invalid response format received from Meta Facebook Pages endpoint.");
        }

        pagesFetched++;
        rawPages.push(...data.data);

        const nextCursor = data?.paging?.cursors?.after;
        if (nextCursor && typeof nextCursor === "string" && nextCursor.trim().length > 0 && data?.paging?.next) {
            currentCursor = nextCursor.trim();
        } else {
            break;
        }
    }

    if (rawPages.length === 0) {
        const fallbackPageIds = Array.isArray(context.authorizedPageIds)
            ? Array.from(new Set(context.authorizedPageIds.filter((id) => typeof id === "string" && id.trim().length > 0).map((id) => id.trim())))
            : [];

        for (const targetPageId of fallbackPageIds) {
            try {
                const directUrl = new URL(`https://graph.facebook.com/v27.0/${encodeURIComponent(targetPageId)}`);
                directUrl.searchParams.set("fields", "id,name,category,link,access_token,followers_count,fan_count,picture");
                const directRes = await fetch(directUrl.toString(), {
                    method: "GET",
                    headers: {
                        Authorization: `Bearer ${accessToken.trim()}`,
                        Accept: "application/json"
                    }
                });
                const directData = await directRes.json().catch(() => null);
                if (
                    directRes.ok &&
                    directData &&
                    !directData.error &&
                    typeof directData.id === "string" &&
                    directData.id.trim() === targetPageId &&
                    typeof directData.name === "string" &&
                    directData.name.trim().length > 0
                ) {
                    rawPages.push(directData);
                } else {
                    console.warn(`[Facebook Direct Page Lookup Skipped] Page ID ${targetPageId} unavailable or invalid.`);
                }
            } catch (directErr) {
                console.warn(`[Facebook Direct Page Lookup Error] Page ID ${targetPageId}:`, directErr?.message || "Lookup failed");
            }
        }
    }

    if (rawPages.length === 0) return { pages: [], selectedPage: null, requiresSelection: false };

    const parsedPages = [];
    for (const page of rawPages) {
        if (
            !page ||
            typeof page !== "object" ||
            Array.isArray(page) ||
            typeof page.id !== "string" ||
            page.id.trim().length === 0 ||
            typeof page.name !== "string" ||
            page.name.trim().length === 0
        ) {
            throw new Error("Malformed Facebook Page record received from Meta Graph API.");
        }

        const pageId = page.id.trim();
        const pageName = page.name.trim();
        const pageUrl = typeof page.link === "string" ? page.link.trim() : "";
        const username = typeof page.username === "string" && page.username.trim().length > 0
            ? page.username.trim()
            : extractUsernameFromLink(pageUrl);
        const category = typeof page.category === "string" ? page.category.trim() : "";
        const pageAccessToken = typeof page.access_token === "string" ? page.access_token.trim() : "";
        const tasks = Array.isArray(page.tasks) ? page.tasks.filter((t) => typeof t === "string") : [];
        const followersCount = typeof page.followers_count === "number" && Number.isFinite(page.followers_count) && page.followers_count >= 0
            ? Math.floor(page.followers_count)
            : 0;
        const fanCount = typeof page.fan_count === "number" && Number.isFinite(page.fan_count) && page.fan_count >= 0
            ? Math.floor(page.fan_count)
            : 0;

        let profilePictureUrl = "";
        if (page.picture && typeof page.picture === "object") {
            if (page.picture.data && typeof page.picture.data.url === "string") {
                profilePictureUrl = page.picture.data.url.trim();
            }
        }

        parsedPages.push({
            id: pageId,
            name: pageName,
            username,
            category,
            link: pageUrl,
            pageUrl,
            accessToken: pageAccessToken,
            tasks,
            followersCount,
            fanCount,
            profilePictureUrl
        });
    }

    if (parsedPages.length === 1) {
        return {
            pages: parsedPages,
            selectedPage: parsedPages[0],
            requiresSelection: false
        };
    }

    return {
        pages: parsedPages,
        selectedPage: null,
        requiresSelection: true
    };
};

// Fetches latest verified profile & metrics for a specific Facebook Page.
const fetchFacebookPageProfile = async (pageId, pageAccessToken, context = {}) => {
    if (!pageId || typeof pageId !== "string" || pageId.trim().length === 0) {
        throw new Error("Facebook Page ID must be a non-empty string.");
    }

    if (!pageAccessToken || typeof pageAccessToken !== "string" || pageAccessToken.trim().length === 0) {
        throw new Error("Page access token is required to fetch Facebook Page profile.");
    }

    const cleanPageId = pageId.trim();
    // Note: 'username' is intentionally omitted from fields to prevent Meta API (#100) errors
    const profileUrl = `https://graph.facebook.com/v27.0/${encodeURIComponent(cleanPageId)}?fields=id,name,category,link,followers_count,fan_count,picture`;

    let response;
    try {
        response = await fetch(profileUrl, {
            method: "GET",
            headers: {
                Authorization: `Bearer ${pageAccessToken.trim()}`,
                Accept: "application/json"
            }
        });
    } catch {
        const netErr = new Error("Network error occurred while fetching Facebook Page profile.");
        netErr.operation = "fetchFacebookPageProfile";
        throw netErr;
    }

    let data;
    try {
        data = await response.json();
    } catch {
        const parseErr = new Error("Received malformed or non-JSON response while fetching Facebook Page profile.");
        parseErr.operation = "fetchFacebookPageProfile";
        throw parseErr;
    }

    if (!response.ok || !data || data.error) {
        let classification = null;
        if (data && typeof data === "object" && data.error) {
            classification = await handleMetaGraphApiError(data.error, {
                ...context,
                httpStatus: response?.status,
                pageId: cleanPageId,
                operation: "fetchFacebookPageProfile"
            });
        } else if (response?.status === 429) {
            classification = classifyMetaError(null, 429);
        }

        const metaError = new Error("Meta API rejected the request to fetch Facebook Page profile.");
        metaError.operation = "fetchFacebookPageProfile";
        metaError.status = response?.status;
        metaError.isRateLimited = Boolean(classification?.isRateLimited || response?.status === 429);
        if (data && typeof data === "object" && data.error) {
            metaError.metaCode = data.error.code;
            metaError.metaSubcode = data.error.error_subcode;
            metaError.metaMessage = data.error.message;
            metaError.fbtraceId = data.error.fbtrace_id;
            metaError.isInvalidToken = classification?.isInvalidToken || false;
            metaError.userFriendlyReason = classification?.userFriendlyReason || "";
        } else if (metaError.isRateLimited) {
            metaError.userFriendlyReason = classification?.userFriendlyReason || "Meta API rate limit reached.";
        }
        throw metaError;
    }

    if (!data || typeof data !== "object" || Array.isArray(data) || !data.id || data.id.toString().trim() !== cleanPageId) {
        throw new Error("Facebook Page profile payload mismatch or invalid ID returned.");
    }

    let profilePictureUrl = "";
    if (data.picture && typeof data.picture === "object") {
        if (data.picture.data && typeof data.picture.data.url === "string") {
            profilePictureUrl = data.picture.data.url.trim();
        }
    }

    const pageUrl = typeof data.link === "string" ? data.link.trim() : "";
    const username = typeof data.username === "string" && data.username.trim().length > 0
        ? data.username.trim()
        : extractUsernameFromLink(pageUrl);

    return {
        pageId: cleanPageId,
        pageName: typeof data.name === "string" ? data.name.trim() : "",
        username,
        category: typeof data.category === "string" ? data.category.trim() : "",
        pageUrl,
        followersCount: typeof data.followers_count === "number" && Number.isFinite(data.followers_count) && data.followers_count >= 0
            ? Math.floor(data.followers_count)
            : 0,
        fanCount: typeof data.fan_count === "number" && Number.isFinite(data.fan_count) && data.fan_count >= 0
            ? Math.floor(data.fan_count)
            : 0,
        ...(await (async () => {
            let averageViews = null;
            let latestViews = null;
            try {
                const videosUrl = new URL(`https://graph.facebook.com/v27.0/${encodeURIComponent(cleanPageId)}/videos`);
                videosUrl.searchParams.set("fields", "views");
                videosUrl.searchParams.set("limit", "15");
                videosUrl.searchParams.set("access_token", cleanToken);
                const videosRes = await fetch(videosUrl.toString(), { method: "GET" });
                if (videosRes.ok) {
                    const videosJson = await videosRes.json().catch(() => null);
                    const items = Array.isArray(videosJson?.data) ? videosJson.data : [];
                    const viewNums = items
                        .map((v) => v?.views)
                        .filter((v) => typeof v === "number" && Number.isFinite(v) && v >= 0);
                    if (viewNums.length > 0) {
                        averageViews = Math.round((viewNums.reduce((a, b) => a + b, 0) / viewNums.length) * 100) / 100;
                        latestViews = Math.floor(viewNums[0]);
                    }
                }
            } catch {
                // Non-fatal fallback
            }
            return { averageViews, latestViews };
        })()),
        profilePictureUrl
    };
};

// Persists Facebook Page connection with atomic claim fencing and cross-collection safety.
const persistFacebookConnection = async ({
    creatorId,
    tokenData,
    pageData,
    origin = "settings",
    claimContext = null
}) => {
    const frontendBaseUrl = getFrontendBaseUrl();
    const targetRoute = normalizeOAuthOrigin(origin);

    if (!creatorId) {
        const msg = "Creator ID is required for persistence.";
        return {
            success: false,
            message: msg,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(msg)}`
        };
    }

    if (
        !tokenData ||
        typeof tokenData !== "object" ||
        typeof tokenData.pageAccessToken !== "string" ||
        tokenData.pageAccessToken.trim().length === 0
    ) {
        const msg = "Page access token is required for persistence.";
        return {
            success: false,
            message: msg,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(msg)}`
        };
    }

    if (
        !pageData ||
        typeof pageData !== "object" ||
        typeof pageData.pageId !== "string" ||
        pageData.pageId.trim().length === 0 ||
        typeof pageData.pageName !== "string" ||
        pageData.pageName.trim().length === 0
    ) {
        const msg = "Valid Facebook Page data is required for persistence.";
        return {
            success: false,
            message: msg,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(msg)}`
        };
    }

    // Account conflict checks
    try {
        // 1. Cross-creator conflict: ensure this Facebook Page is not already connected to another creator
        const conflictingAccount = await FacebookAccount.findOne({
            pageId: pageData.pageId.trim(),
            creator: { $ne: creatorId }
        });

        if (conflictingAccount) {
            const conflictMsg = "This Facebook Page is already connected to another CreatorLink profile.";
            return {
                success: false,
                message: conflictMsg,
                redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(conflictMsg)}`
            };
        }

    } catch (checkErr) {
        console.error("[Facebook Persistence Availability Check Error]:", checkErr?.message);
        return {
            success: false,
            message: "Database error occurred while checking Facebook Page availability.",
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent("Database error occurred while checking Facebook Page availability.")}`
        };
    }

    // Encrypt Page access token
    let encryptedPageToken;
    try {
        encryptedPageToken = encryptToken(tokenData.pageAccessToken.trim());
    } catch {
        return {
            success: false,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent("Failed to securely store Facebook Page credentials.")}`
        };
    }

    // Encrypt User access token if present
    let encryptedUserToken = null;
    if (typeof tokenData.userAccessToken === "string" && tokenData.userAccessToken.trim().length > 0) {
        try {
            encryptedUserToken = encryptToken(tokenData.userAccessToken.trim());
        } catch {
            console.warn("[Facebook Persistence] Failed to encrypt user access token; continuing with page token only.");
        }
    }

    let tokenExpiresAt = null;
    if (typeof tokenData.expiresIn === "number" && Number.isFinite(tokenData.expiresIn) && tokenData.expiresIn > 0) {
        tokenExpiresAt = new Date(Date.now() + tokenData.expiresIn * 1000);
    }

    // Prepare update payloads
    const fbPageUrl = pageData.pageUrl || (pageData.username ? `https://facebook.com/${pageData.username.trim()}` : `https://facebook.com/${pageData.pageId.trim()}`);

    const fbSetFields = {
        pageId: pageData.pageId.trim(),
        pageName: pageData.pageName.trim(),
        username: typeof pageData.username === "string" ? pageData.username.trim() : "",
        category: typeof pageData.category === "string" ? pageData.category.trim() : "",
        pageUrl: fbPageUrl,
        followersCount: typeof pageData.followersCount === "number" ? Math.floor(pageData.followersCount) : 0,
        fanCount: typeof pageData.fanCount === "number" ? Math.floor(pageData.fanCount) : 0,
        profilePictureUrl: typeof pageData.profilePictureUrl === "string" ? pageData.profilePictureUrl.trim() : "",
        tasks: Array.isArray(pageData.tasks) ? pageData.tasks : [],
        encryptedPageAccessToken: encryptedPageToken,
        encryptedUserAccessToken: encryptedUserToken,
        tokenExpiresAt,
        status: "CONNECTED",
        disconnectionReason: "",
        needsProfileSync: false,
        lastSyncedAt: new Date()
    };

    // Update CreatorProfile.socialLinks.facebook ONLY. Do NOT touch followerCount or engagementRate (dedicated to Instagram).
    const profileSetFields = {
        "socialLinks.facebook": fbPageUrl
    };

    // Consistent multi-collection persistence with transaction fallback
    let session = null;
    let useTransaction = false;
    try {
        if (mongoose?.connection?.readyState === 1 && typeof mongoose?.startSession === "function") {
            session = await mongoose.startSession();
            session.startTransaction();
            useTransaction = true;
        }
    } catch {
        if (session) {
            try { await session.endSession(); } catch {}
            session = null;
        }
        useTransaction = false;
    }

    let isTransactionFinalized = false;
    try {
        const sessionOpt = useTransaction && session ? { session } : {};
        const initialNeedsProfileSync = !useTransaction;

        // Fencing check inside transaction if claimContext is present
        if (useTransaction && claimContext) {
            const now = new Date();
            const activeClaim = await FacebookOAuthState.findOneAndUpdate(
                {
                    nonceHash: claimContext.nonceHash,
                    creator: creatorId,
                    claimId: claimContext.claimId,
                    isCompleted: { $ne: true },
                    claimExpiresAt: { $gt: now },
                    expiresAt: { $gt: now }
                },
                {
                    $set: {
                        isConsumed: true,
                        isCompleted: true,
                        completedAt: now,
                        claimExpiresAt: null
                    }
                },
                { returnDocument: "after", ...sessionOpt }
            );

            if (!activeClaim) {
                const conflictErr = new Error("Selection ticket claim was superseded or expired before persistence.");
                conflictErr.isClaimFencingError = true;
                throw conflictErr;
            }
            isTransactionFinalized = true;
        } else if (!useTransaction && claimContext) {
            const allowStandalone = process.env.ALLOW_STANDALONE_SELECTION === "true" || process.env.NODE_ENV === "test";
            if (!allowStandalone) {
                const standaloneErr = new Error(
                    "Multi-document transaction support (MongoDB replica set) is required to guarantee secure Facebook Page selection claim fencing. Standalone MongoDB cannot guarantee cross-collection atomicity."
                );
                standaloneErr.isStandaloneUnsupported = true;
                throw standaloneErr;
            }

            const now = new Date();
            const activeClaimStandalone = await FacebookOAuthState.findOne({
                nonceHash: claimContext.nonceHash,
                creator: creatorId,
                claimId: claimContext.claimId,
                isCompleted: { $ne: true },
                claimExpiresAt: { $gt: now },
                expiresAt: { $gt: now }
            });

            if (!activeClaimStandalone) {
                const conflictErr = new Error("Selection ticket claim was superseded or expired before persistence.");
                conflictErr.isClaimFencingError = true;
                throw conflictErr;
            }
        }

        const savedAccount = await FacebookAccount.findOneAndUpdate(
            { creator: creatorId, pageId: pageData.pageId.trim() },
            {
                $set: {
                    ...fbSetFields,
                    needsProfileSync: initialNeedsProfileSync
                },
                $inc: { syncVersion: 1 }
            },
            {
                upsert: true,
                returnDocument: "after",
                runValidators: true,
                ...sessionOpt
            }
        );

        const currentVersion = typeof savedAccount.syncVersion === "number" ? savedAccount.syncVersion : 1;

        let profileUpdated = false;
        try {
            const updatedProfile = await CreatorProfile.findOneAndUpdate(
                {
                    user: creatorId,
                    $or: [
                        { facebookSyncVersion: { $lt: currentVersion } },
                        { facebookSyncVersion: null },
                        { facebookSyncVersion: { $exists: false } }
                    ]
                },
                {
                    $set: {
                        ...profileSetFields,
                        facebookSyncVersion: currentVersion
                    }
                },
                { returnDocument: "after", ...sessionOpt }
            );

            if (updatedProfile) {
                profileUpdated = true;
            } else {
                const profileExists = await CreatorProfile.exists({ user: creatorId }).session(sessionOpt.session || null);
                if (profileExists) {
                    profileUpdated = true;
                }
            }
        } catch (profileErr) {
            if (useTransaction) {
                throw profileErr;
            }
            console.error("[Facebook Persistence Profile Sync Error]:", profileErr.message);
        }

        if (useTransaction) {
            if (!profileUpdated) {
                await FacebookAccount.updateOne(
                    { creator: creatorId },
                    { $set: { needsProfileSync: true } },
                    { ...sessionOpt }
                );
            }
            if (session) {
                await session.commitTransaction();
            }
        } else if (profileUpdated) {
            try {
                await FacebookAccount.updateOne(
                    {
                        creator: creatorId,
                        syncVersion: currentVersion,
                        needsProfileSync: true
                    },
                    { $set: { needsProfileSync: false } }
                );
            } catch (clearErr) {
                console.error("[Facebook Persistence Flag Clear Error]:", clearErr.message);
            }
        }

        try {
            invalidateHomepageCache();
        } catch {}

        return {
            success: true,
            isTransactionFinalized,
            account: {
                pageId: pageData.pageId.trim(),
                pageName: pageData.pageName.trim(),
                username: pageData.username || "",
                category: pageData.category || "",
                pageUrl: fbPageUrl,
                followersCount: pageData.followersCount || 0,
                fanCount: pageData.fanCount || 0,
                profilePictureUrl: pageData.profilePictureUrl || "",
                status: "CONNECTED"
            },
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=connected`
        };
    } catch (dbErr) {
        if (useTransaction && session) {
            try { await session.abortTransaction(); } catch {}
            try { await session.endSession(); } catch {}
            session = null;
        }

        if (dbErr?.isClaimFencingError) {
            return {
                success: false,
                isClaimFencingError: true,
                message: dbErr.message,
                redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(dbErr.message)}`
            };
        }

        if (dbErr?.isStandaloneUnsupported) {
            return {
                success: false,
                isStandaloneUnsupported: true,
                message: dbErr.message,
                redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(dbErr.message)}`
            };
        }

        // Retry standalone if transaction unsupported error matches signature
        if (useTransaction && isTransactionUnsupportedError(dbErr)) {
            useTransaction = false;
            try {
                if (claimContext) {
                    const allowStandalone = process.env.ALLOW_STANDALONE_SELECTION === "true" || process.env.NODE_ENV === "test";
                    if (!allowStandalone) {
                        return {
                            success: false,
                            message: "Multi-document transaction support (MongoDB replica set) is required to guarantee secure Facebook Page selection claim fencing.",
                            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(
                                "Multi-document transaction support (MongoDB replica set) is required to guarantee secure Facebook Page selection claim fencing."
                            )}`
                        };
                    }
                }

                const fallbackSaved = await FacebookAccount.findOneAndUpdate(
                    { creator: creatorId, pageId: pageData.pageId.trim() },
                    {
                        $set: {
                            ...fbSetFields,
                            needsProfileSync: true
                        },
                        $inc: { syncVersion: 1 }
                    },
                    {
                        upsert: true,
                        returnDocument: "after",
                        runValidators: true
                    }
                );

                const currentVer = typeof fallbackSaved.syncVersion === "number" ? fallbackSaved.syncVersion : 1;
                try {
                    await CreatorProfile.updateOne(
                        { user: creatorId },
                        {
                            $set: {
                                ...profileSetFields,
                                facebookSyncVersion: currentVer
                            }
                        }
                    );
                    await FacebookAccount.updateOne(
                        { creator: creatorId, pageId: pageData.pageId.trim(), syncVersion: currentVer },
                        { $set: { needsProfileSync: false } }
                    );
                } catch (standaloneProfileErr) {
                    console.error("[Facebook Standalone Profile Sync Error]:", standaloneProfileErr.message);
                }

                try { invalidateHomepageCache(); } catch {}

                return {
                    success: true,
                    isTransactionFinalized: false,
                    account: {
                        pageId: pageData.pageId.trim(),
                        pageName: pageData.pageName.trim(),
                        username: pageData.username || "",
                        pageUrl: fbPageUrl,
                        status: "CONNECTED"
                    },
                    redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=connected`
                };
            } catch (fallbackErr) {
                console.error("[Facebook Standalone Fallback Error]:", fallbackErr);
            }
        }

        console.error("[Facebook Persistence Error]:", dbErr);
        return {
            success: false,
            message: "Failed to persist Facebook Page connection to database.",
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent("Failed to establish Facebook connection. Please try again.")}`
        };
    } finally {
        if (session) {
            try { await session.endSession(); } catch {}
        }
    }
};

// Processes the Meta Facebook Unified Login OAuth callback.
const processFacebookOAuthCallback = async ({
    code,
    state,
    error,
    errorReason,
    errorDescription
}) => {
    const frontendBaseUrl = getFrontendBaseUrl();
    let targetRoute = getVerifiedOriginFromState(state);

    if (error || errorReason || errorDescription) {
        if (error === "access_denied" || errorReason === "user_denied") {
            return {
                success: false,
                redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=cancelled`
            };
        }

        return {
            success: false,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent("Facebook authorization failed. Please try again.")}`
        };
    }

    if (!code || typeof code !== "string" || code.trim().length === 0 || !state || typeof state !== "string" || state.trim().length === 0) {
        return {
            success: false,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent("Required authorization parameters were not provided.")}`
        };
    }

    let creatorId;
    let origin = targetRoute;
    try {
        const consumed = await consumeOAuthState(state.trim());
        creatorId = consumed.creatorId;
        if (consumed.origin) {
            origin = normalizeOAuthOrigin(consumed.origin);
            targetRoute = origin;
        }
    } catch (stateErr) {
        let safeMessage = "Invalid or untrusted authorization session.";
        const errMsg = (stateErr && stateErr.message) || "";
        if (errMsg.includes("expired")) {
            safeMessage = "Authorization session expired. Please try connecting again.";
        } else if (errMsg.includes("already been consumed") || errMsg.includes("replay")) {
            safeMessage = "Authorization session has already been used. Please try connecting again.";
        }

        return {
            success: false,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(safeMessage)}`
        };
    }

    let tokenData;
    try {
        tokenData = await exchangeMetaAuthorizationCode(code.trim());
    } catch (exchangeErr) {
        let safeMessage = "Failed to complete Facebook authorization. Please try again.";
        const errMsg = (exchangeErr && exchangeErr.message) || "";
        if (errMsg.includes("Network error")) {
            safeMessage = "Unable to reach Facebook servers. Please try again.";
        } else if (errMsg.includes("missing required environment variables")) {
            safeMessage = "Facebook integration is improperly configured.";
        }

        return {
            success: false,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(safeMessage)}`
        };
    }

    let identity;
    let authorizedPageIds = [];
    try {
        const tokenInfo = await inspectMetaAccessToken(tokenData.accessToken);
        if (tokenInfo.type !== "USER") throw new Error("Facebook Login returned an unsupported access token type.");
        authorizedPageIds = Array.isArray(tokenInfo.authorizedPageIds) ? tokenInfo.authorizedPageIds : [];
        identity = await fetchFacebookIdentity(tokenData.accessToken, { creatorId });
        identity.grantedPermissions = identity.permissions;
        identity.tokenType = tokenInfo.type;
        await persistFacebookIdentity(creatorId, identity, tokenData);
    } catch (identityErr) {
        const safeMessage = identityErr.message?.includes("Network error")
            ? "Unable to reach Facebook servers while fetching your profile."
            : "Could not verify your Facebook profile. Please review Meta permissions and reconnect.";
        return { success: false, redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(safeMessage)}` };
    }

    let discoveryResult;
    try {
        discoveryResult = await fetchManagedFacebookPages(tokenData.accessToken, { creatorId, authorizedPageIds });
    } catch (discoveryErr) {
        const rawErrMsg = (discoveryErr && (discoveryErr.userFriendlyReason || discoveryErr.message)) || "";
        let safeMessage = sanitizeSyncErrorMessage(discoveryErr) || "Failed to retrieve managed Facebook Pages from Meta.";
        if (rawErrMsg.includes("Network error")) {
            safeMessage = "Unable to reach Facebook servers during page discovery.";
        }

        return {
            success: false,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent(safeMessage)}`
        };
    }

    if (discoveryResult.pages.length === 0) {
        return {
            success: true,
            completed: true,
            profileOnly: true,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=profile_connected`
        };
    }

    // Unified OAuth flow: persist every authorized Facebook Page in the same callback without requiring a second OAuth step.
    const persistedResults = [];
    const failedPages = [];
    let firstFailure = null;

    for (const page of discoveryResult.pages) {
        const pageAccessToken = page.accessToken || tokenData.accessToken;

        let pageProfile;
        try {
            pageProfile = await fetchFacebookPageProfile(page.id, pageAccessToken, {
                creatorId,
                pageId: page.id
            });
        } catch (profileErr) {
            console.warn("[Facebook Page Profile Fetch Warning]", profileErr?.message);
            // Fallback to discovered fields if profile refresh fails
            pageProfile = {
                pageId: page.id,
                pageName: page.name,
                username: page.username || "",
                category: page.category || "",
                pageUrl: page.pageUrl || page.link || "",
                followersCount: page.followersCount || 0,
                fanCount: page.fanCount || 0,
                profilePictureUrl: page.profilePictureUrl || ""
            };
        }

        const persistResult = await persistFacebookConnection({
            creatorId,
            tokenData: {
                pageAccessToken,
                userAccessToken: tokenData.accessToken,
                expiresIn: tokenData.expiresIn
            },
            pageData: {
                ...pageProfile,
                tasks: page.tasks || []
            },
            origin
        });

        if (persistResult?.success) {
            persistedResults.push(persistResult);
        } else {
            failedPages.push({
                pageId: page.id,
                pageName: page.name || "",
                message: persistResult?.message || "Failed to connect Facebook Page."
            });
            if (!firstFailure) {
                firstFailure = persistResult;
            }
        }
    }

    if (persistedResults.length === 0) {
        return firstFailure || {
            success: false,
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=error&message=${encodeURIComponent("Failed to persist authorized Facebook Pages. Please try again.")}`
        };
    }

    if (persistedResults.length > 1) {
        const primaryAccount = persistedResults[0]?.account;
        const primaryUrl = primaryAccount?.pageUrl || "";
        if (primaryUrl) {
            try {
                await CreatorProfile.updateOne(
                    { user: creatorId },
                    { $set: { "socialLinks.facebook": primaryUrl } }
                );
            } catch (syncErr) {
                console.warn("[Facebook Multi-Page Primary URL Sync Warning]", syncErr?.message);
            }
        }
    }

    if (failedPages.length > 0) {
        const partialMsg = failedPages[0]?.message || "One or more authorized Facebook Pages could not be connected.";
        return {
            ...persistedResults[0],
            success: true,
            partialSuccess: true,
            connectedPagesCount: persistedResults.length,
            failedPagesCount: failedPages.length,
            failedPages,
            accounts: persistedResults.map((res) => res.account).filter(Boolean),
            redirectUrl: `${frontendBaseUrl}/creator/${targetRoute}?facebook=partial&connected=${persistedResults.length}&failed=${failedPages.length}&message=${encodeURIComponent(partialMsg)}`
        };
    }

    return {
        ...persistedResults[0],
        connectedPagesCount: persistedResults.length,
        accounts: persistedResults.map((res) => res.account).filter(Boolean)
    };
};

// Retrieves eligible accounts from a verified selection ticket with strict token sanitization.
const getEligibleAccountsFromSelectionTicket = async ({ creatorId, ticket }) => {
    const { payload } = await parseAndVerifySelectionTicket(ticket, creatorId);
    const rawAccounts = Array.isArray(payload.acc) ? payload.acc : [];
    const sanitized = rawAccounts.map((page) => ({
        id: page.id,
        name: page.name || page.pageName || "",
        username: page.username || "",
        category: page.category || "",
        link: page.link || page.pageUrl || "",
        pageUrl: page.pageUrl || page.link || "",
        tasks: Array.isArray(page.tasks) ? page.tasks : [],
        followersCount: typeof page.followersCount === "number" ? page.followersCount : 0,
        fanCount: typeof page.fanCount === "number" ? page.fanCount : 0,
        profilePictureUrl: page.profilePictureUrl || ""
    }));
    return {
        accounts: sanitized,
        pages: sanitized
    };
};

// Connects a creator-selected Facebook Page from an encrypted selection ticket.
const selectAndPersistFacebookAccount = async ({
    creatorId,
    ticket,
    selectedPageId,
    selectedAccountId,
    origin = "settings",
    _testHooks = null
}) => {
    if (!creatorId) {
        throw createApiError(400, "Creator ID is required.");
    }

    const pageIdToSelect = (selectedPageId || selectedAccountId || "").toString().trim();
    if (!pageIdToSelect) {
        throw createApiError(400, "Selected Facebook Page ID is required.");
    }

    const { payload, nonceHash } = await parseAndVerifySelectionTicket(ticket, creatorId);

    const matchedPage = Array.isArray(payload.acc) && payload.acc.find((p) => p.id === pageIdToSelect);
    if (!matchedPage) {
        throw createApiError(400, "Selected Facebook Page ID does not belong to the discovered eligible pages.");
    }

    // Atomic claim lease acquisition
    const now = new Date();
    const claimExpiresAt = new Date(now.getTime() + CLAIM_LEASE_DURATION_MS);
    const claimId = crypto.randomBytes(24).toString("hex");

    const claimedState = await FacebookOAuthState.findOneAndUpdate(
        {
            nonceHash,
            creator: creatorId,
            expiresAt: { $gt: now },
            isCompleted: { $ne: true },
            $or: [
                { isConsumed: false },
                { isConsumed: true, claimExpiresAt: { $lte: now } }
            ]
        },
        {
            $set: {
                isConsumed: true,
                claimId,
                consumedAt: now,
                claimExpiresAt
            }
        },
        { returnDocument: "after" }
    );

    if (!claimedState) {
        const existingRecord = await FacebookOAuthState.findOne({ nonceHash });
        if (existingRecord && existingRecord.isCompleted) {
            throw createApiError(403, "Selection ticket has already been used. Please initiate Facebook connection again.");
        }
        if (existingRecord && existingRecord.isConsumed && existingRecord.claimExpiresAt > now) {
            throw createApiError(403, "Selection ticket is currently being processed by another request. Please try again shortly.");
        }
        if (existingRecord && existingRecord.expiresAt <= now) {
            throw createApiError(400, "Selection ticket has expired. Please initiate Facebook connection again.");
        }
        if (existingRecord && existingRecord.creator.toString() !== creatorId.toString()) {
            throw createApiError(403, "Selection ticket was issued to a different creator.");
        }
        throw createApiError(403, "Selection ticket is invalid or has already been claimed by another request.");
    }

    const userAccessToken = payload.t;
    const pageAccessToken = matchedPage.accessToken || userAccessToken;

    try {
        let pageProfile;
        try {
            pageProfile = await fetchFacebookPageProfile(
                pageIdToSelect,
                pageAccessToken,
                { creatorId, pageId: pageIdToSelect }
            );
        } catch (profileErr) {
            console.warn("[Facebook Page Profile Fetch Warning in Select Account]", profileErr?.message);
            pageProfile = {
                pageId: pageIdToSelect,
                pageName: matchedPage.name || "",
                username: matchedPage.username || "",
                category: matchedPage.category || "",
                pageUrl: matchedPage.pageUrl || matchedPage.link || "",
                followersCount: matchedPage.followersCount || 0,
                fanCount: matchedPage.fanCount || 0,
                profilePictureUrl: matchedPage.profilePictureUrl || ""
            };
        }

        const prePersistNow = new Date();
        const activeLease = await FacebookOAuthState.findOne({
            nonceHash,
            creator: creatorId,
            claimId,
            isCompleted: { $ne: true },
            claimExpiresAt: { $gt: prePersistNow },
            expiresAt: { $gt: prePersistNow }
        });

        if (!activeLease) {
            throw createApiError(
                403,
                "Selection ticket claim has expired or was reclaimed by another request. Facebook Page was not connected."
            );
        }

        if (_testHooks && typeof _testHooks._afterPrePersistCheck === "function") {
            await _testHooks._afterPrePersistCheck({ creatorId, claimId, nonceHash });
        }

        const resolvedOrigin = normalizeOAuthOrigin(origin || payload.o);

        const persistenceResult = await persistFacebookConnection({
            creatorId,
            tokenData: {
                pageAccessToken,
                userAccessToken,
                expiresIn: payload.exp || 5184000
            },
            pageData: {
                ...pageProfile,
                tasks: matchedPage.tasks || []
            },
            origin: resolvedOrigin,
            claimContext: {
                nonceHash,
                claimId
            }
        });

        if (!persistenceResult.success) {
            const statusCode = persistenceResult.isClaimFencingError ? 403 : 500;
            throw createApiError(statusCode, persistenceResult.message || "Failed to save Facebook Page connection.");
        }

        // Standalone finalization check
        if (!persistenceResult.isTransactionFinalized) {
            const finalizeNow = new Date();
            const finalizeResult = await FacebookOAuthState.updateOne(
                {
                    nonceHash,
                    creator: creatorId,
                    claimId,
                    isCompleted: { $ne: true },
                    claimExpiresAt: { $gt: finalizeNow },
                    expiresAt: { $gt: finalizeNow }
                },
                {
                    $set: {
                        isConsumed: true,
                        isCompleted: true,
                        completedAt: finalizeNow,
                        claimExpiresAt: null
                    }
                }
            );

            if (finalizeResult.modifiedCount !== 1) {
                console.error(
                    `[Facebook Standalone Finalization Error]: Failed to finalize OAuth state for creator ${creatorId}. Claim lease expired or superseded during persistence.`
                );

                try {
                    await FacebookAccount.deleteOne({
                        creator: creatorId,
                        pageId: pageIdToSelect
                    });
                } catch (cleanupErr) {
                    console.error("[Facebook Standalone Cleanup Error]:", cleanupErr?.message);
                }

                throw createApiError(
                    403,
                    "Selection ticket claim lease was superseded or expired before finalization. Connection was not established."
                );
            }
        }

        return {
            success: true,
            account: {
                pageId: pageProfile.pageId,
                pageName: pageProfile.pageName,
                username: pageProfile.username || "",
                pageUrl: pageProfile.pageUrl || "",
                followersCount: pageProfile.followersCount || 0,
                fanCount: pageProfile.fanCount || 0,
                profilePictureUrl: pageProfile.profilePictureUrl || "",
                status: "CONNECTED"
            }
        };
    } catch (err) {
        try {
            await FacebookOAuthState.updateOne(
                {
                    nonceHash,
                    creator: creatorId,
                    claimId,
                    isCompleted: { $ne: true },
                    expiresAt: { $gt: new Date() }
                },
                {
                    $set: {
                        isConsumed: false,
                        claimId: null,
                        consumedAt: null,
                        claimExpiresAt: null
                    }
                }
            );
        } catch (releaseErr) {
            console.error("[Facebook Selection Ticket Claim Release Error]:", releaseErr?.message);
        }
        throw err;
    }
};

// Self-healing reconciliation for Facebook Page URL on CreatorProfile
const reconcilePendingProfileSync = async (creatorId, cachedAccount = null) => {
    if (!creatorId) return false;
    const creatorKey = creatorId.toString();

    if (activeSyncLocks.has(creatorKey) || activeRefreshLocks.has(creatorKey)) {
        return false;
    }

    activeSyncLocks.add(creatorKey);
    try {
        const account = cachedAccount || await FacebookAccount.findOne({ creator: creatorId }).lean();
        if (!account || !account.needsProfileSync || account.status !== "CONNECTED") {
            return false;
        }

        const syncVersion = typeof account.syncVersion === "number" ? account.syncVersion : 1;
        const fbPageUrl = account.pageUrl || (account.username ? `https://facebook.com/${account.username}` : `https://facebook.com/${account.pageId}`);

        const updatedProfile = await CreatorProfile.findOneAndUpdate(
            {
                user: creatorId,
                $or: [
                    { facebookSyncVersion: { $lt: syncVersion } },
                    { facebookSyncVersion: null },
                    { facebookSyncVersion: { $exists: false } }
                ]
            },
            {
                $set: {
                    "socialLinks.facebook": fbPageUrl,
                    facebookSyncVersion: syncVersion
                }
            },
            { returnDocument: "after" }
        );

        if (updatedProfile) {
            await FacebookAccount.updateOne(
                { creator: creatorId, syncVersion, needsProfileSync: true },
                { $set: { needsProfileSync: false } }
            );
            return true;
        }
        return false;
    } catch (err) {
        console.error("[Facebook Reconcile Pending Profile Sync Error]:", err?.message);
        return false;
    } finally {
        activeSyncLocks.delete(creatorKey);
    }
};

// Retrieves connected Facebook Page details for authenticated creator.
const getConnectedFacebookAccount = async (creatorId) => {
    if (!creatorId) {
        throw createApiError(400, "Creator ID is required to fetch connected Facebook account.");
    }

    const [accounts, personalProfile] = await Promise.all([
      FacebookAccount.find({ creator: creatorId, status: { $ne: "DISCONNECTED" } })
        .select("-encryptedPageAccessToken -encryptedUserAccessToken")
        .sort({ createdAt: 1 }).lean(),
      FacebookProfile.findOne({ creator: creatorId }).select("-encryptedUserAccessToken").lean()
    ]);
    const connectedPages = accounts.map((account) => ({
        pageId: account.pageId, pageName: account.pageName, username: account.username || "",
        category: account.category || "", pageUrl: account.pageUrl || "",
        followersCount: account.followersCount || 0, fanCount: account.fanCount || 0,
        profilePictureUrl: account.profilePictureUrl || "", tasks: account.tasks || [],
        status: account.status, disconnectionReason: account.disconnectionReason || "",
        needsProfileSync: Boolean(account.needsProfileSync), lastSyncedAt: account.lastSyncedAt || null,
        createdAt: account.createdAt, updatedAt: account.updatedAt
    }));
    const account = connectedPages[0] || null;

    const isConnected = connectedPages.some((page) => page.status === "CONNECTED");

    if (account?.needsProfileSync && isConnected) {
        const healed = await reconcilePendingProfileSync(creatorId, account);
        if (healed) {
            account.needsProfileSync = false;
        }
    }

    return {
        isConnected,
        personalProfile: personalProfile ? {
            facebookUserId: personalProfile.facebookUserId,
            name: personalProfile.name,
            profilePictureUrl: personalProfile.profilePictureUrl || "",
            grantedPermissions: personalProfile.grantedPermissions || [],
            tokenType: personalProfile.tokenType || "USER",
            status: personalProfile.status,
            disconnectionReason: personalProfile.disconnectionReason || ""
        } : null,
        connectedPages,
        account: account ? {
            pageId: account.pageId,
            pageName: account.pageName,
            username: account.username || "",
            category: account.category || "",
            pageUrl: account.pageUrl || "",
            followersCount: typeof account.followersCount === "number" ? account.followersCount : 0,
            fanCount: typeof account.fanCount === "number" ? account.fanCount : 0,
            averageViews: typeof account.averageViews === "number" ? account.averageViews : null,
            latestViews: typeof account.latestViews === "number" ? account.latestViews : null,
            profilePictureUrl: account.profilePictureUrl || "",
            tasks: Array.isArray(account.tasks) ? account.tasks : [],
            status: account.status || "CONNECTED",
            disconnectionReason: account.disconnectionReason || "",
            needsProfileSync: Boolean(account.needsProfileSync),
            lastSyncedAt: account.lastSyncedAt || null,
            createdAt: account.createdAt,
            updatedAt: account.updatedAt
        } : null
    };
};


// Refreshes Facebook Page metrics from Meta Graph API.
const refreshFacebookAccountMetrics = async (creatorId, pageId = null) => {
    if (!creatorId) {
        throw createApiError(400, "Creator ID is required to refresh Facebook account metrics.");
    }

    const creatorKey = creatorId.toString();
    if (activeRefreshLocks.has(creatorKey)) {
        throw createApiError(429, "A refresh operation is already in progress for this Facebook Page. Please wait.");
    }

    activeRefreshLocks.add(creatorKey);

    try {
        const account = await FacebookAccount.findOne({ creator: creatorId, status: { $ne: "DISCONNECTED" }, ...(pageId ? { pageId } : {}) });

        if (!account || account.status === "DISCONNECTED") {
            throw createApiError(404, "No active Facebook Page connection found for this creator.");
        }

        if (account.status === "EXPIRED") {
            throw createApiError(401, account.disconnectionReason || "Facebook access token has expired. Please reconnect.");
        }

        let decryptedPageToken;
        try {
            decryptedPageToken = decryptToken(account.encryptedPageAccessToken);
        } catch {
            throw createApiError(500, "Failed to decrypt Facebook Page credentials.");
        }

        let pageProfile;
        try {
            pageProfile = await fetchFacebookPageProfile(
                account.pageId,
                decryptedPageToken,
                { creatorId, pageId: account.pageId }
            );
        } catch (apiErr) {
            if (apiErr.isInvalidToken) {
                const err = createApiError(401, apiErr.userFriendlyReason || "Facebook access token is invalid. Please reconnect.");
                err.isInvalidToken = true;
                throw err;
            }
            if (apiErr.isRateLimited) {
                const err = createApiError(429, apiErr.userFriendlyReason || "Meta API rate limit reached. Please try again later.");
                err.isRateLimited = true;
                err.metaCode = apiErr.metaCode ?? null;
                throw err;
            }
            throw createApiError(502, "Failed to fetch updated Facebook Page profile from Meta.");
        }

        const fbPageUrl = pageProfile.pageUrl || (pageProfile.username ? `https://facebook.com/${pageProfile.username}` : `https://facebook.com/${pageProfile.pageId}`);
        const syncTime = new Date();

        account.pageName = pageProfile.pageName || account.pageName;
        account.username = pageProfile.username || account.username;
        account.category = pageProfile.category || account.category;
        account.pageUrl = fbPageUrl;
        account.followersCount = pageProfile.followersCount;
        account.fanCount = pageProfile.fanCount;
        account.averageViews = pageProfile.averageViews ?? null;
        account.latestViews = pageProfile.latestViews ?? null;
        if (pageProfile.profilePictureUrl) {
            account.profilePictureUrl = pageProfile.profilePictureUrl;
        }
        account.lastSyncedAt = syncTime;
        account.lastSyncAttemptAt = syncTime;
        account.nextSyncRetryAt = null;
        account.consecutiveSyncFailures = 0;
        account.lastSyncError = "";
        account.status = "CONNECTED";
        account.disconnectionReason = "";
        account.syncVersion = (account.syncVersion || 0) + 1;

        await account.save();

        try {
            await CreatorProfile.updateOne(
                { user: creatorId },
                {
                    $set: {
                        "socialLinks.facebook": fbPageUrl,
                        facebookSyncVersion: account.syncVersion
                    }
                }
            );
        } catch (pErr) {
            console.error("[Facebook Refresh Profile Sync Warning]:", pErr.message);
        }

        try {
            invalidateHomepageCache();
        } catch {}

        return {
            success: true,
            message: "Facebook Page metrics refreshed successfully",
            account: {
                pageId: account.pageId,
                pageName: account.pageName,
                username: account.username,
                category: account.category,
                pageUrl: account.pageUrl,
                followersCount: account.followersCount,
                fanCount: account.fanCount,
                averageViews: account.averageViews ?? null,
                latestViews: account.latestViews ?? null,
                profilePictureUrl: account.profilePictureUrl,
                status: account.status,
                lastSyncedAt: account.lastSyncedAt
            }
        };
    } finally {
        activeRefreshLocks.delete(creatorKey);
    }
};

/**
 * Automatically synchronizes stale connected Facebook Pages.
 * Selects only CONNECTED accounts with stale or missing lastSyncedAt and eligible nextSyncRetryAt,
 * ordered oldest-first, processed sequentially with rate-limit protection and retry backoff.
 *
 * Note on token expiry: Does NOT proactively mark Page tokens EXPIRED based solely on tokenExpiresAt,
 * because tokenExpiresAt stores the user token's expiresIn / fallback while encryptedPageAccessToken
 * is a Page-scoped token whose longevity can differ. Relies on Meta Code 190 invalidation instead.
 *
 * @param {Object} [options={}]
 * @param {number} [options.staleThresholdHours=24]
 * @param {number} [options.batchLimit=50]
 * @param {number} [options.delayMs=500]
 * @param {Function} [options.onAccountProcessed]
 * @returns {Promise<Object>} Aggregated synchronization summary
 */
const syncStaleFacebookAccounts = async ({
    staleThresholdHours = 24,
    batchLimit = 50,
    delayMs = 500,
    onAccountProcessed
} = {}) => {
    const cleanThresholdHours = Number.isFinite(Number(staleThresholdHours)) && Number(staleThresholdHours) > 0
        ? Number(staleThresholdHours)
        : 24;
    const cleanBatchLimit = Number.isInteger(Number(batchLimit)) && Number(batchLimit) > 0
        ? Number(batchLimit)
        : 50;
    const cleanDelayMs = Number.isFinite(Number(delayMs)) && Number(delayMs) >= 0
        ? Number(delayMs)
        : 500;

    const now = new Date();
    const thresholdDate = new Date(now.getTime() - cleanThresholdHours * 60 * 60 * 1000);

    const staleAccounts = await FacebookAccount.find({
        status: "CONNECTED",
        $and: [
            {
                $or: [
                    { lastSyncedAt: { $lt: thresholdDate } },
                    { lastSyncedAt: null },
                    { lastSyncedAt: { $exists: false } }
                ]
            },
            {
                $or: [
                    { nextSyncRetryAt: null },
                    { nextSyncRetryAt: { $exists: false } },
                    { nextSyncRetryAt: { $lte: now } }
                ]
            }
        ]
    })
        .sort({ lastSyncedAt: 1, _id: 1 })
        .limit(cleanBatchLimit);

    const results = {
        total: staleAccounts.length,
        synced: 0,
        failed: 0,
        skipped: 0,
        rateLimited: false
    };

    for (let i = 0; i < staleAccounts.length; i++) {
        const account = staleAccounts[i];
        const creatorKey = account.creator.toString();

        if (activeRefreshLocks.has(creatorKey)) {
            results.skipped++;
            continue;
        }

        try {
            await refreshFacebookAccountMetrics(account.creator, account.pageId);
            results.synced++;
        } catch (err) {
            results.failed++;
            const attemptNow = new Date();
            const safeErrMsg = sanitizeSyncErrorMessage(err);
            const isExpiredError = Boolean(err?.isInvalidToken || err?.statusCode === 401);

            try {
                if (isExpiredError) {
                    await FacebookAccount.updateOne(
                        { _id: account._id },
                        {
                            $set: {
                                lastSyncAttemptAt: attemptNow,
                                nextSyncRetryAt: null,
                                lastSyncError: safeErrMsg
                            }
                        }
                    );
                } else {
                    const prevFailures = Number.isFinite(Number(account.consecutiveSyncFailures))
                        ? Number(account.consecutiveSyncFailures)
                        : 0;
                    const nextFailures = prevFailures + 1;
                    const nextSyncRetryAt = computeNextRetryDate(nextFailures, attemptNow);

                    await FacebookAccount.updateOne(
                        { _id: account._id },
                        {
                            $set: {
                                lastSyncAttemptAt: attemptNow,
                                nextSyncRetryAt,
                                consecutiveSyncFailures: nextFailures,
                                lastSyncError: safeErrMsg
                            }
                        }
                    );
                }
            } catch (retryUpdateErr) {
                console.error(`[AutoSync] Failed to record Facebook retry metadata for creator ${creatorKey}:`, retryUpdateErr.message);
            }

            console.error(`[AutoSync] Failed to sync Facebook Page for creator ${creatorKey}: ${safeErrMsg}`);

            if (err?.isRateLimited) {
                results.rateLimited = true;
                console.warn("[AutoSync] Meta Graph API rate limit detected for Facebook. Halting remaining batch.");
                if (typeof onAccountProcessed === "function") {
                    await onAccountProcessed({ creatorId: creatorKey, results });
                }
                break;
            }
        }

        if (typeof onAccountProcessed === "function") {
            await onAccountProcessed({ creatorId: creatorKey, results });
        }

        if (cleanDelayMs > 0 && i < staleAccounts.length - 1) {
            await new Promise((resolve) => setTimeout(resolve, cleanDelayMs));
        }
    }

    return results;
};

// Disconnects connected Facebook Page and clears social link from CreatorProfile.
const disconnectFacebookAccount = async (creatorId, pageId = null) => {
    if (!creatorId) {
        throw createApiError(400, "Creator ID is required to disconnect Facebook account.");
    }

    const account = await FacebookAccount.findOne({ creator: creatorId, status: { $ne: "DISCONNECTED" }, ...(pageId ? { pageId } : {}) });

    if (!account || account.status === "DISCONNECTED") {
        return {
            success: true,
            message: "No active Facebook Page connection found to disconnect."
        };
    }

    await FacebookAccount.updateOne(
        { _id: account._id },
        {
            $set: {
                status: "DISCONNECTED",
                disconnectionReason: "Disconnected by creator",
                encryptedPageAccessToken: {
                    iv: "000000000000000000000000",
                    content: "disconnected",
                    tag: "00000000000000000000000000000000"
                },
                encryptedUserAccessToken: null,
                lastSyncedAt: new Date()
            }
        }
    );

    const remainingPage = await FacebookAccount.findOne({ creator: creatorId, status: "CONNECTED" }).sort({ createdAt: 1 });
    const remainingUrl = remainingPage?.pageUrl || "";
    await CreatorProfile.updateOne({ user: creatorId }, { $set: { "socialLinks.facebook": remainingUrl, facebookSyncVersion: remainingPage?.syncVersion ?? null } });

    try {
        invalidateHomepageCache();
    } catch {}

    return {
        success: true,
        message: "Facebook Page disconnected successfully"
    };
};

const disconnectFacebookProfile = async (creatorId) => {
    const profile = await FacebookProfile.findOne({ creator: creatorId });
    if (!profile) return { success: true, message: "No Facebook Profile connection found." };
    profile.status = "DISCONNECTED";
    profile.disconnectionReason = "Disconnected by creator";
    profile.encryptedUserAccessToken = null;
    await profile.save();
    // Page-scoped tokens are independent credentials, so connected Pages remain connected.
    return { success: true, message: "Facebook Profile disconnected successfully." };
};

export {
    generateFacebookConnectUrl,
    processFacebookOAuthCallback,
    exchangeMetaAuthorizationCode,
    inspectMetaAccessToken,
    fetchManagedFacebookPages,
    fetchFacebookPageProfile,
    persistFacebookConnection,
    getEligibleAccountsFromSelectionTicket,
    selectAndPersistFacebookAccount,
    getConnectedFacebookAccount,
    refreshFacebookAccountMetrics,
    syncStaleFacebookAccounts,
    disconnectFacebookAccount,
    disconnectFacebookProfile,
    fetchFacebookIdentity,
    persistFacebookIdentity,
    classifyMetaError,
    handleMetaGraphApiError,
    isTransactionUnsupportedError,
    activeRefreshLocks,
    activeSyncLocks,
    reconcilePendingProfileSync
};
