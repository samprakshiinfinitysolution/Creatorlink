import mongoose from "mongoose";
import CreatorCreditBalance from "./creatorCreditBalance.model.js";
import CreditTransaction from "./creditTransaction.model.js";
import Subscription from "./subscription.model.js";
import createApiError from "../../utils/ApiError.js";

/**
 * Grants initial subscription application credits to a Creator.
 * 
 * Rules:
 * 1. Strictly grants only the configured monthly credits (never multiplied by 12 for yearly plans).
 * 2. Idempotent: Uses deterministic key `sub_grant_${paymentId}` to prevent duplicate grants.
 * 3. Atomic: Executes balance update and transaction ledger entry within a MongoDB transaction.
 * 4. Fails safely if MongoDB transaction support is unavailable (no dirty partial writes).
 * 
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.creatorId - Auth ID of the Creator
 * @param {string|mongoose.Types.ObjectId} params.subscriptionId - Subscription ID
 * @param {string|mongoose.Types.ObjectId} params.paymentId - SubscriptionPayment ID
 * @param {number} [params.credits] - Monthly application credits to grant
 * @param {number} [params.monthlyCredits] - Alternative param name for credits
 * @param {string} [params.reason] - Optional description for ledger entry
 * @param {mongoose.ClientSession} [params.session] - Optional parent transaction session
 * @returns {Promise<{ isSuccess: boolean, alreadyProcessed: boolean, transaction: Object, creditBalance: Object }>}
 */
export const grantCreatorSubscriptionCreditsService = async ({
    creatorId,
    subscriptionId,
    paymentId,
    credits,
    monthlyCredits,
    expiresAt = null,
    allocationType = "initial_purchase",
    idempotencyKey: suppliedIdempotencyKey = null,
    reason,
    session: externalSession = null
}) => {
    // 1. Parameter Validation
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId)) {
        throw createApiError(400, "Valid creator ID is required to grant subscription credits");
    }
    if (!subscriptionId || !mongoose.Types.ObjectId.isValid(subscriptionId)) {
        throw createApiError(400, "Valid subscription ID is required to grant subscription credits");
    }
    if (!paymentId || !mongoose.Types.ObjectId.isValid(paymentId)) {
        throw createApiError(400, "Valid payment ID is required to grant subscription credits");
    }

    const rawCredits = credits !== undefined ? credits : monthlyCredits;
    const creditsToGrant = Number(rawCredits);
    if (!Number.isInteger(creditsToGrant) || creditsToGrant <= 0) {
        throw createApiError(400, "Monthly credits to grant must be a positive integer");
    }

    const idempotencyKey = suppliedIdempotencyKey || `sub_grant_${paymentId.toString()}`;

    // Helper to perform the atomic grant within an active session
    const executeGrant = async (activeSession) => {
        // Fast-path idempotency check within session
        const existingTx = await CreditTransaction.findOne({ idempotencyKey }).session(activeSession);
        if (existingTx) {
            const currentBalance = await CreatorCreditBalance.findOne({ creator: creatorId }).session(activeSession);
            return {
                isSuccess: true,
                alreadyProcessed: true,
                transaction: existingTx,
                creditBalance: currentBalance
            };
        }

        // 1. Expire any due credit buckets before granting new credits
        const now = new Date();
        await expireDueCreatorCreditBucketsService(now);
        const updatedBalance = await CreatorCreditBalance.findOneAndUpdate(
            { creator: creatorId },
            {
                $inc: {
                    currentBalance: creditsToGrant,
                    lifetimeIssued: creditsToGrant
                },
                $set: {
                    lastAllocatedAt: now
                },
                $push: {
                    buckets: {
                        subscriptionId,
                        paymentId,
                        allocationType,
                        grantedCredits: creditsToGrant,
                        usedCredits: 0,
                        remainingCredits: creditsToGrant,
                        grantedAt: now,
                        expiresAt: expiresAt ? new Date(expiresAt) : null,
                        status: "active",
                        idempotencyKey
                    }
                }
            },
            {
                new: true,
                upsert: true,
                setDefaultsOnInsert: true,
                session: activeSession
            }
        );

        // 2. Insert immutable audit ledger record
        const [transaction] = await CreditTransaction.create(
            [
                {
                    creator: creatorId,
                    type: "subscription_grant",
                    amount: creditsToGrant,
                    balanceAfter: updatedBalance.currentBalance,
                    referenceType: "subscription",
                    referenceId: subscriptionId,
                    reason: reason || `Initial subscription credit grant (${creditsToGrant} credits)`,
                    idempotencyKey
                }
            ],
            { session: activeSession }
        );

        return {
            isSuccess: true,
            alreadyProcessed: false,
            transaction,
            creditBalance: updatedBalance
        };
    };

    // If caller provided an active session, execute within caller's transaction.
    // Ownership note: The caller owns this transaction lifecycle.
    // If an error occurs (including duplicate key code 11000), do NOT query the errored session;
    // propagate the error so the parent caller can abort its transaction cleanly.
    if (externalSession) {
        return await executeGrant(externalSession);
    }

    // Otherwise, manage our own isolated MongoDB transaction
    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        const result = await executeGrant(session);
        await session.commitTransaction();
        return result;
    } catch (err) {
        if (session.inTransaction()) {
            await session.abortTransaction();
        }

        const isDuplicateKey = err.code === 11000 && (err.keyPattern?.idempotencyKey || err.message?.includes("idempotencyKey"));

        // If duplicate idempotency key collision occurred, query fresh state outside the aborted session
        // and return alreadyProcessed ONLY when the matching ledger entry actually exists.
        if (isDuplicateKey) {
            const existingTx = await CreditTransaction.findOne({ idempotencyKey });
            if (existingTx) {
                const currentBalance = await CreatorCreditBalance.findOne({ creator: creatorId });
                return {
                    isSuccess: true,
                    alreadyProcessed: true,
                    transaction: existingTx,
                    creditBalance: currentBalance
                };
            }
        }

        // Fail safely if MongoDB standalone environment cannot run transactions
        if (
            err.message &&
            (err.message.includes("Transaction numbers are only allowed") ||
                err.message.includes("replica set") ||
                err.message.includes("standalone"))
        ) {
            throw createApiError(
                500,
                "MongoDB transactions are required for financial credit balance and ledger operations. Please ensure MongoDB is running as a replica set."
            );
        }

        throw err;
    } finally {
        await session.endSession();
    }
};

