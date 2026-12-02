import crypto from "crypto";
import os from "os";
import mongoose from "mongoose";

const DEFAULT_JOB_NAME = "social-metrics-auto-sync";
const DEFAULT_LEASE_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const SENSITIVE_KEY_PATTERN = /token|secret|password|credential|cookie|api[-_]?key/i;

const socialSyncLockSchema = new mongoose.Schema(
    {
        // Unique identifier of the scheduled job (e.g. "social-metrics-auto-sync").
        jobName: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },

        // Unique fencing/owner identifier for the process currently holding the lease.
        // Null when no process holds the lock.
        ownerId: {
            type: String,
            default: null,
            trim: true
        },

        // Timestamp when the current (or most recent) lease was acquired.
        acquiredAt: {
            type: Date,
            default: null
        },

        // Timestamp of the latest heartbeat renewal or release.
        heartbeatAt: {
            type: Date,
            default: null
        },

        // Timestamp after which an unrenewed lease is considered expired and reclaimable.
        leaseExpiresAt: {
            type: Date,
            default: null,
            index: true
        },

        // Safe aggregated execution summary from the most recently completed run.
        lastRunStats: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        }
    },
    {
        timestamps: true
    }
);

const SocialSyncLock =
    mongoose.models.SocialSyncLock ||
    mongoose.model("SocialSyncLock", socialSyncLockSchema);

const generateLockOwnerId = () => {
    const host = os.hostname() || "worker";
    const shortId = crypto.randomBytes(6).toString("hex");
    return `${host}-${process.pid}-${shortId}`;
};

const resolveNow = (now) => {
    if (now instanceof Date && !Number.isNaN(now.getTime())) {
        return now;
    }
    if (typeof now === "number" || typeof now === "string") {
        const parsed = new Date(now);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed;
        }
    }
    return new Date();
};

const resolveLeaseDurationMs = (leaseDurationMs) => {
    if (leaseDurationMs === undefined || leaseDurationMs === null) {
        return DEFAULT_LEASE_DURATION_MS;
    }
    const parsed = Number(leaseDurationMs);
    if (!Number.isFinite(parsed) || parsed <= 0) {
        throw new Error("leaseDurationMs must be a positive finite number.");
    }
    return Math.floor(parsed);
};

const validateNonEmptyString = (value, fieldName) => {
    if (typeof value !== "string" || value.trim().length === 0) {
        throw new Error(`${fieldName} must be a non-empty string.`);
    }
    return value.trim();
};

const isDuplicateKeyError = (err) => {
    if (!err || typeof err !== "object") return false;
    if (err.code === 11000 || err.code === 11001) return true;
    const msg = typeof err.message === "string" ? err.message : "";
    return /E11000|duplicate key/i.test(msg);
};

const sanitizeStats = (value, depth = 0) => {
    if (depth > 4) return undefined;
    if (value === null || value === undefined) return null;
    if (typeof value === "number") {
        return Number.isFinite(value) ? value : null;
    }
    if (typeof value === "boolean" || typeof value === "string") {
        return value;
    }
    if (value instanceof Date) {
        return Number.isNaN(value.getTime()) ? null : value.toISOString();
    }
    if (Array.isArray(value)) {
        return value.map((item) => sanitizeStats(item, depth + 1)).filter((item) => item !== undefined);
    }
    if (typeof value === "object") {
        const clean = {};
        for (const [key, val] of Object.entries(value)) {
            if (SENSITIVE_KEY_PATTERN.test(key)) {
                continue;
            }
            const sanitizedVal = sanitizeStats(val, depth + 1);
            if (sanitizedVal !== undefined) {
                clean[key] = sanitizedVal;
            }
        }
        return clean;
    }
    return undefined;
};

/**
 * Atomically acquires (or reclaims an expired) distributed lease in MongoDB.
 * Handles concurrent first-time upserts and active-lock duplicate key errors safely.
 *
 * @param {Object} [options={}]
 * @param {string} [options.jobName="social-metrics-auto-sync"]
 * @param {string} [options.ownerId] - Unique caller identifier; generated if omitted
 * @param {number} [options.leaseDurationMs=900000] - Lease TTL in ms (default 15 minutes)
 * @param {Date} [options.now] - Current timestamp (injectable for testing)
 * @returns {Promise<{ acquired: boolean, jobName: string, ownerId: string, leaseExpiresAt: Date | null, reason?: string, lock: Object | null }>}
 */
