import crypto from "crypto";
import mongoose from "mongoose";
import YouTubeOAuthState from "./youtubeOAuthState.model.js";
import { encryptToken, decryptToken } from "../../../utils/helpers/encryption.helper.js";

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const TICKET_TTL_MS = 15 * 60 * 1000; // 15 minutes
const CLAIM_LEASE_DURATION_MS = 60 * 1000; // 60 seconds
const STATE_PURPOSE_TAG = "youtube-oauth-state-signing-key-v1";
const MAX_STATE_STRING_LENGTH = 512;
const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;
const ALLOWED_ORIGINS = new Set(["onboarding", "profile", "settings"]);

const normalizeOAuthOrigin = (origin) => {
    const clean = typeof origin === "string" ? origin.trim().toLowerCase() : "";
    return ALLOWED_ORIGINS.has(clean) ? clean : "profile";
};

const redactToken = () => "[REDACTED]";

const sha256Hex = (value) =>
    crypto.createHash("sha256").update(value, "utf8").digest("hex");

const MIN_SECRET_LENGTH = 32;

const getSigningSecret = () => {
    const dedicated = process.env.YOUTUBE_OAUTH_STATE_SECRET?.trim();
    if (dedicated) {
        if (dedicated.length < MIN_SECRET_LENGTH) {
            throw new Error("Invalid YouTube OAuth state configuration: YOUTUBE_OAUTH_STATE_SECRET must be at least 32 characters.");
        }
        return Buffer.from(dedicated, "utf8");
    }

    const sharedOAuthSecret = process.env.OAUTH_STATE_SECRET?.trim();
    if (sharedOAuthSecret) {
        if (sharedOAuthSecret.length < MIN_SECRET_LENGTH) {
            throw new Error("Invalid YouTube OAuth state configuration: OAUTH_STATE_SECRET must be at least 32 characters.");
        }
        return crypto
            .createHmac("sha256", sharedOAuthSecret)
            .update(STATE_PURPOSE_TAG)
            .digest();
    }

    const masterSecret = process.env.ACCESS_TOKEN_SECRET?.trim();
    if (!masterSecret || masterSecret.length < MIN_SECRET_LENGTH) {
        throw new Error("Invalid YouTube OAuth state configuration: ACCESS_TOKEN_SECRET must be at least 32 characters.");
    }

    return crypto
        .createHmac("sha256", masterSecret)
        .update(STATE_PURPOSE_TAG)
        .digest();
};

const verifyStatePayload = (stateString) => {
    if (typeof stateString !== "string" || !stateString.trim() || stateString.length > MAX_STATE_STRING_LENGTH) {
        throw new Error("Invalid OAuth state format.");
    }

    const decodedStr = Buffer.from(stateString.trim(), "base64url").toString("utf8");
    const parsed = JSON.parse(decodedStr);

    if (
        !parsed ||
        typeof parsed !== "object" ||
        typeof parsed.c !== "string" ||
        typeof parsed.n !== "string" ||
        typeof parsed.sig !== "string" ||
        !Number.isSafeInteger(parsed.exp)
    ) {
        throw new Error("Malformed OAuth state payload.");
    }

    if (!mongoose.Types.ObjectId.isValid(parsed.c) || !HEX_64_REGEX.test(parsed.n) || !HEX_64_REGEX.test(parsed.sig)) {
        throw new Error("Invalid OAuth state identifiers.");
    }

    const origin = normalizeOAuthOrigin(parsed.o);
    const canonical = `${parsed.c}:${parsed.n}:${parsed.exp}:${origin}`;
    const expectedSig = crypto
        .createHmac("sha256", getSigningSecret())
        .update(canonical)
        .digest("hex");

    const sigBuf = Buffer.from(parsed.sig, "hex");
    const expectedBuf = Buffer.from(expectedSig, "hex");

    if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
        throw new Error("Invalid OAuth state signature.");
    }

    return {
        creatorId: parsed.c,
        rawNonce: parsed.n,
        expiresAtMs: parsed.exp,
        origin
    };
};