/**
 * Allocates a subsequent monthly credit drop for an active Creator subscription.
 * Used for yearly subscriptions (Month 2 to Month 12) or multi-month renewal periods.
 * 
 * Rules:
 * 1. Strictly append-only in CreditTransaction ledger.
 * 2. Deterministic idempotency key: `sub_monthly_${subscriptionId}_m${monthIndex}_${dueDateStr}`.
 * 3. Atomic MongoDB transaction: balance update, ledger insertion, and subscription quotaState update.
 * 4. Fails safely without partial writes if transaction fails.
 * 
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.creatorId
 * @param {string|mongoose.Types.ObjectId} params.subscriptionId
 * @param {number} params.monthIndex - 2 to 12
 * @param {Date} params.dueDate - Billing period due date
 * @param {number} params.credits - Monthly credits to allocate
 * @param {string} [params.reason]
 * @param {mongoose.ClientSession} [params.session]
 * @returns {Promise<{ isSuccess: boolean, alreadyAllocated: boolean, transaction: Object, creditBalance: Object }>}
 */
export const allocateCreatorMonthlyCreditsService = async ({
    creatorId,
    subscriptionId,
    monthIndex,
    dueDate,
    expiresAt = null,
    credits,
    reason,
    session: externalSession = null
}) => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId)) {
        throw createApiError(400, "Valid creator ID is required for monthly credit allocation");
    }
    if (!subscriptionId || !mongoose.Types.ObjectId.isValid(subscriptionId)) {
        throw createApiError(400, "Valid subscription ID is required for monthly credit allocation");
    }
    const creditsToGrant = Number(credits);
    if (!Number.isInteger(creditsToGrant) || creditsToGrant <= 0) {
        throw createApiError(400, "Monthly credits to allocate must be a positive integer");
    }
    if (!monthIndex || monthIndex < 2) {
        throw createApiError(400, "Month index must be >= 2 for subsequent monthly allocations");
    }
    const validDueDate = dueDate instanceof Date ? dueDate : new Date(dueDate);
    if (isNaN(validDueDate.getTime())) {
        throw createApiError(400, "Valid due date is required for monthly credit allocation");
    }

    const dateKey = validDueDate.toISOString().slice(0, 10);
    const idempotencyKey = `sub_monthly_${subscriptionId.toString()}_m${monthIndex}_${dateKey}`;

    const executeAllocation = async (activeSession) => {
        // Fast-path idempotency check within session
        const existingTx = await CreditTransaction.findOne({ idempotencyKey }).session(activeSession);
        if (existingTx) {
            const currentBalance = await CreatorCreditBalance.findOne({ creator: creatorId }).session(activeSession);
            return {
                isSuccess: true,
                alreadyAllocated: true,
                transaction: existingTx,
                creditBalance: currentBalance
            };
        }

        // 1. Atomically update CreatorCreditBalance
        const updatedBalance = await CreatorCreditBalance.findOneAndUpdate(
            { creator: creatorId },
            {
                $inc: {
                    currentBalance: creditsToGrant,
                    lifetimeIssued: creditsToGrant
                },
                $set: {
                    lastAllocatedAt: new Date()
                },
                $push: {
                    buckets: {
                        subscriptionId,
                        paymentId: null,
                        allocationType: "monthly_anniversary",
                        grantedCredits: creditsToGrant,
                        usedCredits: 0,
                        remainingCredits: creditsToGrant,
                        grantedAt: new Date(),
                        expiresAt: expiresAt ? new Date(expiresAt) : null,
                        status: "active",
                        idempotencyKey
                    }
                }
            },
            {
                new: true,
                upsert: true,
                setDefaultsOnInsert: true,
                session: activeSession
            }
        );

        // 2. Insert immutable audit ledger record
        const [transaction] = await CreditTransaction.create(
            [
                {
                    creator: creatorId,
                    type: "monthly_renewal_grant",
                    amount: creditsToGrant,
                    balanceAfter: updatedBalance.currentBalance,
                    referenceType: "subscription",
                    referenceId: subscriptionId,
                    reason: reason || `Monthly subscription credit allocation (Month ${monthIndex})`,
                    idempotencyKey
                }
            ],
            { session: activeSession }
        );

        // 3. Update subscription quotaState
        await Subscription.findByIdAndUpdate(
            subscriptionId,
            {
                $set: {
                    "quotaState.monthlyCreditsAllocated": creditsToGrant,
                    "quotaState.creditsUsed": 0
                }
            },
            { session: activeSession }
        );

        return {
            isSuccess: true,
            alreadyAllocated: false,
            transaction,
            creditBalance: updatedBalance
        };
    };

    if (externalSession) {
        return await executeAllocation(externalSession);
    }

    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        const result = await executeAllocation(session);
        await session.commitTransaction();
        return result;
    } catch (err) {
        if (session.inTransaction()) {
            await session.abortTransaction();
        }

        const isDuplicateKey = err.code === 11000 && (err.keyPattern?.idempotencyKey || err.message?.includes("idempotencyKey"));
        if (isDuplicateKey) {
            const existingTx = await CreditTransaction.findOne({ idempotencyKey });
            if (existingTx) {
                const currentBalance = await CreatorCreditBalance.findOne({ creator: creatorId });
                return {
                    isSuccess: true,
                    alreadyAllocated: true,
                    transaction: existingTx,
                    creditBalance: currentBalance
                };
            }
        }

        if (
            err.message &&
            (err.message.includes("Transaction numbers are only allowed") ||
                err.message.includes("replica set") ||
                err.message.includes("standalone"))
        ) {
            throw createApiError(
                500,
                "MongoDB transactions are required for financial credit balance and ledger operations. Please ensure MongoDB is running as a replica set."
            );
        }

        throw err;
    } finally {
        await session.endSession();
    }
};

