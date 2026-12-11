import { processSubscriptionExpirations } from "./expiry.service.js";
import { expireDueCreatorCreditBucketsService } from "./creatorCredit.service.js";

/**
 * Executes all periodic subscription background jobs:
 * 1. Expiration evaluation for Brand and Creator subscriptions (pauses Brand campaigns, zeroes expired Creator credits).
 * 2. Credit bucket expiry for Creator subscriptions. Paid credits are granted at purchase.
 * 
 * Production Scheduling:
 * - Safe for single or multi-instance execution (idempotency keys and atomic transactions prevent duplicate actions).
 * - Recommended cron interval: Run once every 24 hours at 00:05 UTC (`5 0 * * *`).
 * - Can be invoked via CLI (`node backend/src/scripts/runSubscriptionScheduler.js`), serverless cron trigger, or dedicated worker process.
 * 
 * @param {Object} [options={}]
 * @param {Date} [options.currentDate=new Date()] - Explicit date for deterministic testing / catch-up runs
 * @returns {Promise<{ timestamp: Date, expiry: Object, allocation: Object }>}
 */
export const runSubscriptionSchedulerJobs = async (options = {}) => {
    const now = options.currentDate instanceof Date ? options.currentDate : (options.currentDate ? new Date(options.currentDate) : new Date());
    console.log(`[Subscription Scheduler] Starting job execution at ${now.toISOString()}...`);

    // 1. Process Expirations (Brand & Creator)
    const expiryResult = await processSubscriptionExpirations(now);
    console.log(
        `[Subscription Scheduler] Expiry sweep completed: ${expiryResult.expiredCount} expired (${expiryResult.brandExpiredCount} brand, ${expiryResult.creatorExpiredCount} creator).`
    );

    // 2. Expire due Creator credit buckets. Yearly credits are granted in full at purchase.
    const bucketExpiryResult = await expireDueCreatorCreditBucketsService(now);
    console.log(
        `[Subscription Scheduler] Credit bucket expiry completed: ${bucketExpiryResult.expiredBuckets} buckets (${bucketExpiryResult.expiredCredits} credits).`
    );
    const allocationResult = { processedSubscriptions: 0, allocatedCount: 0, errors: [] };

    return {
        timestamp: now,
        expiry: expiryResult,
        allocation: allocationResult
    };
};

export default {
    runSubscriptionSchedulerJobs
};