const generateOAuthState = async (creatorId, origin = "profile") => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId.toString().trim())) {
        throw new Error("Invalid creatorId: creatorId must be a valid MongoDB ObjectId.");
    }

    const creatorIdStr = creatorId.toString().trim();
    const cleanOrigin = normalizeOAuthOrigin(origin);
    const signingSecret = getSigningSecret();

    const rawNonce = crypto.randomBytes(32).toString("hex");
    const nonceHash = sha256Hex(rawNonce);
    const expiresAtMs = Date.now() + STATE_TTL_MS;

    await YouTubeOAuthState.create({
        creator: creatorIdStr,
        recordType: "OAUTH_STATE",
        nonceHash,
        origin: cleanOrigin,
        expiresAt: new Date(expiresAtMs),
        isConsumed: false
    });

    const canonical = `${creatorIdStr}:${rawNonce}:${expiresAtMs}:${cleanOrigin}`;
    const sig = crypto
        .createHmac("sha256", signingSecret)
        .update(canonical)
        .digest("hex");

    return Buffer.from(
        JSON.stringify({ c: creatorIdStr, n: rawNonce, exp: expiresAtMs, o: cleanOrigin, sig }),
        "utf8"
    ).toString("base64url");
};

const getVerifiedOriginFromState = (stateString) => {
    try {
        const verified = verifyStatePayload(stateString);
        return verified.origin;
    } catch {
        return null;
    }
};

const consumeOAuthState = async (stateString) => {
    const verified = verifyStatePayload(stateString);

    if (Date.now() >= verified.expiresAtMs) {
        throw new Error("OAuth state has expired.");
    }

    const nonceHash = sha256Hex(verified.rawNonce);
    const now = new Date();

    const consumed = await YouTubeOAuthState.findOneAndUpdate(
        {
            recordType: "OAUTH_STATE",
            nonceHash,
            creator: verified.creatorId,
            isConsumed: false,
            expiresAt: { $gt: now }
        },
        {
            $set: {
                isConsumed: true,
                consumedAt: now
            }
        },
        { new: true }
    );

    if (!consumed) {
        throw new Error("OAuth state is invalid, expired, or has already been consumed.");
    }

    return {
        creatorId: verified.creatorId,
        origin: verified.origin
    };
};

const createOpaqueSelectionTicket = async ({
    creatorId,
    origin = "profile",
    pendingChannels = [],
    accessToken,
    refreshToken = null,
    tokenExpiresAt = null,
    grantedScopes = []
}) => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId.toString().trim())) {
        throw new Error("Invalid creatorId for selection ticket.");
    }
    if (!accessToken || typeof accessToken !== "string") {
        throw new Error("Access token is required to create selection ticket.");
    }

    const rawTicket = crypto.randomBytes(32).toString("hex");
    const ticketHash = sha256Hex(rawTicket);
    const cleanOrigin = normalizeOAuthOrigin(origin);

    await YouTubeOAuthState.create({
        creator: creatorId.toString().trim(),
        recordType: "SELECTION_TICKET",
        ticketHash,
        origin: cleanOrigin,
        pendingChannels,
        encryptedAccessToken: encryptToken(accessToken),
        encryptedRefreshToken: refreshToken ? encryptToken(refreshToken) : null,
        tokenExpiresAt: tokenExpiresAt ? new Date(tokenExpiresAt) : null,
        grantedScopes: Array.isArray(grantedScopes) ? grantedScopes : [],
        expiresAt: new Date(Date.now() + TICKET_TTL_MS),
        isConsumed: false,
        isCompleted: false
    });

    return rawTicket;
};