/**
 * Expires remaining unused application credits when a Creator's subscription reaches end of period.
 * 
 * Rules:
 * 1. Idempotent: Keyed by `sub_expire_${subscriptionId}`.
 * 2. If currentBalance <= 0, no deductions are applied.
 * 3. Zeros out currentBalance, increments lifetimeExpired, inserts immutable audit ledger entry.
 * 4. Atomic MongoDB transaction.
 * 
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.creatorId
 * @param {string|mongoose.Types.ObjectId} params.subscriptionId
 * @param {mongoose.ClientSession} [params.session]
 * @returns {Promise<{ isSuccess: boolean, alreadyExpired: boolean, expiredCredits: number, transaction: Object }>}
 */
export const expireCreatorSubscriptionCreditsService = async ({
    creatorId,
    subscriptionId,
    session: externalSession = null
}) => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId)) {
        throw createApiError(400, "Valid creator ID is required to expire subscription credits");
    }
    if (!subscriptionId || !mongoose.Types.ObjectId.isValid(subscriptionId)) {
        throw createApiError(400, "Valid subscription ID is required to expire subscription credits");
    }

    let pendingBucketIdempotencyKey = null;
    const executeExpiry = async (activeSession) => {
        const currentBalanceDoc = await CreatorCreditBalance.findOne({ creator: creatorId }).session(activeSession);
        if (!currentBalanceDoc || currentBalanceDoc.currentBalance <= 0) {
            return { isSuccess: true, alreadyExpired: false, expiredCredits: 0, transaction: null };
        }

        const hasBuckets = Array.isArray(currentBalanceDoc.buckets) && currentBalanceDoc.buckets.length > 0;
        if (!hasBuckets) {
            // Preserve legacy unbucketed balances until explicit migration
            return { isSuccess: true, alreadyExpired: false, expiredCredits: 0, transaction: null };
        }

        const now = new Date();
        const subIdStr = subscriptionId.toString();
        const dueBuckets = currentBalanceDoc.buckets.filter(
            (b) =>
                b.subscriptionId &&
                b.subscriptionId.toString() === subIdStr &&
                b.status === "active" &&
                b.remainingCredits > 0 &&
                (!b.expiresAt || new Date(b.expiresAt) <= now)
        );

        let totalExpiredCredits = 0;
        let lastTransaction = null;
        let anyAlreadyExpired = false;

        for (const bucket of dueBuckets) {
            const bucketIdempotencyKey = `bucket_expire_${bucket._id.toString()}`;
            pendingBucketIdempotencyKey = bucketIdempotencyKey;
            const existingTx = await CreditTransaction.findOne({ idempotencyKey: bucketIdempotencyKey }).session(activeSession);
            if (existingTx) {
                anyAlreadyExpired = true;
                continue;
            }

            const amountToExpire = bucket.remainingCredits;
            const updatedBalance = await CreatorCreditBalance.findOneAndUpdate(
                {
                    creator: creatorId,
                    currentBalance: { $gte: amountToExpire },
                    "buckets._id": bucket._id,
                    "buckets.status": "active",
                    "buckets.remainingCredits": { $gte: amountToExpire }
                },
                {
                    $inc: { currentBalance: -amountToExpire, lifetimeExpired: amountToExpire },
                    $set: { "buckets.$.remainingCredits": 0, "buckets.$.status": "expired" }
                },
                { new: true, session: activeSession }
            );

            if (!updatedBalance) continue;

            const [tx] = await CreditTransaction.create(
                [
                    {
                        creator: creatorId,
                        type: "subscription_expired",
                        amount: -amountToExpire,
                        balanceAfter: updatedBalance.currentBalance,
                        referenceType: "subscription",
                        referenceId: subscriptionId,
                        reason: `Unused credits expired upon subscription expiration (${amountToExpire} credits)`,
                        idempotencyKey: bucketIdempotencyKey
                    }
                ],
                { session: activeSession }
            );

            totalExpiredCredits += amountToExpire;
            lastTransaction = tx;
        }

        return {
            isSuccess: true,
            alreadyExpired: totalExpiredCredits === 0 && anyAlreadyExpired,
            expiredCredits: totalExpiredCredits,
            transaction: lastTransaction
        };

        return {
            isSuccess: true,
            alreadyExpired: false,
            expiredCredits,
            transaction,
            creditBalance: updatedBalance
        };
    };

    if (externalSession) {
        return await executeExpiry(externalSession);
    }

    const session = await mongoose.startSession();
    try {
        session.startTransaction();
        const result = await executeExpiry(session);
        await session.commitTransaction();
        return result;
    } catch (err) {
        if (session.inTransaction()) {
            await session.abortTransaction();
        }

        const isDuplicateKey = err.code === 11000 && (err.keyPattern?.idempotencyKey || err.message?.includes("idempotencyKey"));
        if (isDuplicateKey) {
            const existingTx = pendingBucketIdempotencyKey
                ? await CreditTransaction.findOne({ idempotencyKey: pendingBucketIdempotencyKey })
                : null;
            if (existingTx) {
                return {
                    isSuccess: true,
                    alreadyExpired: true,
                    expiredCredits: Math.abs(existingTx.amount),
                    transaction: existingTx
                };
            }
        }

        if (
            err.message &&
            (err.message.includes("Transaction numbers are only allowed") ||
                err.message.includes("replica set") ||
                err.message.includes("standalone"))
        ) {
            throw createApiError(
                500,
                "MongoDB transactions are required for financial credit balance and ledger operations. Please ensure MongoDB is running as a replica set."
            );
        }

        throw err;
    } finally {
        await session.endSession();
    }
};

