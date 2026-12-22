import crypto from "crypto";
import mongoose from "mongoose";
import createApiError from "../../../utils/ApiError.js";
import { encryptToken, decryptToken } from "../../../utils/helpers/encryption.helper.js";
import SocialSyncLock from "../socialSync/socialSyncLock.model.js";
import YouTubeConnection from "./youtubeConnection.model.js";
import YouTubeAccount from "./youtube.model.js";
import YouTubeOAuthState from "./youtubeOAuthState.model.js";
import {
    normalizeOAuthOrigin,
    generateOAuthState,
    consumeOAuthState,
    getVerifiedOriginFromState,
    createOpaqueSelectionTicket,
    verifyAndClaimSelectionTicket,
    completeSelectionTicket,
    releaseSelectionTicketClaim
} from "./youtubeOAuthState.helper.js";

const YOUTUBE_READONLY_SCOPE = "https://www.googleapis.com/auth/youtube.readonly";
const GOOGLE_AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_URL = "https://oauth2.googleapis.com/token";
const GOOGLE_REVOKE_URL = "https://oauth2.googleapis.com/revoke";
const YOUTUBE_API_BASE = "https://www.googleapis.com/youtube/v3";

const GOOGLE_API_TIMEOUT_MS = 10000;
const TOKEN_REFRESH_BUFFER_MS = 5 * 60 * 1000;
const MAX_RECENT_VIDEOS = 10;
const MAX_DISCOVERY_PAGES = 10;
const REFRESH_LOCK_LEASE_MS = 30 * 1000;

const activeConnectionRefreshLocks = new Map();
const activeChannelSyncLocks = new Set();

const getGoogleOAuthConfig = () => {
    const clientId = process.env.YOUTUBE_CLIENT_ID?.trim();
    const clientSecret = process.env.YOUTUBE_CLIENT_SECRET?.trim();
    const redirectUri = process.env.YOUTUBE_REDIRECT_URI?.trim();

    if (!clientId || !clientSecret || !redirectUri) {
        throw createApiError(500, "YouTube OAuth configuration is incomplete on the server.");
    }

    return { clientId, clientSecret, redirectUri };
};

const buildFrontendRedirectUrl = (origin, params = {}) => {
    const baseUrl = (process.env.FRONTEND_URL || "http://localhost:3000").trim().replace(/\/+$/, "");
    const cleanOrigin = normalizeOAuthOrigin(origin);
    const routePath = cleanOrigin === "onboarding" ? "/creator/onboarding" : "/creator/profile";
    const url = new URL(`${baseUrl}${routePath}`);

    if (cleanOrigin === "profile" || cleanOrigin === "settings") {
        url.searchParams.set("tab", "social");
    }

    for (const [key, value] of Object.entries(params)) {
        if (value !== undefined && value !== null && String(value) !== "") {
            url.searchParams.set(key, String(value));
        }
    }

    return url.toString();
};

const fetchWithTimeout = async (url, options = {}, timeoutMs = GOOGLE_API_TIMEOUT_MS) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
        return await fetch(url, { ...options, signal: controller.signal });
    } catch (err) {
        if (err?.name === "AbortError") {
            throw createApiError(504, "Network error: Google API request timed out.");
        }
        throw createApiError(502, "Network error while communicating with Google API.");
    } finally {
        clearTimeout(timer);
    }
};

const sanitizeErrorMessage = (msg) => {
    if (typeof msg !== "string") return "Unknown YouTube sync error";
    return msg
        .replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, "Bearer [REDACTED]")
        .replace(/ya29\.[A-Za-z0-9\-._~+/]+=*/g, "[REDACTED_TOKEN]")
        .slice(0, 500);
};

const markConnectionAndAccountsExpired = async (connectionId, reason) => {
    const cleanReason = reason || "YouTube authorization expired or was revoked. Please reconnect your YouTube channel.";
    await YouTubeConnection.updateOne(
        { _id: connectionId },
        { $set: { status: "EXPIRED", disconnectionReason: cleanReason } }
    );
    await YouTubeAccount.updateMany(
        { connection: connectionId, status: { $ne: "DISCONNECTED" } },
        { $set: { status: "EXPIRED", disconnectionReason: cleanReason } }
    );
};

const isQuotaExceededError = (status, payload) => {
    if (status === 429) return true;
    const reason = payload?.error?.errors?.[0]?.reason;
    return status === 403 && (reason === "quotaExceeded" || reason === "dailyLimitExceeded" || reason === "rateLimitExceeded");
};

