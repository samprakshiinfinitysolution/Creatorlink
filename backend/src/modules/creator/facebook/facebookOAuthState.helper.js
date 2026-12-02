import crypto from "crypto";
import mongoose from "mongoose";
import FacebookOAuthState from "./facebookOAuthState.model.js";
import { encryptToken, decryptToken } from "../../../utils/helpers/encryption.helper.js";
import createApiError from "../../../utils/ApiError.js";

const STATE_TTL_MS = 10 * 60 * 1000; // 10 minutes
const CLAIM_LEASE_DURATION_MS = 60 * 1000; // 60 seconds processing lease
const STATE_PURPOSE_TAG = "facebook-oauth-state-signing-key-v1";
const MAX_STATE_STRING_LENGTH = 512;
const HEX_64_REGEX = /^[0-9a-fA-F]{64}$/;
const ALLOWED_ORIGINS = new Set(["settings", "onboarding", "profile"]);

const normalizeOAuthOrigin = (origin) => {
    const clean = typeof origin === "string" ? origin.trim().toLowerCase() : "";
    return ALLOWED_ORIGINS.has(clean) ? clean : "settings";
};

// Securely derives a dedicated HMAC key for Facebook state signing without reusing other keys.
const getSigningSecret = () => {
    if (process.env.FACEBOOK_OAUTH_STATE_SECRET && process.env.FACEBOOK_OAUTH_STATE_SECRET.trim().length >= 32) {
        return Buffer.from(process.env.FACEBOOK_OAUTH_STATE_SECRET.trim(), "utf8");
    }

    if (process.env.OAUTH_STATE_SECRET && process.env.OAUTH_STATE_SECRET.trim().length >= 32) {
        return crypto
            .createHmac("sha256", Buffer.from(process.env.OAUTH_STATE_SECRET.trim(), "utf8"))
            .update(STATE_PURPOSE_TAG)
            .digest();
    }

    const masterSecret = process.env.ACCESS_TOKEN_SECRET;

    if (!masterSecret) {
        throw new Error("Unable to derive OAuth state signing key: ACCESS_TOKEN_SECRET is missing.");
    }

    // Derives a dedicated 32-byte key specifically scoped to Facebook OAuth state signing.
    return crypto
        .createHmac("sha256", masterSecret)
        .update(STATE_PURPOSE_TAG)
        .digest();
};

// Generates a cryptographically random, signed Facebook OAuth state and records it in MongoDB.
const generateOAuthState = async (creatorId, origin = "settings") => {
    if (!creatorId) {
        throw new Error("Invalid creatorId: creatorId is required to generate OAuth state.");
    }

    const creatorIdStr = creatorId.toString().trim();

    if (!mongoose.Types.ObjectId.isValid(creatorIdStr)) {
        throw new Error("Invalid creatorId: creatorId must be a valid MongoDB ObjectId.");
    }

    const cleanOrigin = normalizeOAuthOrigin(origin);

    // 1. Validate signing configuration BEFORE touching the database.
    const signingSecret = getSigningSecret();

    // 2. Generate 32 bytes (64 hex characters) of cryptographically secure randomness.
    const rawNonce = crypto.randomBytes(32).toString("hex");

    // 3. Hash nonce with SHA-256 for persistent database indexing.
    const nonceHash = crypto
        .createHash("sha256")
        .update(rawNonce)
        .digest("hex");

    // 4. Set strict 10-minute expiry timestamp.
    const expiresAt = new Date(Date.now() + STATE_TTL_MS);

    // 5. Persist state transaction in MongoDB with isConsumed: false.
    await FacebookOAuthState.create({
        creator: creatorIdStr,
        nonceHash,
        expiresAt,
        isConsumed: false,
        isCompleted: false
    });

    // 6. Build state payload.
    const payload = {
        c: creatorIdStr,
        n: rawNonce,
        exp: expiresAt.getTime(),
        o: cleanOrigin
    };

    // 7. Sign the canonical string representation with HMAC-SHA256.
    const serializedPayload = `${payload.c}:${payload.n}:${payload.exp}:${payload.o}`;
    const signature = crypto
        .createHmac("sha256", signingSecret)
        .update(serializedPayload)
        .digest("hex");

    // 8. Return URL-safe base64 string.
    return Buffer.from(
        JSON.stringify({
            ...payload,
            sig: signature
        }),
        "utf8"
    ).toString("base64url");
};