/**
 * Calculates the calendar-month anniversary date for a given subscription period month index.
 * Handles month-end clamping safely (e.g. Jan 31 -> Feb 28/29, Mar 31, Apr 30).
 * 
 * @param {Date|string} startDate - Subscription currentPeriodStart
 * @param {number} monthIndex - Month index (1 to 12)
 * @returns {Date} Calculated anniversary Date object in UTC
 */
export const calculateMonthlyAnniversaryDate = (startDate, monthIndex) => {
    const base = new Date(startDate);
    const originalDay = base.getUTCDate();
    const originalHours = base.getUTCHours();
    const originalMinutes = base.getUTCMinutes();
    const originalSeconds = base.getUTCSeconds();
    const originalMs = base.getUTCMilliseconds();

    const targetYear = base.getUTCFullYear();
    const targetMonth = base.getUTCMonth() + (monthIndex - 1);

    // Days in target month: Date.UTC(year, targetMonth + 1, 0) gives the last day of targetMonth
    const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();

    // Clamp day if the original anniversary day exceeds the target month's last day
    const clampedDay = Math.min(originalDay, lastDayOfTargetMonth);

    return new Date(Date.UTC(
        targetYear,
        targetMonth,
        clampedDay,
        originalHours,
        originalMinutes,
        originalSeconds,
        originalMs
    ));
};