const verifyAndClaimSelectionTicket = async ({ rawTicket, creatorId, acquireClaim = false }) => {
    if (typeof rawTicket !== "string" || !HEX_64_REGEX.test(rawTicket.trim())) {
        throw new Error("Invalid channel selection ticket.");
    }
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId.toString().trim())) {
        throw new Error("Invalid creatorId.");
    }

    const ticketHash = sha256Hex(rawTicket.trim());
    const creatorIdStr = creatorId.toString().trim();
    const now = new Date();

    let ticketDoc = null;

    if (acquireClaim) {
        const claimId = crypto.randomBytes(24).toString("hex");
        const claimExpiresAt = new Date(Date.now() + CLAIM_LEASE_DURATION_MS);

        ticketDoc = await YouTubeOAuthState.findOneAndUpdate(
            {
                recordType: "SELECTION_TICKET",
                ticketHash,
                creator: creatorIdStr,
                isCompleted: false,
                isConsumed: false,
                expiresAt: { $gt: now },
                $or: [{ claimExpiresAt: null }, { claimExpiresAt: { $lte: now } }]
            },
            {
                $set: {
                    claimId,
                    claimExpiresAt,
                    consumedAt: now
                }
            },
            { new: true }
        ).select("+encryptedAccessToken +encryptedRefreshToken");
    } else {
        ticketDoc = await YouTubeOAuthState.findOne({
            recordType: "SELECTION_TICKET",
            ticketHash,
            creator: creatorIdStr,
            isCompleted: false,
            isConsumed: false,
            expiresAt: { $gt: now }
        });
    }

    if (!ticketDoc) {
        throw new Error(`Channel selection ticket (${redactToken()}) is invalid, expired, or already in use.`);
    }

    const sanitizedChannels = (ticketDoc.pendingChannels || []).map((ch) => ({
        channelId: ch.channelId,
        channelTitle: ch.channelTitle,
        customUrl: ch.customUrl || "",
        description: ch.description || "",
        profilePictureUrl: ch.profilePictureUrl || "",
        subscriberCount: ch.subscriberCount ?? 0,
        videoCount: ch.videoCount ?? 0,
        viewCount: ch.viewCount ?? 0,
        uploadsPlaylistId: ch.uploadsPlaylistId || ""
    }));

    if (!acquireClaim) {
        return {
            ticketId: ticketDoc._id,
            origin: ticketDoc.origin,
            pendingChannels: sanitizedChannels
        };
    }

    return {
        ticketId: ticketDoc._id,
        claimId: ticketDoc.claimId,
        origin: ticketDoc.origin,
        pendingChannels: sanitizedChannels,
        accessToken: ticketDoc.encryptedAccessToken ? decryptToken(ticketDoc.encryptedAccessToken) : null,
        refreshToken: ticketDoc.encryptedRefreshToken ? decryptToken(ticketDoc.encryptedRefreshToken) : null,
        tokenExpiresAt: ticketDoc.tokenExpiresAt,
        grantedScopes: ticketDoc.grantedScopes || []
    };
};

const completeSelectionTicket = async ({ ticketId, claimId }) => {
    const now = new Date();
    const updated = await YouTubeOAuthState.findOneAndUpdate(
        {
            _id: ticketId,
            claimId,
            isCompleted: false,
            claimExpiresAt: { $gt: now }
        },
        {
            $set: {
                isConsumed: true,
                isCompleted: true,
                completedAt: now,
                encryptedAccessToken: null,
                encryptedRefreshToken: null
            }
        },
        { new: true }
    );

    if (!updated) {
        throw new Error("Failed to finalize selection ticket: claim lease lost or already completed.");
    }

    return updated;
};

const releaseSelectionTicketClaim = async ({ ticketId, claimId }) => {
    if (!ticketId || !claimId) return null;
    return YouTubeOAuthState.findOneAndUpdate(
        {
            _id: ticketId,
            claimId,
            isCompleted: false
        },
        {
            $set: {
                claimId: null,
                claimExpiresAt: null
            }
        },
        { new: true }
    );
};

export {
    normalizeOAuthOrigin,
    generateOAuthState,
    consumeOAuthState,
    getVerifiedOriginFromState,
    createOpaqueSelectionTicket,
    verifyAndClaimSelectionTicket,
    completeSelectionTicket,
    releaseSelectionTicketClaim
};