// Validates, verifies signature, and atomically consumes an incoming Facebook OAuth state string.
const consumeOAuthState = async (stateString) => {
    // 1. Guard against missing or excessively long state strings.
    if (typeof stateString !== "string" || stateString.trim().length === 0) {
        throw new Error("Invalid OAuth state: state parameter is missing or empty.");
    }

    const trimmedState = stateString.trim();

    if (trimmedState.length > MAX_STATE_STRING_LENGTH) {
        throw new Error("Invalid OAuth state: state parameter exceeds maximum allowed length.");
    }

    if (!/^[A-Za-z0-9_-]+$/.test(trimmedState)) {
        throw new Error("Malformed OAuth state parameter.");
    }

    // 2. Decode base64url payload.
    let parsedState;
    try {
        const decodedJson = Buffer.from(trimmedState, "base64url").toString("utf8");
        parsedState = JSON.parse(decodedJson);
    } catch {
        throw new Error("Malformed OAuth state parameter.");
    }

    if (!parsedState || typeof parsedState !== "object" || Array.isArray(parsedState)) {
        throw new Error("Invalid OAuth state: state payload must be a JSON object.");
    }

    const { c: creatorId, n: rawNonce, exp: expiresAtTime, o: rawOrigin, sig: signature } = parsedState;
    const origin = normalizeOAuthOrigin(rawOrigin);

    // 3. Strict field validations.
    if (!creatorId || typeof creatorId !== "string" || !mongoose.Types.ObjectId.isValid(creatorId.trim())) {
        throw new Error("Invalid OAuth state: creatorId must be a valid MongoDB ObjectId.");
    }

    if (!rawNonce || typeof rawNonce !== "string" || !HEX_64_REGEX.test(rawNonce.trim())) {
        throw new Error("Invalid OAuth state: rawNonce must be exactly 64 hexadecimal characters.");
    }

    if (!signature || typeof signature !== "string" || !HEX_64_REGEX.test(signature.trim())) {
        throw new Error("Invalid OAuth state: signature must be exactly 64 hexadecimal characters.");
    }

    if (typeof expiresAtTime !== "number" || !Number.isSafeInteger(expiresAtTime)) {
        throw new Error("Invalid OAuth state: expiresAt must be a valid safe integer timestamp.");
    }

    // 4. Reject expired states (current time >= expiry).
    const now = Date.now();
    if (now >= expiresAtTime) {
        throw new Error("OAuth state has expired. Please initiate Facebook connection again.");
    }

    // 5. Verify HMAC signature in constant time.
    const signingSecret = getSigningSecret();
    const serializedPayloadWithOrigin = `${creatorId.trim()}:${rawNonce.trim()}:${expiresAtTime}:${origin}`;
    const serializedPayloadLegacy = `${creatorId.trim()}:${rawNonce.trim()}:${expiresAtTime}`;

    const serializedPayload = rawOrigin ? serializedPayloadWithOrigin : serializedPayloadLegacy;
    const expectedSignature = crypto
        .createHmac("sha256", signingSecret)
        .update(serializedPayload)
        .digest("hex");

    const providedSigBuffer = Buffer.from(signature.trim(), "hex");
    const expectedSigBuffer = Buffer.from(expectedSignature, "hex");

    if (
        providedSigBuffer.length !== expectedSigBuffer.length ||
        !crypto.timingSafeEqual(providedSigBuffer, expectedSigBuffer)
    ) {
        throw new Error("Invalid OAuth state signature. Potential CSRF or tampering detected.");
    }

    // 6. Compute nonce hash to locate MongoDB record.
    const nonceHash = crypto
        .createHash("sha256")
        .update(rawNonce.trim())
        .digest("hex");

    // 7. Atomically find and consume the state document.
    const consumedState = await FacebookOAuthState.findOneAndUpdate(
        {
            nonceHash,
            creator: creatorId.trim(),
            isConsumed: false,
            expiresAt: { $gt: new Date() }
        },
        {
            $set: {
                isConsumed: true,
                consumedAt: new Date()
            }
        },
        {
            returnDocument: "after"
        }
    );

    // 8. If atomic update failed, determine the exact security violation.
    if (!consumedState) {
        const existingRecord = await FacebookOAuthState.findOne({ nonceHash });

        if (existingRecord && existingRecord.isCompleted) {
            throw new Error("OAuth state has already been finalized and completed.");
        }

        if (existingRecord && existingRecord.isConsumed) {
            throw new Error("OAuth state has already been consumed (replay attack detected).");
        }

        if (existingRecord && existingRecord.expiresAt <= new Date()) {
            throw new Error("OAuth state has expired in database.");
        }

        throw new Error("OAuth state not found or unauthorized for this creator.");
    }

    return {
        creatorId: consumedState.creator.toString(),
        origin
    };
};

