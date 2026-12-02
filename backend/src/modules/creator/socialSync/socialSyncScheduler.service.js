import { syncStaleInstagramAccounts } from "../instagram/instagram.service.js";
import { syncStaleFacebookAccounts } from "../facebook/facebook.service.js";
import {
    DEFAULT_JOB_NAME,
    DEFAULT_LEASE_DURATION_MS,
    acquireDistributedLock,
    renewDistributedLock,
    releaseDistributedLock,
    generateLockOwnerId
} from "./socialSyncLock.model.js";

const DEFAULT_STALE_THRESHOLD_HOURS = 24;
const DEFAULT_BATCH_LIMIT = 50;
const DEFAULT_DELAY_MS = 500;
const DEFAULT_RENEW_EVERY_ACCOUNTS = 10;

const resolvePositiveNumber = (rawValue, fallback, { integer = false, min = 1, max = Number.MAX_SAFE_INTEGER } = {}) => {
    if (rawValue === undefined || rawValue === null || rawValue === "") {
        return fallback;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
        return fallback;
    }
    return integer ? Math.floor(parsed) : parsed;
};

const resolveNonNegativeNumber = (rawValue, fallback, { integer = false, max = Number.MAX_SAFE_INTEGER } = {}) => {
    if (rawValue === undefined || rawValue === null || rawValue === "") {
        return fallback;
    }
    const parsed = Number(rawValue);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > max) {
        return fallback;
    }
    return integer ? Math.floor(parsed) : parsed;
};

const sanitizeErrorMessage = (err) => {
    const raw =
        (typeof err?.userFriendlyReason === "string" && err.userFriendlyReason.trim()) ||
        (typeof err?.message === "string" && err.message.trim()) ||
        "Unexpected social sync failure.";
    return raw
        .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
        .replace(/EA[A-Za-z0-9_-]{10,}/g, "[REDACTED_TOKEN]")
        .slice(0, 300);
};

const sanitizePlatformSummary = (result) => {
    if (!result || typeof result !== "object") {
        return null;
    }
    return {
        total: Number.isFinite(Number(result.total)) ? Number(result.total) : 0,
        synced: Number.isFinite(Number(result.synced)) ? Number(result.synced) : 0,
        failed: Number.isFinite(Number(result.failed)) ? Number(result.failed) : 0,
        skipped: Number.isFinite(Number(result.skipped)) ? Number(result.skipped) : 0,
        rateLimited: Boolean(result.rateLimited),
        ...(result.error ? { error: sanitizeErrorMessage({ message: String(result.error) }) } : {})
    };
};

/**
 * Executes the common Instagram + Facebook 24-hour metric synchronization job
 * under a MongoDB distributed lease so concurrent instances cannot overlap.
 *
 * Designed for external cron execution (`backend/src/scripts/runSocialSyncScheduler.js`).
 *
 * @param {Object} [options={}]
 * @param {string} [options.jobName]
 * @param {string} [options.ownerId]
 * @param {number} [options.staleThresholdHours]
 * @param {number} [options.batchLimit]
 * @param {number} [options.delayMs]
 * @param {number} [options.leaseDurationMs]
 * @param {number} [options.renewEveryAccounts]
 * @param {Object} [options._deps] - Optional dependency overrides for deterministic unit testing
 * @returns {Promise<Object>} Sanitized execution summary
 */