const acquireDistributedLock = async ({
    jobName = DEFAULT_JOB_NAME,
    ownerId,
    leaseDurationMs = DEFAULT_LEASE_DURATION_MS,
    now
} = {}) => {
    const cleanJobName = validateNonEmptyString(jobName, "jobName");
    const cleanOwnerId =
        ownerId === undefined
            ? generateLockOwnerId()
            : validateNonEmptyString(ownerId, "ownerId");
    const durationMs = resolveLeaseDurationMs(leaseDurationMs);
    const currentNow = resolveNow(now);
    const leaseExpiresAt = new Date(currentNow.getTime() + durationMs);

    try {
        const lockDoc = await SocialSyncLock.findOneAndUpdate(
            {
                jobName: cleanJobName,
                $or: [
                    { ownerId: null },
                    { leaseExpiresAt: null },
                    { leaseExpiresAt: { $lte: currentNow } }
                ]
            },
            {
                $set: {
                    ownerId: cleanOwnerId,
                    acquiredAt: currentNow,
                    heartbeatAt: currentNow,
                    leaseExpiresAt
                },
                $setOnInsert: {
                    jobName: cleanJobName,
                    lastRunStats: null
                }
            },
            {
                upsert: true,
                returnDocument: "after"
            }
        );

        if (!lockDoc || lockDoc.ownerId !== cleanOwnerId) {
            return {
                acquired: false,
                reason: "lock_held",
                jobName: cleanJobName,
                ownerId: cleanOwnerId,
                leaseExpiresAt: null,
                lock: null
            };
        }

        return {
            acquired: true,
            jobName: cleanJobName,
            ownerId: cleanOwnerId,
            leaseExpiresAt: lockDoc.leaseExpiresAt,
            lock: lockDoc
        };
    } catch (err) {
        if (isDuplicateKeyError(err)) {
            return {
                acquired: false,
                reason: "lock_held",
                jobName: cleanJobName,
                ownerId: cleanOwnerId,
                leaseExpiresAt: null,
                lock: null
            };
        }
        throw err;
    }
};

/**
 * Extends the active lease exclusively if the caller is still the current owner
 * and the lease has not yet expired.
 *
 * @param {Object} options
 * @param {string} [options.jobName="social-metrics-auto-sync"]
 * @param {string} options.ownerId
 * @param {number} [options.leaseDurationMs=900000]
 * @param {Date} [options.now]
 * @returns {Promise<{ renewed: boolean, jobName: string, ownerId: string, leaseExpiresAt: Date | null, lock: Object | null }>}
 */
const renewDistributedLock = async ({
    jobName = DEFAULT_JOB_NAME,
    ownerId,
    leaseDurationMs = DEFAULT_LEASE_DURATION_MS,
    now
} = {}) => {
    const cleanJobName = validateNonEmptyString(jobName, "jobName");
    const cleanOwnerId = validateNonEmptyString(ownerId, "ownerId");
    const durationMs = resolveLeaseDurationMs(leaseDurationMs);
    const currentNow = resolveNow(now);
    const nextLeaseExpiresAt = new Date(currentNow.getTime() + durationMs);

    const updated = await SocialSyncLock.findOneAndUpdate(
        {
            jobName: cleanJobName,
            ownerId: cleanOwnerId,
            leaseExpiresAt: { $gt: currentNow }
        },
        {
            $set: {
                heartbeatAt: currentNow,
                leaseExpiresAt: nextLeaseExpiresAt
            }
        },
        {
            returnDocument: "after"
        }
    );

    if (!updated || updated.ownerId !== cleanOwnerId) {
        return {
            renewed: false,
            jobName: cleanJobName,
            ownerId: cleanOwnerId,
            leaseExpiresAt: null,
            lock: null
        };
    }

    return {
        renewed: true,
        jobName: cleanJobName,
        ownerId: cleanOwnerId,
        leaseExpiresAt: updated.leaseExpiresAt,
        lock: updated
    };
};

/**
 * Releases the distributed lock without deleting the lock document, strictly
 * fenced by matching ownerId so an old owner can never release a newer owner's lock.
 *
 * @param {Object} options
 * @param {string} [options.jobName="social-metrics-auto-sync"]
 * @param {string} options.ownerId
 * @param {Object} [options.lastRunStats]
 * @param {Date} [options.now]
 * @returns {Promise<{ released: boolean, jobName: string, ownerId: string, lock: Object | null }>}
 */
const releaseDistributedLock = async ({
    jobName = DEFAULT_JOB_NAME,
    ownerId,
    lastRunStats,
    now
} = {}) => {
    const cleanJobName = validateNonEmptyString(jobName, "jobName");
    const cleanOwnerId = validateNonEmptyString(ownerId, "ownerId");
    const currentNow = resolveNow(now);

    const setFields = {
        ownerId: null,
        heartbeatAt: currentNow,
        leaseExpiresAt: null
    };

    if (lastRunStats !== undefined) {
        setFields.lastRunStats = sanitizeStats(lastRunStats);
    }

    const updated = await SocialSyncLock.findOneAndUpdate(
        {
            jobName: cleanJobName,
            ownerId: cleanOwnerId
        },
        {
            $set: setFields
        },
        {
            returnDocument: "after"
        }
    );

    if (!updated) {
        return {
            released: false,
            jobName: cleanJobName,
            ownerId: cleanOwnerId,
            lock: null
        };
    }

    return {
        released: true,
        jobName: cleanJobName,
        ownerId: cleanOwnerId,
        lock: updated
    };
};

export default SocialSyncLock;
export {
    SocialSyncLock,
    DEFAULT_JOB_NAME,
    DEFAULT_LEASE_DURATION_MS,
    acquireDistributedLock,
    renewDistributedLock,
    releaseDistributedLock,
    generateLockOwnerId
};