// Cryptographically verifies the signature on an OAuth state string and extracts the origin without consuming state.
const getVerifiedOriginFromState = (stateString) => {
    if (!stateString || typeof stateString !== "string") return "settings";
    try {
        const decodedJson = Buffer.from(stateString.trim(), "base64url").toString("utf8");
        const parsed = JSON.parse(decodedJson);
        if (!parsed || !parsed.c || !parsed.n || !parsed.exp || !parsed.sig) return "settings";
        const origin = normalizeOAuthOrigin(parsed.o);
        const signingSecret = getSigningSecret();
        const payloadWithOrigin = `${parsed.c.trim()}:${parsed.n.trim()}:${parsed.exp}:${origin}`;
        const payloadLegacy = `${parsed.c.trim()}:${parsed.n.trim()}:${parsed.exp}`;
        const serialized = parsed.o ? payloadWithOrigin : payloadLegacy;
        const expectedSig = crypto.createHmac("sha256", signingSecret).update(serialized).digest("hex");
        const sigBuf = Buffer.from(parsed.sig.trim(), "hex");
        const expBuf = Buffer.from(expectedSig, "hex");
        if (sigBuf.length === expBuf.length && crypto.timingSafeEqual(sigBuf, expBuf)) {
            return origin;
        }
    } catch { }
    return "settings";
};

/**
 * Atomically acquires or reclaims a processing lease on a Facebook OAuth state record.
 * 
 * Supports both:
 * 1. Initial unconsumed claim (isConsumed: false)
 * 2. Lease reclamation when previous claim lease has expired (isConsumed: true, claimExpiresAt <= now),
 *    allowing crash recovery without re-authorization.
 * 
 * Strict Guarantees:
 * - A completed ticket (isCompleted: true) can NEVER be claimed or leased again.
 * - An active unexpired lease cannot be usurped by a concurrent request.
 * - Returns a unique cryptographically random claimId (fencing token).
 */
const acquireOAuthStateClaim = async ({
    nonceHash,
    creatorId,
    leaseDurationMs = CLAIM_LEASE_DURATION_MS
}) => {
    if (!nonceHash || typeof nonceHash !== "string") {
        throw createApiError(400, "Security nonce hash is required to acquire state claim.");
    }
    if (!creatorId) {
        throw createApiError(400, "Creator ID is required to acquire state claim.");
    }

    const now = new Date();
    const claimExpiresAt = new Date(now.getTime() + leaseDurationMs);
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
            throw createApiError(403, "Facebook OAuth state / selection ticket has already been used.");
        }
        if (existingRecord && existingRecord.isConsumed && existingRecord.claimExpiresAt > now) {
            throw createApiError(403, "Facebook OAuth state is currently being processed by another request. Please try again shortly.");
        }
        if (existingRecord && existingRecord.expiresAt <= now) {
            throw createApiError(400, "Facebook OAuth state has expired. Please initiate Facebook connection again.");
        }
        if (existingRecord && existingRecord.creator.toString() !== creatorId.toString()) {
            throw createApiError(403, "Facebook OAuth state was issued to a different creator.");
        }
        throw createApiError(403, "Facebook OAuth state is invalid or has already been claimed by another request.");
    }

    return {
        success: true,
        claimId,
        claimExpiresAt,
        claimedState
    };
};

/**
 * Verifies that a specific claimId is STILL the active, unexpired lease on the OAuth state record.
 * Used for pre-persistence fencing checks and transactional validation.
 */