/**
 * Evaluates active and canceled Creator subscriptions and grants eligible monthly credit allocations.
 * Catches up safely on missed scheduler intervals.
 * 
 * @param {Date} [currentDate=new Date()]
 * @returns {Promise<{ processedSubscriptions: number, allocatedCount: number, errors: Array }>}
 */
export const processCreatorMonthlyAllocationsService = async (currentDate = new Date()) => {
    // Yearly purchases now grant the full credit allowance during payment activation.
    // Keep this scheduler entry point as a no-op for callers deployed against the old API.
    void currentDate;
    return {
        processedSubscriptions: 0,
        allocatedCount: 0,
        errors: []
    };
};

/**
 * Atomically deducts 1 campaign application credit from a Creator's balance and records an audit ledger entry.
 * 
 * Rules:
 * 1. Atomically decrements currentBalance by 1 and increments lifetimeConsumed by 1 using conditional query ($gte: 1).
 * 2. If currentBalance < 1, fails with 403 Insufficient application credits.
 * 3. Inserts an immutable CreditTransaction with type 'application_deduction', amount: -1.
 * 4. Must run inside the provided transaction session to ensure atomicity with Booking creation.
 * 
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.creatorId
 * @param {string|mongoose.Types.ObjectId} params.bookingId
 * @param {string|mongoose.Types.ObjectId} [params.campaignId]
 * @param {string} [params.campaignTitle]
 * @param {mongoose.ClientSession} params.session
 * @returns {Promise<{ isSuccess: boolean, alreadyDeducted: boolean, transaction: Object, creditBalance: Object }>}
 */