const runSocialSyncJob = async (options = {}) => {
    const {
        jobName = DEFAULT_JOB_NAME,
        ownerId,
        staleThresholdHours: optStaleHours,
        batchLimit: optBatchLimit,
        delayMs: optDelayMs,
        leaseDurationMs: optLeaseMs,
        renewEveryAccounts: optRenewEvery,
        _deps = {}
    } = options;

    const acquireLock = _deps.acquireLock || acquireDistributedLock;
    const renewLock = _deps.renewLock || renewDistributedLock;
    const releaseLock = _deps.releaseLock || releaseDistributedLock;
    const syncInstagram = _deps.syncInstagram || syncStaleInstagramAccounts;
    const syncFacebook = _deps.syncFacebook || syncStaleFacebookAccounts;

    const staleThresholdHours = resolvePositiveNumber(
        optStaleHours ?? process.env.SOCIAL_SYNC_STALE_HOURS,
        DEFAULT_STALE_THRESHOLD_HOURS,
        { max: 24 * 30 }
    );
    const batchLimit = resolvePositiveNumber(
        optBatchLimit ?? process.env.SOCIAL_SYNC_BATCH_LIMIT,
        DEFAULT_BATCH_LIMIT,
        { integer: true, max: 500 }
    );
    const delayMs = resolveNonNegativeNumber(
        optDelayMs ?? process.env.SOCIAL_SYNC_DELAY_MS,
        DEFAULT_DELAY_MS,
        { integer: true, max: 60000 }
    );
    const leaseDurationMs = resolvePositiveNumber(
        optLeaseMs ?? process.env.SOCIAL_SYNC_LEASE_MS,
        DEFAULT_LEASE_DURATION_MS,
        { integer: true, min: 1000, max: 24 * 60 * 60 * 1000 }
    );
    const renewEveryAccounts = resolvePositiveNumber(
        optRenewEvery,
        DEFAULT_RENEW_EVERY_ACCOUNTS,
        { integer: true, max: 100 }
    );

    const cleanOwnerId =
        typeof ownerId === "string" && ownerId.trim().length > 0
            ? ownerId.trim()
            : generateLockOwnerId();

    const startedAt = new Date();

    const lockResult = await acquireLock({
        jobName,
        ownerId: cleanOwnerId,
        leaseDurationMs
    });

    if (!lockResult?.acquired) {
        const finishedAt = new Date();
        console.log(
            `[SocialSync] Distributed lock "${jobName}" is currently held by another instance; skipping run.`
        );
        return {
            executed: false,
            skippedDueToLock: true,
            lockReleased: false,
            jobName,
            ownerId: cleanOwnerId,
            startedAt: startedAt.toISOString(),
            finishedAt: finishedAt.toISOString(),
            durationMs: Math.max(0, finishedAt.getTime() - startedAt.getTime()),
            instagram: null,
            facebook: null
        };
    }

    console.log(
        `[SocialSync] Started at ${startedAt.toISOString()} (job="${jobName}", owner="${cleanOwnerId}", staleThresholdHours=${staleThresholdHours}, batchLimit=${batchLimit}, delayMs=${delayMs})`
    );

    let processedSinceRenewal = 0;
    let lastRenewedAt = Date.now();
    let lockLost = false;
    let lockLossReason = null;
    let instagramSummary = null;
    let facebookSummary = null;
    let activePlatformProgress = null;

    const createLeaseLostError = (message) => {
        const err = new Error(message);
        err.code = "LOCK_LEASE_LOST";
        err.isLockLeaseLost = true;
        return err;
    };

    const attemptLeaseRenewal = async () => {
        try {
            const renewRes = await renewLock({
                jobName,
                ownerId: cleanOwnerId,
                leaseDurationMs
            });
            if (!renewRes?.renewed) {
                lockLost = true;
                lockLossReason = `Distributed lock ownership lost for "${jobName}" (owner="${cleanOwnerId}").`;
                console.error(`[SocialSync] ${lockLossReason}`);
                throw createLeaseLostError(lockLossReason);
            }
            processedSinceRenewal = 0;
            lastRenewedAt = Date.now();
            return true;
        } catch (renewErr) {
            if (renewErr?.isLockLeaseLost) {
                throw renewErr;
            }
            lockLost = true;
            const safeReason = sanitizeErrorMessage(renewErr);
            lockLossReason = `Lease renewal failed for "${jobName}": ${safeReason}`;
            console.error(`[SocialSync] ${lockLossReason}`);
            throw createLeaseLostError(lockLossReason);
        }
    };

    const handleAccountProcessed = async (progress) => {
        if (progress && typeof progress === "object" && progress.results && typeof progress.results === "object") {
            activePlatformProgress = progress.results;
        }

        if (lockLost) {
            throw createLeaseLostError(
                lockLossReason || `Distributed lock ownership lost for "${jobName}".`
            );
        }

        processedSinceRenewal += 1;
        const elapsedSinceRenew = Date.now() - lastRenewedAt;
        const shouldRenewByTime = elapsedSinceRenew >= Math.floor(leaseDurationMs / 3);

        if (processedSinceRenewal >= renewEveryAccounts || shouldRenewByTime) {
            await attemptLeaseRenewal();
        }
    };

    let lockReleased = false;
    let summary = null;

    try {
        // 1. Instagram Stale Account Sync
        activePlatformProgress = null;
        try {
            const igResult = await syncInstagram({
                staleThresholdHours,
                batchLimit,
                delayMs,
                onAccountProcessed: handleAccountProcessed
            });
            instagramSummary = sanitizePlatformSummary(igResult);
            console.log("[SocialSync] Instagram batch summary:", JSON.stringify(instagramSummary));
        } catch (igErr) {
            const safeErr = sanitizeErrorMessage(igErr);
            const partial = sanitizePlatformSummary(activePlatformProgress);
            instagramSummary = {
                total: partial?.total ?? 0,
                synced: partial?.synced ?? 0,
                failed: partial?.failed ?? 0,
                skipped: partial?.skipped ?? 0,
                rateLimited: partial?.rateLimited ?? false,
                error: safeErr
            };
            console.error(`[SocialSync] Instagram batch aborted unexpectedly: ${safeErr}`);
        }

        // Before starting Facebook, abort if lock ownership was lost or if lease threshold elapsed
        if (!lockLost && Date.now() - lastRenewedAt >= Math.floor(leaseDurationMs / 3)) {
            try {
                await attemptLeaseRenewal();
            } catch {
                // lockLost and lockLossReason are already populated
            }
        }

        // 2. Facebook Stale Page Sync (runs independently if Instagram failed, but NEVER if lock ownership was lost)
        activePlatformProgress = null;
        if (lockLost) {
            const skipReason =
                lockLossReason ||
                `Distributed lock ownership lost for "${jobName}"; skipping Facebook batch.`;
            facebookSummary = {
                total: 0,
                synced: 0,
                failed: 0,
                skipped: 0,
                rateLimited: false,
                error: skipReason
            };
            console.error(`[SocialSync] Skipping Facebook batch: ${skipReason}`);
        } else {
            try {
                const fbResult = await syncFacebook({
                    staleThresholdHours,
                    batchLimit,
                    delayMs,
                    onAccountProcessed: handleAccountProcessed
                });
                facebookSummary = sanitizePlatformSummary(fbResult);
                console.log("[SocialSync] Facebook batch summary:", JSON.stringify(facebookSummary));
            } catch (fbErr) {
                const safeErr = sanitizeErrorMessage(fbErr);
                const partial = sanitizePlatformSummary(activePlatformProgress);
                facebookSummary = {
                    total: partial?.total ?? 0,
                    synced: partial?.synced ?? 0,
                    failed: partial?.failed ?? 0,
                    skipped: partial?.skipped ?? 0,
                    rateLimited: partial?.rateLimited ?? false,
                    error: safeErr
                };
                console.error(`[SocialSync] Facebook batch aborted unexpectedly: ${safeErr}`);
            }
        }
    } finally {
        const finishedAt = new Date();
        const durationMs = Math.max(0, finishedAt.getTime() - startedAt.getTime());

        summary = {
            jobName,
            ownerId: cleanOwnerId,
            startedAt: startedAt.toISOString(),
            finishedAt: finishedAt.toISOString(),
            durationMs,
            lockLost,
            instagram: instagramSummary,
            facebook: facebookSummary
        };

        try {
            const rel = await releaseLock({
                jobName,
                ownerId: cleanOwnerId,
                lastRunStats: summary
            });
            lockReleased = Boolean(rel?.released);
        } catch (relErr) {
            console.error(
                `[SocialSync] Failed to release distributed lock "${jobName}": ${sanitizeErrorMessage(relErr)}`
            );
        }

        console.log(
            `[SocialSync] Completed in ${durationMs}ms (lockReleased=${lockReleased}, lockLost=${lockLost})`
        );
    }

    return {
        executed: true,
        skippedDueToLock: false,
        lockReleased,
        lockLost,
        ...summary
    };
};

export {
    runSocialSyncJob,
    DEFAULT_STALE_THRESHOLD_HOURS,
    DEFAULT_BATCH_LIMIT,
    DEFAULT_DELAY_MS,
    DEFAULT_RENEW_EVERY_ACCOUNTS
};
export default {
    runSocialSyncJob
};