const verifyActiveClaim = async ({
    nonceHash,
    creatorId,
    claimId,
    session = null
}) => {
    if (!nonceHash || !creatorId || !claimId) {
        return null;
    }

    const now = new Date();
    const query = {
        nonceHash,
        creator: creatorId,
        claimId,
        isCompleted: { $ne: true },
        claimExpiresAt: { $gt: now },
        expiresAt: { $gt: now }
    };

    let findQuery = FacebookOAuthState.findOne(query);
    if (session) {
        findQuery = findQuery.session(session);
    }

    return await findQuery;
};

/**
 * Safely releases an active claim lease upon a processing or API failure.
 * 
 * Strict Guarantees:
 * - Releases the claim ONLY IF this request's unique claimId matches.
 * - If the claim lease already expired and was reclaimed by another request, this request
 *   CANNOT release the new request's claim.
 * - If the ticket is completed (isCompleted: true), it is never released.
 */
const releaseOAuthStateClaim = async ({
    nonceHash,
    creatorId,
    claimId
}) => {
    if (!nonceHash || !creatorId || !claimId) {
        return false;
    }

    const now = new Date();
    const result = await FacebookOAuthState.updateOne(
        {
            nonceHash,
            creator: creatorId,
            claimId,
            isCompleted: { $ne: true },
            expiresAt: { $gt: now }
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

    return result.modifiedCount > 0;
};

/**
 * Permanently finalizes the OAuth state upon successful account connection and profile persistence.
 * 
 * Strict Guarantees:
 * - Atomic commit with claim fencing: requires claimId to match the active unexpired lease.
 * - Sets isCompleted: true and records completedAt timestamp.
 * - Supports execution inside a MongoDB transaction session.
 * - Once finalized, the state record can NEVER be leased, reclaimed, or replayed.
 */
const finalizeOAuthState = async ({
    nonceHash,
    creatorId,
    claimId,
    session = null
}) => {
    if (!nonceHash || !creatorId || !claimId) {
        throw createApiError(400, "Missing required parameters for OAuth state finalization.");
    }

    const now = new Date();
    const filter = {
        nonceHash,
        creator: creatorId,
        claimId,
        isCompleted: { $ne: true },
        claimExpiresAt: { $gt: now },
        expiresAt: { $gt: now }
    };

    const update = {
        $set: {
            isCompleted: true,
            completedAt: now
        }
    };

    let updateQuery = FacebookOAuthState.findOneAndUpdate(filter, update, {
        returnDocument: "after"
    });

    if (session) {
        updateQuery = updateQuery.session(session);
    }

    const finalizedState = await updateQuery;
    if (!finalizedState) {
        throw createApiError(
            403,
            "Failed to finalize Facebook OAuth state: claim lease expired, completed, or was superseded by another request."
        );
    }

    return finalizedState;
};

/**
 * Generates an encrypted, signed selection ticket envelope when Facebook OAuth yields multiple eligible accounts.
 * Uses AES-256-GCM encryption with TOKEN_ENCRYPTION_KEY, signed with Facebook-specific HMAC secret.
 */
const generateAccountSelectionTicket = async ({
    creatorId,
    accessToken,
    expiresIn = 5184000,
    accounts = [],
    rawNonce = null,
    origin = "settings"
}) => {
    if (!creatorId) {
        throw createApiError(400, "Creator ID is required to generate selection ticket.");
    }
    if (!accessToken || typeof accessToken !== "string" || accessToken.trim().length === 0) {
        throw createApiError(400, "Access token is required to generate selection ticket.");
    }

    const nonceToUse = rawNonce || crypto.randomBytes(32).toString("hex");
    const nonceHash = crypto.createHash("sha256").update(nonceToUse).digest("hex");

    // Ensure state record exists in MongoDB for this ticket
    const existing = await FacebookOAuthState.findOne({ nonceHash });
    if (!existing) {
        const expiresAt = new Date(Date.now() + STATE_TTL_MS);
        await FacebookOAuthState.create({
            creator: creatorId,
            nonceHash,
            expiresAt,
            isConsumed: false,
            isCompleted: false
        });
    }

    const payload = {
        c: creatorId.toString(),
        t: accessToken.trim(),
        exp: expiresIn,
        expAt: Date.now() + STATE_TTL_MS,
        acc: accounts,
        n: nonceToUse,
        o: normalizeOAuthOrigin(origin)
    };

    const encrypted = encryptToken(JSON.stringify(payload));
    const signingSecret = getSigningSecret();
    const ciphertext = `${encrypted.iv}:${encrypted.content}:${encrypted.tag}`;
    const signature = crypto.createHmac("sha256", signingSecret).update(ciphertext).digest("hex");

    const envelope = {
        c: ciphertext,
        s: signature
    };

    return Buffer.from(JSON.stringify(envelope), "utf8").toString("base64url");
};

/**
 * Decrypts, verifies HMAC signature, checks expiry, and validates the selection ticket
 * against FacebookOAuthState in MongoDB.
 */
const parseAndVerifySelectionTicket = async (ticketString, creatorId = null) => {
    if (!ticketString || typeof ticketString !== "string" || ticketString.trim().length === 0) {
        throw createApiError(400, "Selection ticket parameter is missing or empty.");
    }

    let parsedEnvelope;
    try {
        const decoded = Buffer.from(ticketString.trim(), "base64url").toString("utf8");
        parsedEnvelope = JSON.parse(decoded);
    } catch {
        throw createApiError(400, "Malformed selection ticket envelope.");
    }

    if (!parsedEnvelope || typeof parsedEnvelope.c !== "string" || typeof parsedEnvelope.s !== "string") {
        throw createApiError(400, "Malformed selection ticket envelope.");
    }

    const signingSecret = getSigningSecret();
    const expectedSig = crypto.createHmac("sha256", signingSecret).update(parsedEnvelope.c).digest("hex");

    const sigBuf = Buffer.from(parsedEnvelope.s, "hex");
    const expBuf = Buffer.from(expectedSig, "hex");
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
        throw createApiError(403, "Invalid or tampered selection ticket signature.");
    }

    const parts = parsedEnvelope.c.split(":");
    if (parts.length !== 3) {
        throw createApiError(400, "Malformed selection ticket ciphertext.");
    }

    let decryptedText;
    try {
        decryptedText = decryptToken({
            iv: parts[0],
            content: parts[1],
            tag: parts[2]
        });
    } catch {
        throw createApiError(400, "Failed to decrypt selection ticket.");
    }

    let payload;
    try {
        payload = JSON.parse(decryptedText);
    } catch {
        throw createApiError(400, "Malformed selection ticket decrypted payload.");
    }

    if (payload.expAt && Date.now() > payload.expAt) {
        throw createApiError(400, "Selection ticket has expired. Please initiate Facebook connection again.");
    }

    if (creatorId && payload.c !== creatorId.toString()) {
        throw createApiError(403, "Selection ticket was issued to a different creator.");
    }

    if (!payload.n || typeof payload.n !== "string") {
        throw createApiError(400, "Selection ticket missing security nonce.");
    }

    const nonceHash = crypto.createHash("sha256").update(payload.n).digest("hex");
    const stateDoc = await FacebookOAuthState.findOne({ nonceHash });

    if (!stateDoc) {
        throw createApiError(400, "Selection ticket session was not found or has expired.");
    }

    if (new Date() > new Date(stateDoc.expiresAt)) {
        throw createApiError(400, "Selection ticket has expired. Please initiate Facebook connection again.");
    }

    if (stateDoc.isCompleted) {
        throw createApiError(403, "Selection ticket has already been used. Please initiate Facebook connection again.");
    }

    const now = new Date();
    if (stateDoc.isConsumed && (!stateDoc.claimExpiresAt || stateDoc.claimExpiresAt > now)) {
        throw createApiError(403, "Selection ticket is currently being processed by another request.");
    }

    return { payload, nonceHash };
};

export {
    getSigningSecret,
    generateOAuthState,
    consumeOAuthState,
    getVerifiedOriginFromState,
    acquireOAuthStateClaim,
    verifyActiveClaim,
    releaseOAuthStateClaim,
    finalizeOAuthState,
    generateAccountSelectionTicket,
    parseAndVerifySelectionTicket,
    CLAIM_LEASE_DURATION_MS,
    normalizeOAuthOrigin
};