const isInvalidCredentialsError = (status, payload) => {
    if (status === 401) return true;
    const reason = payload?.error?.errors?.[0]?.reason;
    return payload?.error === "invalid_grant" || reason === "authError" || reason === "invalidCredentials";
};

const generateYouTubeConnectUrl = async (creatorId, origin = "profile") => {
    const { clientId, redirectUri } = getGoogleOAuthConfig();
    const cleanOrigin = normalizeOAuthOrigin(origin);
    const state = await generateOAuthState(creatorId, cleanOrigin);

    const existingConnection = await YouTubeConnection.findOne({ creator: creatorId })
        .select("+encryptedRefreshToken status")
        .lean();

    const needsConsent =
        !existingConnection ||
        !existingConnection.encryptedRefreshToken ||
        existingConnection.status !== "CONNECTED";

    const authUrl = new URL(GOOGLE_AUTH_URL);
    authUrl.searchParams.set("client_id", clientId);
    authUrl.searchParams.set("redirect_uri", redirectUri);
    authUrl.searchParams.set("response_type", "code");
    authUrl.searchParams.set("scope", YOUTUBE_READONLY_SCOPE);
    authUrl.searchParams.set("access_type", "offline");
    authUrl.searchParams.set("include_granted_scopes", "true");
    if (needsConsent) {
        authUrl.searchParams.set("prompt", "consent");
    }
    authUrl.searchParams.set("state", state);

    return { authUrl: authUrl.toString() };
};

const exchangeGoogleAuthorizationCode = async (code) => {
    const { clientId, clientSecret, redirectUri } = getGoogleOAuthConfig();

    const body = new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code"
    });

    const response = await fetchWithTimeout(GOOGLE_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString()
    });

    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload?.access_token) {
        throw createApiError(400, payload?.error_description || "Failed to exchange Google authorization code.");
    }

    const grantedScopes = typeof payload.scope === "string"
        ? payload.scope.split(/\s+/).filter(Boolean)
        : [];

    if (!grantedScopes.includes(YOUTUBE_READONLY_SCOPE)) {
        throw createApiError(403, "Required YouTube read-only permission was not granted.");
    }

    const expiresInSec = Number.isFinite(Number(payload.expires_in)) ? Number(payload.expires_in) : 3600;

    return {
        accessToken: payload.access_token,
        refreshToken: payload.refresh_token || null,
        tokenExpiresAt: new Date(Date.now() + expiresInSec * 1000),
        grantedScopes
    };
};

const acquireConnectionRefreshLock = async (connectionId) => {
    const jobName = `youtube-refresh-${connectionId}`;
    const ownerId = crypto.randomBytes(16).toString("hex");
    const now = new Date();
    const leaseExpiresAt = new Date(now.getTime() + REFRESH_LOCK_LEASE_MS);

    const lock = await SocialSyncLock.findOneAndUpdate(
        {
            jobName,
            $or: [{ ownerId: null }, { leaseExpiresAt: { $lte: now } }]
        },
        {
            $set: {
                ownerId,
                acquiredAt: now,
                heartbeatAt: now,
                leaseExpiresAt
            }
        },
        { upsert: true, new: true }
    ).catch(() => null);

    if (lock && lock.ownerId === ownerId) {
        return { jobName, ownerId };
    }
    return null;
};

const renewConnectionRefreshLock = async (lockHandle) => {
    if (!lockHandle) return false;
    try {
        const now = new Date();
        const res = await SocialSyncLock.updateOne(
            {
                jobName: lockHandle.jobName,
                ownerId: lockHandle.ownerId,
                leaseExpiresAt: { $gt: now }
            },
            { $set: { heartbeatAt: now, leaseExpiresAt: new Date(now.getTime() + REFRESH_LOCK_LEASE_MS) } }
        );
        return Boolean(res && (res.matchedCount > 0 || res.nModified > 0 || res.modifiedCount > 0));
    } catch {
        return false;
    }
};

const releaseConnectionRefreshLock = async (lockHandle) => {
    if (!lockHandle) return;
    await SocialSyncLock.updateOne(
        { jobName: lockHandle.jobName, ownerId: lockHandle.ownerId },
        { $set: { ownerId: null, leaseExpiresAt: null, heartbeatAt: new Date() } }
    ).catch(() => null);
};