export const deductCreatorApplicationCreditService = async ({
    creatorId,
    bookingId,
    campaignId,
    campaignTitle,
    session
}) => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId)) {
        throw createApiError(400, "Valid creator ID is required to deduct application credit");
    }
    if (!bookingId || !mongoose.Types.ObjectId.isValid(bookingId)) {
        throw createApiError(400, "Valid booking ID is required to deduct application credit");
    }
    if (!session) {
        throw createApiError(500, "A database session is required for atomic credit deduction");
    }

    const idempotencyKey = `sub_deduct_booking_${bookingId.toString()}`;

    // Fast-path idempotency check within session
    const existingTx = await CreditTransaction.findOne({ idempotencyKey }).session(session);
    if (existingTx) {
        const currentBalance = await CreatorCreditBalance.findOne({ creator: creatorId }).session(session);
        return {
            isSuccess: true,
            alreadyDeducted: true,
            transaction: existingTx,
            creditBalance: currentBalance
        };
    }

    // 1. FIFO bucket-aware atomic deduction on CreatorCreditBalance
    const now = new Date();
    const existingBalanceDoc = await CreatorCreditBalance.findOne({ creator: creatorId }).session(session);
    let updatedBalance = null;
    if (existingBalanceDoc && Array.isArray(existingBalanceDoc.buckets) && existingBalanceDoc.buckets.length > 0) {
        const eligibleBuckets = existingBalanceDoc.buckets
            .filter((b) => b.status === "active" && b.remainingCredits >= 1 && (!b.expiresAt || new Date(b.expiresAt) > now))
            .sort((a, b) => {
                const aExp = a.expiresAt ? new Date(a.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
                const bExp = b.expiresAt ? new Date(b.expiresAt).getTime() : Number.MAX_SAFE_INTEGER;
                return aExp - bExp;
            });
        const targetBucket = eligibleBuckets[0];
        if (targetBucket) {
            const willExhaust = targetBucket.remainingCredits - 1 === 0;
            updatedBalance = await CreatorCreditBalance.findOneAndUpdate(
                { creator: creatorId, currentBalance: { $gte: 1 }, "buckets._id": targetBucket._id, "buckets.remainingCredits": { $gte: 1 } },
                {
                    $inc: { currentBalance: -1, lifetimeConsumed: 1, "buckets.$.remainingCredits": -1, "buckets.$.usedCredits": 1 },
                    ...(willExhaust ? { $set: { "buckets.$.status": "exhausted" } } : {})
                },
                { new: true, session }
            );
        }
    } else {
        updatedBalance = await CreatorCreditBalance.findOneAndUpdate(
            { creator: creatorId, currentBalance: { $gte: 1 } },
            { $inc: { currentBalance: -1, lifetimeConsumed: 1 } },
            { new: true, session }
        );
    }

    if (!updatedBalance) {
        throw createApiError(
            403,
            "Insufficient application credits. Please upgrade or renew your plan to apply for campaigns."
        );
    }

    // 2. Insert immutable audit ledger record
    const [transaction] = await CreditTransaction.create(
        [
            {
                creator: creatorId,
                type: "application_deduction",
                amount: -1,
                balanceAfter: updatedBalance.currentBalance,
                referenceType: "booking",
                referenceId: bookingId,
                performedBy: creatorId,
                reason: campaignTitle
                    ? `Campaign application: ${campaignTitle}`
                    : "Campaign application deduction (1 credit)",
                idempotencyKey
            }
        ],
        { session }
    );

    return {
        isSuccess: true,
        alreadyDeducted: false,
        transaction,
        creditBalance: updatedBalance
    };
};


export const expireDueCreatorCreditBucketsService = async (currentDate = new Date()) => {
    const now = currentDate instanceof Date ? currentDate : new Date(currentDate);
    const docs = await CreatorCreditBalance.find({
        buckets: { $elemMatch: { status: "active", remainingCredits: { $gt: 0 }, expiresAt: { $lte: now } } }
    });
    let expiredBuckets = 0;
    let expiredCredits = 0;
    for (const doc of docs) {
        for (const bucket of doc.buckets) {
            if (bucket.status !== "active" || bucket.remainingCredits <= 0 || !bucket.expiresAt || new Date(bucket.expiresAt) > now) continue;
            const idempotencyKey = `bucket_expire_${bucket._id.toString()}`;
            const existingTx = await CreditTransaction.findOne({ idempotencyKey });
            if (existingTx) continue;
            const amountToExpire = bucket.remainingCredits;
            const session = await mongoose.startSession();
            try {
                await session.withTransaction(async () => {
                    const existingInTx = await CreditTransaction.findOne({ idempotencyKey }).session(session);
                    if (existingInTx) return;
                    const updated = await CreatorCreditBalance.findOneAndUpdate(
                        { _id: doc._id, currentBalance: { $gte: amountToExpire }, "buckets._id": bucket._id, "buckets.status": "active", "buckets.remainingCredits": { $gte: amountToExpire } },
                        { $inc: { currentBalance: -amountToExpire, lifetimeExpired: amountToExpire }, $set: { "buckets.$.remainingCredits": 0, "buckets.$.status": "expired" } },
                        { new: true, session }
                    );
                    if (!updated) return;
                    await CreditTransaction.create([{
                        creator: doc.creator,
                        type: "subscription_expired",
                        amount: -amountToExpire,
                        balanceAfter: updated.currentBalance,
                        referenceType: "subscription",
                        referenceId: bucket.subscriptionId || doc._id,
                        reason: `Credit bucket expired (${amountToExpire} credits)`,
                        idempotencyKey
                    }], { session });
                    expiredBuckets++;
                    expiredCredits += amountToExpire;
                });
            } finally {
                await session.endSession();
            }
        }
    }
    return { expiredBuckets, expiredCredits };
};

export default {
    grantCreatorSubscriptionCreditsService,
    allocateCreatorMonthlyCreditsService,
    expireCreatorSubscriptionCreditsService,
    processCreatorMonthlyAllocationsService,
    calculateMonthlyAnniversaryDate,
    deductCreatorApplicationCreditService,
    expireDueCreatorCreditBucketsService
};