const refreshYouTubeAccessToken = async (connectionDoc) => {
    const connectionId = connectionDoc._id.toString();

    if (activeConnectionRefreshLocks.has(connectionId)) {
        return activeConnectionRefreshLocks.get(connectionId);
    }

    const refreshPromise = (async () => {
        let lockHandle = null;
        const maxAttempts = 5;

        for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
            lockHandle = await acquireConnectionRefreshLock(connectionId);
            if (lockHandle) break;

            const latestConn = await YouTubeConnection.findById(connectionId)
                .select("+encryptedAccessToken status tokenExpiresAt");
            if (
                latestConn &&
                latestConn.status === "CONNECTED" &&
                latestConn.encryptedAccessToken &&
                latestConn.tokenExpiresAt &&
                latestConn.tokenExpiresAt.getTime() > Date.now() + TOKEN_REFRESH_BUFFER_MS
            ) {
                return decryptToken(latestConn.encryptedAccessToken);
            }

            if (attempt < maxAttempts - 1) {
                await new Promise((r) => setTimeout(r, 300));
            }
        }

        if (!lockHandle) {
            throw createApiError(503, "YouTube token refresh is currently in progress. Please retry shortly.");
        }

        let lockLost = false;
        let heartbeatStopped = false;
        let inFlightHeartbeat = null;

        const lockHeartbeat = setInterval(() => {
            if (heartbeatStopped || inFlightHeartbeat) return;
            inFlightHeartbeat = renewConnectionRefreshLock(lockHandle)
                .then((ok) => {
                    if (!ok) lockLost = true;
                })
                .finally(() => {
                    inFlightHeartbeat = null;
                });
        }, 10000);

        try {
            const freshConn = await YouTubeConnection.findById(connectionId)
                .select("+encryptedAccessToken +encryptedRefreshToken");

            if (!freshConn || freshConn.status === "DISCONNECTED") {
                throw createApiError(401, "YouTube connection is disconnected.");
            }
            if (freshConn.status === "EXPIRED") {
                throw createApiError(401, "YouTube authorization has expired. Please reconnect your YouTube channel.");
            }

            if (
                freshConn.encryptedAccessToken &&
                freshConn.tokenExpiresAt &&
                freshConn.tokenExpiresAt.getTime() > Date.now() + TOKEN_REFRESH_BUFFER_MS
            ) {
                return decryptToken(freshConn.encryptedAccessToken);
            }

            if (!freshConn.encryptedRefreshToken) {
                await markConnectionAndAccountsExpired(connectionId, "Missing Google refresh token. Please reconnect YouTube.");
                throw createApiError(401, "YouTube authorization expired. Please reconnect your YouTube channel.");
            }

            const { clientId, clientSecret } = getGoogleOAuthConfig();
            const refreshToken = decryptToken(freshConn.encryptedRefreshToken);

            const body = new URLSearchParams({
                client_id: clientId,
                client_secret: clientSecret,
                refresh_token: refreshToken,
                grant_type: "refresh_token"
            });

            const response = await fetchWithTimeout(GOOGLE_TOKEN_URL, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: body.toString()
            });

            const payload = await response.json().catch(() => ({}));

            if (!response.ok || !payload?.access_token) {
                if (isInvalidCredentialsError(response.status, payload)) {
                    await markConnectionAndAccountsExpired(
                        connectionId,
                        "YouTube authorization expired or was revoked. Please reconnect your YouTube channel."
                    );
                    throw createApiError(401, "YouTube authorization expired or was revoked.");
                }
                throw createApiError(502, "Failed to refresh Google access token.");
            }

            if (lockLost || !(await renewConnectionRefreshLock(lockHandle))) {
                throw createApiError(409, "YouTube refresh lock ownership was lost. Please retry.");
            }

            const expiresInSec = Number.isFinite(Number(payload.expires_in)) ? Number(payload.expires_in) : 3600;
            const newExpiresAt = new Date(Date.now() + expiresInSec * 1000);

            freshConn.encryptedAccessToken = encryptToken(payload.access_token);
            if (payload.refresh_token) {
                freshConn.encryptedRefreshToken = encryptToken(payload.refresh_token);
            }
            freshConn.tokenExpiresAt = newExpiresAt;
            freshConn.status = "CONNECTED";
            freshConn.disconnectionReason = "";
            await freshConn.save();

            return payload.access_token;
        } finally {
            heartbeatStopped = true;
            clearInterval(lockHeartbeat);
            if (inFlightHeartbeat) {
                await inFlightHeartbeat;
            }
            await releaseConnectionRefreshLock(lockHandle);
        }
    })();

    activeConnectionRefreshLocks.set(connectionId, refreshPromise);
    try {
        return await refreshPromise;
    } finally {
        activeConnectionRefreshLocks.delete(connectionId);
    }
};

const fetchAccessibleYouTubeChannels = async (accessToken) => {
    const channelMap = new Map();
    let pageToken = null;

    for (let page = 0; page < MAX_DISCOVERY_PAGES; page += 1) {
        const url = new URL(`${YOUTUBE_API_BASE}/channels`);
        url.searchParams.set("part", "snippet,statistics,contentDetails");
        url.searchParams.set("mine", "true");
        url.searchParams.set("maxResults", "50");
        if (pageToken) {
            url.searchParams.set("pageToken", pageToken);
        }

        const response = await fetchWithTimeout(url.toString(), {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const payload = await response.json().catch(() => ({}));

        if (!response.ok) {
            if (isQuotaExceededError(response.status, payload)) {
                throw createApiError(429, "YouTube API quota exceeded. Please try again later.");
            }
            if (isInvalidCredentialsError(response.status, payload)) {
                throw createApiError(401, "YouTube authorization is invalid or expired.");
            }
            throw createApiError(502, payload?.error?.message || "Failed to fetch YouTube channels.");
        }

        const items = Array.isArray(payload?.items) ? payload.items : [];
        for (const item of items) {
            if (!item?.id || channelMap.has(item.id)) continue;
            channelMap.set(item.id, {
                channelId: item.id,
                channelTitle: item.snippet?.title || "YouTube Channel",
                customUrl: item.snippet?.customUrl || "",
                description: item.snippet?.description || "",
                profilePictureUrl:
                    item.snippet?.thumbnails?.high?.url ||
                    item.snippet?.thumbnails?.medium?.url ||
                    item.snippet?.thumbnails?.default?.url ||
                    "",
                subscriberCount: Number(item.statistics?.subscriberCount) || 0,
                videoCount: Number(item.statistics?.videoCount) || 0,
                viewCount: Number(item.statistics?.viewCount) || 0,
                uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads || ""
            });
        }

        pageToken = payload?.nextPageToken || null;
        if (!pageToken) break;
    }

    return Array.from(channelMap.values());
};

const fetchRecentVideosForChannel = async (accessToken, uploadsPlaylistId) => {
    if (!uploadsPlaylistId) return [];

    try {
        const playlistUrl = new URL(`${YOUTUBE_API_BASE}/playlistItems`);
        playlistUrl.searchParams.set("part", "snippet,contentDetails");
        playlistUrl.searchParams.set("playlistId", uploadsPlaylistId);
        playlistUrl.searchParams.set("maxResults", String(MAX_RECENT_VIDEOS));

        const playlistRes = await fetchWithTimeout(playlistUrl.toString(), {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const playlistPayload = await playlistRes.json().catch(() => ({}));

        if (!playlistRes.ok) {
            if (isQuotaExceededError(playlistRes.status, playlistPayload)) {
                throw createApiError(429, "YouTube API quota exceeded while fetching recent videos.");
            }
            return null;
        }

        const playlistItems = Array.isArray(playlistPayload?.items) ? playlistPayload.items : [];
        const videoIds = playlistItems
            .map((item) => item.contentDetails?.videoId)
            .filter(Boolean)
            .slice(0, MAX_RECENT_VIDEOS);

        if (videoIds.length === 0) {
            return [];
        }

        const videosUrl = new URL(`${YOUTUBE_API_BASE}/videos`);
        videosUrl.searchParams.set("part", "statistics,snippet");
        videosUrl.searchParams.set("id", videoIds.join(","));

        const videosRes = await fetchWithTimeout(videosUrl.toString(), {
            headers: { Authorization: `Bearer ${accessToken}` }
        });
        const videosPayload = await videosRes.json().catch(() => ({}));

        if (!videosRes.ok && isQuotaExceededError(videosRes.status, videosPayload)) {
            throw createApiError(429, "YouTube API quota exceeded while fetching video statistics.");
        }

        const statsById = new Map();
        if (videosRes.ok && Array.isArray(videosPayload?.items)) {
            for (const v of videosPayload.items) {
                statsById.set(v.id, v.statistics || {});
            }
        }

        return playlistItems.slice(0, MAX_RECENT_VIDEOS).map((item) => {
            const vid = item.contentDetails?.videoId || "";
            const stats = statsById.get(vid) || {};
            return {
                videoId: vid,
                title: item.snippet?.title || "",
                thumbnailUrl:
                    item.snippet?.thumbnails?.high?.url ||
                    item.snippet?.thumbnails?.medium?.url ||
                    item.snippet?.thumbnails?.default?.url ||
                    "",
                publishedAt: item.snippet?.publishedAt ? new Date(item.snippet.publishedAt) : null,
                viewCount: stats.viewCount !== undefined ? Number(stats.viewCount) : null,
                likeCount: stats.likeCount !== undefined ? Number(stats.likeCount) : null,
                commentCount: stats.commentCount !== undefined ? Number(stats.commentCount) : null
            };
        }).filter((v) => v.videoId);
    } catch (err) {
        if (err?.statusCode === 429) {
            throw err;
        }
        // Partial recent-video failure must not erase previously saved recentVideos.
        return null;
    }
};

const persistConnectionAndChannels = async ({
    creatorId,
    channels,
    accessToken,
    refreshToken,
    tokenExpiresAt,
    grantedScopes,
    onProgress = null
}) => {
    const channelIds = channels.map((c) => c.channelId);
    const conflict = await YouTubeAccount.findOne({
        channelId: { $in: channelIds },
        creator: { $ne: creatorId }
    }).lean();

    if (conflict) {
        throw createApiError(409, "One or more selected YouTube channels are already connected to another CreatorLink account.");
    }

    const existingConn = await YouTubeConnection.findOne({ creator: creatorId })
        .select("+encryptedRefreshToken");

    const encryptedAccessToken = encryptToken(accessToken);
    const encryptedRefreshToken = refreshToken
        ? encryptToken(refreshToken)
        : existingConn?.encryptedRefreshToken || null;

    const videosByChannel = new Map();
    for (const ch of channels) {
        if (onProgress) await onProgress();
        videosByChannel.set(ch.channelId, await fetchRecentVideosForChannel(accessToken, ch.uploadsPlaylistId));
    }
    if (onProgress) await onProgress();

    const saveAll = async (session = null) => {
        const opts = session ? { session } : {};
        const connectionDoc = await YouTubeConnection.findOneAndUpdate(
            { creator: creatorId },
            {
                $set: {
                    encryptedAccessToken,
                    encryptedRefreshToken,
                    tokenExpiresAt,
                    grantedScopes,
                    status: "CONNECTED",
                    disconnectionReason: ""
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true, ...opts }
        );

        const savedAccounts = [];
        for (const ch of channels) {
            if (onProgress) await onProgress();
            const recentVideos = videosByChannel.get(ch.channelId);
            const now = new Date();
            const setFields = {
                creator: creatorId,
                connection: connectionDoc._id,
                channelTitle: ch.channelTitle,
                customUrl: ch.customUrl,
                description: ch.description,
                profilePictureUrl: ch.profilePictureUrl,
                subscriberCount: ch.subscriberCount,
                videoCount: ch.videoCount,
                viewCount: ch.viewCount,
                uploadsPlaylistId: ch.uploadsPlaylistId,
                status: "CONNECTED",
                disconnectionReason: "",
                lastSyncedAt: now,
                lastSyncAttemptAt: now,
                nextSyncRetryAt: null,
                consecutiveSyncFailures: 0,
                lastSyncError: "",
                needsProfileSync: false
            };
            if (Array.isArray(recentVideos)) {
                setFields.recentVideos = recentVideos;
            }

            const account = await YouTubeAccount.findOneAndUpdate(
                { channelId: ch.channelId },
                { $set: setFields, $inc: { syncVersion: 1 } },
                { upsert: true, new: true, setDefaultsOnInsert: true, ...opts }
            );
            savedAccounts.push(account);
        }

        return { connection: connectionDoc, accounts: savedAccounts };
    };

    const session = await mongoose.startSession().catch(() => null);
    if (session) {
        try {
            let txResult = null;
            await session.withTransaction(async () => {
                txResult = await saveAll(session);
            });
            return txResult;
        } catch (err) {
            const msg = String(err?.message || "");
            if (!msg.includes("Transaction numbers are only allowed")) {
                throw err;
            }
        } finally {
            await session.endSession();
        }
    }

    return saveAll(null);
};

const processYouTubeOAuthCallback = async ({ code, state, error }) => {
    if (!state || typeof state !== "string") {
        return { redirectUrl: buildFrontendRedirectUrl("profile", { youtube: "error", message: "Invalid OAuth state." }) };
    }

    const verifiedOrigin = getVerifiedOriginFromState(state);
    if (!verifiedOrigin) {
        return { redirectUrl: buildFrontendRedirectUrl("profile", { youtube: "error", message: "Invalid OAuth state." }) };
    }

    try {
        const { creatorId, origin } = await consumeOAuthState(state);

        if (error) {
            const statusParam = error === "access_denied" ? "cancelled" : "error";
            return {
                redirectUrl: buildFrontendRedirectUrl(origin, {
                    youtube: statusParam,
                    message: error === "access_denied"
                        ? "YouTube authorization was cancelled."
                        : "YouTube authorization failed. Please try again."
                })
            };
        }

        if (!code) {
            return {
                redirectUrl: buildFrontendRedirectUrl(origin, {
                    youtube: "error",
                    message: "Missing authorization code."
                })
            };
        }

        const tokenData = await exchangeGoogleAuthorizationCode(code);
        const channels = await fetchAccessibleYouTubeChannels(tokenData.accessToken);

        if (channels.length === 0) {
            return {
                redirectUrl: buildFrontendRedirectUrl(origin, {
                    youtube: "error",
                    message: "No YouTube channel found on this Google account."
                })
            };
        }

        if (channels.length === 1) {
            const { accounts } = await persistConnectionAndChannels({
                creatorId,
                channels,
                ...tokenData
            });
            return {
                redirectUrl: buildFrontendRedirectUrl(origin, {
                    youtube: "connected",
                    channelTitle: accounts[0].channelTitle
                })
            };
        }

        const ticket = await createOpaqueSelectionTicket({
            creatorId,
            origin,
            pendingChannels: channels,
            ...tokenData
        });

        return {
            redirectUrl: buildFrontendRedirectUrl(origin, {
                youtube: "multiple_channels"
            }),
            selectionTicket: ticket
        };
    } catch {
        return {
            redirectUrl: buildFrontendRedirectUrl(verifiedOrigin, {
                youtube: "error",
                message: "Failed to connect YouTube account. Please try again."
            })
        };
    }
};

const getPendingYouTubeChannels = async ({ creatorId, ticket }) => {
    const result = await verifyAndClaimSelectionTicket({
        rawTicket: ticket,
        creatorId,
        acquireClaim: false
    });
    return {
        origin: result.origin,
        channels: result.pendingChannels
    };
};

const renewSelectionTicketClaim = async ({ ticketId, claimId }) => {
    const now = new Date();
    const renewed = await YouTubeOAuthState.findOneAndUpdate(
        {
            _id: ticketId,
            claimId,
            isCompleted: false,
            claimExpiresAt: { $gt: now }
        },
        {
            $set: { claimExpiresAt: new Date(now.getTime() + 60 * 1000) }
        },
        { new: true }
    );
    if (!renewed) {
        throw createApiError(409, "Channel selection claim expired or ownership was lost. Please retry.");
    }
    return renewed;
};

const selectAndPersistYouTubeChannels = async ({ creatorId, ticket, selectedChannelIds }) => {
    if (!Array.isArray(selectedChannelIds) || selectedChannelIds.length === 0) {
        throw createApiError(400, "Please select at least one YouTube channel.");
    }

    const claimed = await verifyAndClaimSelectionTicket({
        rawTicket: ticket,
        creatorId,
        acquireClaim: true
    });

    try {
        const uniqueIds = [...new Set(selectedChannelIds.map((id) => (typeof id === "string" ? id.trim() : "")).filter(Boolean))];
        if (uniqueIds.length === 0) {
            throw createApiError(400, "Please select at least one valid YouTube channel.");
        }

        const allowedMap = new Map(claimed.pendingChannels.map((c) => [c.channelId, c]));
        const selectedChannels = [];
        for (const cleanId of uniqueIds) {
            if (!allowedMap.has(cleanId)) {
                throw createApiError(400, "Selected channel is not valid for this authorization.");
            }
            selectedChannels.push(allowedMap.get(cleanId));
        }

        await renewSelectionTicketClaim({ ticketId: claimed.ticketId, claimId: claimed.claimId });

        let claimLost = false;
        let claimHeartbeatStopped = false;
        let inFlightClaimRenewal = null;

        const serializedRenewClaim = () => {
            if (claimLost) {
                return Promise.reject(createApiError(409, "Channel selection claim ownership was lost. Please retry."));
            }
            if (inFlightClaimRenewal) {
                return inFlightClaimRenewal;
            }
            if (claimHeartbeatStopped) {
                return Promise.resolve();
            }

            inFlightClaimRenewal = renewSelectionTicketClaim({
                ticketId: claimed.ticketId,
                claimId: claimed.claimId
            })
                .catch((err) => {
                    claimLost = true;
                    throw err;
                })
                .finally(() => {
                    inFlightClaimRenewal = null;
                });

            return inFlightClaimRenewal;
        };

        const claimHeartbeat = setInterval(() => {
            if (claimHeartbeatStopped || inFlightClaimRenewal) return;
            serializedRenewClaim().catch(() => null);
        }, 15000);

        let accounts;
        try {
            const persisted = await persistConnectionAndChannels({
                creatorId,
                channels: selectedChannels,
                accessToken: claimed.accessToken,
                refreshToken: claimed.refreshToken,
                tokenExpiresAt: claimed.tokenExpiresAt,
                grantedScopes: claimed.grantedScopes,
                onProgress: () => serializedRenewClaim()
            });
            accounts = persisted.accounts;
        } finally {
            claimHeartbeatStopped = true;
            clearInterval(claimHeartbeat);
            if (inFlightClaimRenewal) {
                await inFlightClaimRenewal.catch(() => null);
            }
        }

        if (claimLost) {
            throw createApiError(409, "Channel selection claim ownership was lost. Please retry.");
        }

        await renewSelectionTicketClaim({ ticketId: claimed.ticketId, claimId: claimed.claimId });
        await completeSelectionTicket({ ticketId: claimed.ticketId, claimId: claimed.claimId });

        return {
            origin: claimed.origin,
            channels: accounts
        };
    } catch (err) {
        await releaseSelectionTicketClaim({ ticketId: claimed.ticketId, claimId: claimed.claimId });
        throw err;
    }
};

const getConnectedYouTubeAccount = async (creatorId) => {
    const [connection, channels] = await Promise.all([
        YouTubeConnection.findOne({ creator: creatorId, status: { $ne: "DISCONNECTED" } })
            .select("-encryptedAccessToken -encryptedRefreshToken")
            .lean(),
        YouTubeAccount.find({ creator: creatorId, status: { $ne: "DISCONNECTED" } })
            .sort({ status: 1, createdAt: 1 })
            .lean()
    ]);

    return {
        connection: connection || null,
        channels: channels || []
    };
};

const refreshYouTubeAccountMetrics = async (creatorId, channelId = null) => {
    const query = { creator: creatorId, status: { $ne: "DISCONNECTED" } };
    if (channelId) {
        query.channelId = channelId.trim();
    }

    const accounts = await YouTubeAccount.find(query);
    if (!accounts.length) {
        throw createApiError(404, "No connected YouTube channel found.");
    }

    const connection = await YouTubeConnection.findOne({ _id: accounts[0].connection, creator: creatorId })
        .select("+encryptedAccessToken +encryptedRefreshToken");
    if (!connection || connection.status === "DISCONNECTED") {
        throw createApiError(401, "YouTube connection is disconnected.");
    }

    const accessToken = await refreshYouTubeAccessToken(connection);
    const liveChannels = await fetchAccessibleYouTubeChannels(accessToken);
    const liveMap = new Map(liveChannels.map((c) => [c.channelId, c]));

    const updated = [];
    for (const acc of accounts) {
        if (activeChannelSyncLocks.has(acc.channelId)) continue;
        activeChannelSyncLocks.add(acc.channelId);

        try {
            const live = liveMap.get(acc.channelId);
            if (!live) continue;

            const recentVideos = await fetchRecentVideosForChannel(accessToken, live.uploadsPlaylistId);
            const now = new Date();

            acc.channelTitle = live.channelTitle;
            acc.customUrl = live.customUrl;
            acc.description = live.description;
            acc.profilePictureUrl = live.profilePictureUrl;
            acc.subscriberCount = live.subscriberCount;
            acc.videoCount = live.videoCount;
            acc.viewCount = live.viewCount;
            acc.uploadsPlaylistId = live.uploadsPlaylistId;
            if (Array.isArray(recentVideos)) {
                acc.recentVideos = recentVideos;
                const videoViews = recentVideos
                    .map((v) => v?.viewCount)
                    .filter((v) => typeof v === "number" && Number.isFinite(v) && v >= 0);
                acc.averageViews =
                    videoViews.length > 0
                        ? Math.round((videoViews.reduce((a, b) => a + b, 0) / videoViews.length) * 100) / 100
                        : null;
                acc.latestViews = videoViews.length > 0 ? videoViews[0] : null;
            }
            acc.status = "CONNECTED";
            acc.disconnectionReason = "";
            acc.lastSyncedAt = now;
            acc.lastSyncAttemptAt = now;
            acc.nextSyncRetryAt = null;
            acc.consecutiveSyncFailures = 0;
            acc.lastSyncError = "";
            acc.syncVersion = (acc.syncVersion || 0) + 1;

            await acc.save();
            updated.push(acc);
        } finally {
            activeChannelSyncLocks.delete(acc.channelId);
        }
    }

    return updated;
};

const disconnectYouTubeChannel = async (creatorId, channelId) => {
    const account = await YouTubeAccount.findOneAndUpdate(
        { creator: creatorId, channelId: channelId.trim(), status: { $ne: "DISCONNECTED" } },
        {
            $set: {
                status: "DISCONNECTED",
                disconnectionReason: "Disconnected by creator",
                lastSyncedAt: new Date()
            }
        },
        { new: true }
    );

    if (!account) {
        throw createApiError(404, "Connected YouTube channel not found.");
    }

    return account;
};

const disconnectYouTubeConnection = async (creatorId) => {
    const connection = await YouTubeConnection.findOne({ creator: creatorId, status: { $ne: "DISCONNECTED" } })
        .select("+encryptedAccessToken +encryptedRefreshToken");

    if (!connection) {
        throw createApiError(404, "No active YouTube connection found.");
    }

    // Best-effort Google OAuth token revocation
    try {
        const tokenToRevoke = connection.encryptedRefreshToken
            ? decryptToken(connection.encryptedRefreshToken)
            : (connection.encryptedAccessToken ? decryptToken(connection.encryptedAccessToken) : null);

        if (tokenToRevoke) {
            await fetchWithTimeout(GOOGLE_REVOKE_URL, {
                method: "POST",
                headers: { "Content-Type": "application/x-www-form-urlencoded" },
                body: new URLSearchParams({ token: tokenToRevoke }).toString()
            });
        }
    } catch {
        // Non-fatal: local disconnect must still proceed.
    }

    await YouTubeConnection.updateOne(
        { _id: connection._id },
        {
            $set: {
                status: "DISCONNECTED",
                encryptedAccessToken: null,
                encryptedRefreshToken: null,
                disconnectionReason: "Disconnected by creator"
            }
        }
    );

    await YouTubeAccount.updateMany(
        { creator: creatorId, connection: connection._id, status: { $ne: "DISCONNECTED" } },
        {
            $set: {
                status: "DISCONNECTED",
                disconnectionReason: "Google connection disconnected by creator"
            }
        }
    );

    return { disconnected: true };
};

const syncStaleYouTubeAccounts = async ({ staleThresholdHours = 24, batchLimit = 50, delayMs = 500 } = {}) => {
    const cutoff = new Date(Date.now() - staleThresholdHours * 60 * 60 * 1000);
    const now = new Date();

    const staleAccounts = await YouTubeAccount.find({
        status: "CONNECTED",
        $or: [{ lastSyncedAt: null }, { lastSyncedAt: { $lte: cutoff } }],
        $and: [{ $or: [{ nextSyncRetryAt: null }, { nextSyncRetryAt: { $lte: now } }] }]
    })
        .sort({ lastSyncedAt: 1 })
        .limit(batchLimit);

    let synced = 0;
    let failed = 0;

    for (const acc of staleAccounts) {
        try {
            await refreshYouTubeAccountMetrics(acc.creator, acc.channelId);
            synced += 1;
        } catch (err) {
            failed += 1;
            const backoffHours = Math.min(24, Math.pow(2, acc.consecutiveSyncFailures || 0));
            await YouTubeAccount.updateOne(
                { _id: acc._id },
                {
                    $set: {
                        lastSyncAttemptAt: new Date(),
                        nextSyncRetryAt: new Date(Date.now() + backoffHours * 60 * 60 * 1000),
                        lastSyncError: sanitizeErrorMessage(err?.message)
                    },
                    $inc: { consecutiveSyncFailures: 1 }
                }
            );
            if (err?.statusCode === 429) {
                break;
            }
        }
        if (delayMs > 0) {
            await new Promise((r) => setTimeout(r, delayMs));
        }
    }

    return { total: staleAccounts.length, synced, failed };
};

export {
    generateYouTubeConnectUrl,
    processYouTubeOAuthCallback,
    getPendingYouTubeChannels,
    selectAndPersistYouTubeChannels,
    getConnectedYouTubeAccount,
    refreshYouTubeAccountMetrics,
    disconnectYouTubeChannel,
    disconnectYouTubeConnection,
    syncStaleYouTubeAccounts
};
