import mongoose from "mongoose";
import BrandCreditBalance from "./brandCreditBalance.model.js";
import BrandCreditTransaction from "./brandCreditTransaction.model.js";
import createApiError from "../../utils/ApiError.js";

const getBrandCreditBalanceService = async (brandId, session = null) => {
    let query = BrandCreditBalance.findOne({ brand: brandId });
    if (session) query = query.session(session);
    const balanceDoc = await query;
    return (
        balanceDoc || {
            brand: brandId,
            currentBalance: 0,
            lifetimeIssued: 0,
            lifetimeConsumed: 0,
            lifetimeExpired: 0,
            buckets: []
        }
    );
};

const VALID_ALLOCATION_TYPES = ["trial", "monthly", "yearly", "complimentary", "manual_adjustment"];

const requireActiveSession = (session, operationName) => {
    if (!session || typeof session !== "object" || typeof session.inTransaction !== "function") {
        throw createApiError(500, `${operationName} requires a valid MongoDB ClientSession`);
    }
    if (!session.inTransaction()) {
        throw createApiError(500, `${operationName} requires an active MongoDB transaction`);
    }
};

const grantBrandSubscriptionCreditsService = async ({
    brandId,
    subscriptionId = null,
    paymentId = null,
    allocationType = "monthly",
    credits,
    expiresAt = null,
    idempotencyKey,
    requestPlanId = null,
    requestDurationDays = null,
    reason = "",
    session
}) => {
    requireActiveSession(session, "grantBrandSubscriptionCreditsService");
    if (!VALID_ALLOCATION_TYPES.includes(allocationType)) {
        throw createApiError(400, `Invalid allocationType: ${allocationType}`);
    }
    const grantAmount = Number(credits);
    if (!Number.isInteger(grantAmount) || grantAmount <= 0) {
        throw createApiError(400, "Brand credit grant amount must be a positive integer");
    }
    if (!idempotencyKey || !String(idempotencyKey).trim()) {
        throw createApiError(400, "idempotencyKey is required for Brand credit grant");
    }

    const existingTx = await BrandCreditTransaction.findOne({ idempotencyKey }).session(session);
    if (existingTx) {
        let existingAllocationType = existingTx.allocationType;
        if (!existingAllocationType) {
            if (existingTx.type === "trial_grant") existingAllocationType = "trial";
            else if (existingTx.type === "complimentary_grant") existingAllocationType = "complimentary";
            else if (existingTx.type === "subscription_grant") {
                const existingBalance = await BrandCreditBalance.findOne({ brand: existingTx.brand }).session(session);
                existingAllocationType = existingBalance?.buckets?.find((bucket) => bucket.idempotencyKey === idempotencyKey)?.allocationType;
            }
        }
        const normalizedId = (value) => value == null ? null : String(value);
        const expectedReferenceId = subscriptionId || brandId;
        const expectedReason = reason ||
            (allocationType === "trial"
                ? `Free trial credit grant (${grantAmount} credits)`
                : allocationType === "complimentary"
                    ? `Complimentary credit grant (${grantAmount} credits)`
                    : `Brand ${allocationType} subscription credit grant (${grantAmount} credits)`);
        const matches =
            normalizedId(existingTx.brand) === normalizedId(brandId) &&
            existingAllocationType === allocationType &&
            Number(existingTx.amount) === grantAmount &&
            normalizedId(existingTx.referenceId) === normalizedId(expectedReferenceId) &&
            normalizedId(existingTx.requestPlanId) === normalizedId(requestPlanId) &&
            (existingTx.requestDurationDays == null ? null : Number(existingTx.requestDurationDays)) ===
                (requestDurationDays == null ? null : Number(requestDurationDays)) &&
            existingTx.reason === expectedReason;
        if (!matches) {
            throw createApiError(409, "Brand credit idempotency key was already used with different grant parameters");
        }
        return { granted: false, idempotent: true, transaction: existingTx };
    }

    const now = new Date();
    await expireDueBrandCreditBucketsService({ brandId, now, session });
    const bucket = {
        subscriptionId,
        paymentId,
        allocationType,
        grantedCredits: grantAmount,
        usedCredits: 0,
        remainingCredits: grantAmount,
        grantedAt: now,
        expiresAt: expiresAt || null,
        status: "active",
        idempotencyKey
    };

    const updatedBalance = await BrandCreditBalance.findOneAndUpdate(
        { brand: brandId },
        {
            $inc: {
                currentBalance: grantAmount,
                lifetimeIssued: grantAmount
            },
            $push: { buckets: bucket },
            $setOnInsert: { brand: brandId }
        },
        { new: true, upsert: true, session }
    );

    const txType =
        allocationType === "trial"
            ? "trial_grant"
            : allocationType === "complimentary"
                ? "complimentary_grant"
                : allocationType === "manual_adjustment"
                    ? "manual_adjustment"
                    : "subscription_grant";
    const [tx] = await BrandCreditTransaction.create(
        [
            {
                brand: brandId,
                type: txType,
                allocationType,
                amount: grantAmount,
                balanceAfter: updatedBalance.currentBalance,
                referenceType: "subscription",
                referenceId: subscriptionId || brandId,
                reason:
                    reason ||
                    (allocationType === "trial"
                        ? `Free trial credit grant (${grantAmount} credits)`
                        : allocationType === "complimentary"
                            ? `Complimentary credit grant (${grantAmount} credits)`
                            : `Brand ${allocationType} subscription credit grant (${grantAmount} credits)`),
                idempotencyKey,
                requestPlanId,
                requestDurationDays
            }
        ],
        { session }
    );

    return {
        granted: true,
        balance: updatedBalance,
        transaction: tx
    };
};

const VALID_DEDUCTION_TYPES = ["campaign_deduction", "profile_unlock_deduction", "booking_proposal_deduction"];

const deductBrandCreditService = async ({
    brandId,
    referenceType,
    referenceId,
    type,
    reason = "",
    idempotencyKey,
    session
}) => {
    requireActiveSession(session, "deductBrandCreditService");
    if (!VALID_DEDUCTION_TYPES.includes(type)) {
        throw createApiError(400, `Invalid Brand credit deduction type: ${type}`);
    }
    if (type === "campaign_deduction" && referenceType !== "campaign") {
        throw createApiError(400, "campaign_deduction requires referenceType 'campaign'");
    }
    if (type === "profile_unlock_deduction" && referenceType !== "contact_unlock") {
        throw createApiError(400, "profile_unlock_deduction requires referenceType 'contact_unlock'");
    }
    if (type === "booking_proposal_deduction" && referenceType !== "booking") {
        throw createApiError(400, "booking_proposal_deduction requires referenceType 'booking'");
    }
    if (!idempotencyKey) {
        throw createApiError(400, "idempotencyKey is required for Brand credit deduction");
    }

    const existingTx = await BrandCreditTransaction.findOne({ idempotencyKey }).session(session);
    if (existingTx) {
        return { deducted: false, idempotent: true, transaction: existingTx };
    }

    const balanceDoc = await BrandCreditBalance.findOne({ brand: brandId }).session(session);

    if (!balanceDoc || balanceDoc.currentBalance < 1) {
        throw createApiError(403, "Insufficient Brand credits. Please upgrade or renew your membership.", {
            code: "INSUFFICIENT_BRAND_CREDITS"
        });
    }

    const now = new Date();
    const eligibleBuckets = (balanceDoc.buckets || [])
        .filter(
            (b) =>
                b.status === "active" &&
                b.remainingCredits > 0 &&
                (!b.expiresAt || new Date(b.expiresAt) > now)
        )
        .sort((a, b) => {
            if (!a.expiresAt && !b.expiresAt) return new Date(a.grantedAt) - new Date(b.grantedAt);
            if (!a.expiresAt) return 1;
            if (!b.expiresAt) return -1;
            return new Date(a.expiresAt) - new Date(b.expiresAt);
        });

    if (eligibleBuckets.length === 0) {
        throw createApiError(403, "No active non-expired Brand credits available.", {
            code: "INSUFFICIENT_BRAND_CREDITS"
        });
    }

    const targetBucket = eligibleBuckets[0];
    const nextRemaining = targetBucket.remainingCredits - 1;
    const nextStatus = nextRemaining <= 0 ? "exhausted" : "active";

    const updatedBalance = await BrandCreditBalance.findOneAndUpdate(
        {
            brand: brandId,
            currentBalance: { $gte: 1 },
            buckets: {
                $elemMatch: {
                    _id: targetBucket._id,
                    status: "active",
                    remainingCredits: targetBucket.remainingCredits,
                    $or: [
                        { expiresAt: null },
                        { expiresAt: { $exists: false } },
                        { expiresAt: { $gt: now } }
                    ]
                }
            }
        },
        {
            $inc: {
                currentBalance: -1,
                lifetimeConsumed: 1,
                "buckets.$.remainingCredits": -1,
                "buckets.$.usedCredits": 1
            },
            $set: {
                "buckets.$.status": nextStatus
            }
        },
        { new: true, session }
    );

    if (!updatedBalance) {
        throw createApiError(409, "Concurrent credit deduction conflict or insufficient credits. Please retry.");
    }

    const [tx] = await BrandCreditTransaction.create(
        [
            {
                brand: brandId,
                type,
                amount: -1,
                balanceAfter: updatedBalance.currentBalance,
                referenceType,
                referenceId,
                reason,
                idempotencyKey
            }
        ],
        { session }
    );

    return {
        deducted: true,
        balance: updatedBalance,
        transaction: tx
    };
};

const expireDueBrandCreditBucketsService = async ({ brandId, now = new Date(), session }) => {
    requireActiveSession(session, "expireDueBrandCreditBucketsService");
    const balanceDoc = await BrandCreditBalance.findOne({ brand: brandId }).session(session);
    if (!balanceDoc || !Array.isArray(balanceDoc.buckets) || balanceDoc.buckets.length === 0) {
        return { expiredCredits: 0, expiredBuckets: 0 };
    }

    const dueBuckets = balanceDoc.buckets.filter(
        (b) =>
            b.status === "active" &&
            b.remainingCredits > 0 &&
            b.expiresAt &&
            new Date(b.expiresAt) <= now
    );

    if (dueBuckets.length === 0) {
        return { expiredCredits: 0, expiredBuckets: 0 };
    }

    let totalExpired = 0;
    let expiredCount = 0;

    for (const bucket of dueBuckets) {
        const idempotencyKey = `brand_bucket_expire_${bucket._id}`;
        const existingTx = await BrandCreditTransaction.findOne({ idempotencyKey }).session(session);
        if (existingTx) continue;

        const expireAmount = bucket.remainingCredits;
        const updated = await BrandCreditBalance.findOneAndUpdate(
            {
                brand: brandId,
                currentBalance: { $gte: expireAmount },
                buckets: {
                    $elemMatch: {
                        _id: bucket._id,
                        status: "active",
                        remainingCredits: expireAmount,
                        expiresAt: { $lte: now }
                    }
                }
            },
            {
                $inc: {
                    currentBalance: -expireAmount,
                    lifetimeExpired: expireAmount
                },
                $set: {
                    "buckets.$.remainingCredits": 0,
                    "buckets.$.status": "expired"
                }
            },
            { new: true, session }
        );

        if (!updated) {
            throw createApiError(409, `Brand wallet ${brandId} is inconsistent with bucket ${bucket._id}; expiry was rolled back for reconciliation`);
        }

        await BrandCreditTransaction.create(
            [
                {
                    brand: brandId,
                    type: "subscription_expired",
                    amount: -expireAmount,
                    balanceAfter: updated.currentBalance,
                    referenceType: "subscription",
                    referenceId: bucket.subscriptionId || brandId,
                    reason: `Expired ${expireAmount} unused Brand credits from ${bucket.allocationType} bucket`,
                    idempotencyKey
                }
            ],
            { session }
        );

        totalExpired += expireAmount;
        expiredCount += 1;
    }

    return { expiredCredits: totalExpired, expiredBuckets: expiredCount };
};

const expireDueBrandCreditBalancesService = async (currentDate = new Date()) => {
    const now = currentDate instanceof Date ? currentDate : new Date(currentDate);
    if (Number.isNaN(now.getTime())) throw createApiError(400, "A valid expiry date is required");
    const dueBalances = await BrandCreditBalance.find({
        buckets: { $elemMatch: { status: "active", remainingCredits: { $gt: 0 }, expiresAt: { $ne: null, $lte: now } } }
    }).select("brand").lean();
    const result = { processedBrands: 0, expiredBuckets: 0, expiredCredits: 0, errors: [] };
    for (const { brand } of dueBalances) {
        const session = await mongoose.startSession();
        try {
            let expiry = { expiredBuckets: 0, expiredCredits: 0 };
            await session.withTransaction(async () => {
                expiry = await expireDueBrandCreditBucketsService({ brandId: brand, now, session });
            });
            result.processedBrands += 1;
            result.expiredBuckets += expiry.expiredBuckets;
            result.expiredCredits += expiry.expiredCredits;
        } catch (error) {
            result.errors.push({ brandId: String(brand), message: error?.message || "Brand credit expiry failed" });
        } finally {
            await session.endSession();
        }
    }
    return result;
};

const adjustBrandCreditsAdminService = async ({
    brandId,
    adminId,
    amount,
    reason,
    idempotencyKey,
    session
}) => {
    requireActiveSession(session, "adjustBrandCreditsAdminService");
    const delta = Number(amount);
    if (!Number.isInteger(delta) || delta === 0) {
        throw createApiError(400, "Adjustment amount must be a non-zero integer");
    }
    if (!reason || !String(reason).trim()) {
        throw createApiError(400, "Reason is required for manual credit adjustment");
    }
    if (!idempotencyKey || !String(idempotencyKey).trim()) {
        throw createApiError(400, "idempotencyKey is required for manual Brand credit adjustment");
    }

    const txKey = String(idempotencyKey).trim();
    const existingTx = await BrandCreditTransaction.findOne({ idempotencyKey: txKey }).session(session);
    if (existingTx) {
        return { adjusted: false, idempotent: true, transaction: existingTx };
    }

    if (delta > 0) {
        const bucket = {
            subscriptionId: null,
            paymentId: null,
            allocationType: "manual_adjustment",
            grantedCredits: delta,
            usedCredits: 0,
            remainingCredits: delta,
            grantedAt: new Date(),
            expiresAt: null,
            status: "active",
            idempotencyKey: txKey
        };

        const updatedBalance = await BrandCreditBalance.findOneAndUpdate(
            { brand: brandId },
            {
                $inc: {
                    currentBalance: delta,
                    lifetimeIssued: delta
                },
                $push: { buckets: bucket },
                $setOnInsert: { brand: brandId }
            },
            { new: true, upsert: true, session }
        );

        const [tx] = await BrandCreditTransaction.create(
            [
                {
                    brand: brandId,
                    type: "manual_adjustment",
                    amount: delta,
                    balanceAfter: updatedBalance.currentBalance,
                    referenceType: "admin_audit",
                    referenceId: adminId || brandId,
                    reason: String(reason).trim(),
                    idempotencyKey: txKey
                }
            ],
            { session }
        );

        return { balance: updatedBalance, transaction: tx };
    }

    // Negative adjustment: deduct FIFO from active buckets
    const deductTotal = Math.abs(delta);
    const balanceDoc = await BrandCreditBalance.findOne({ brand: brandId }).session(session);

    if (!balanceDoc || balanceDoc.currentBalance < deductTotal) {
        throw createApiError(400, `Cannot deduct ${deductTotal} credits; current balance is ${balanceDoc?.currentBalance || 0}`);
    }

    let remainingToDeduct = deductTotal;
    const now = new Date();
    const eligibleBuckets = (balanceDoc.buckets || [])
        .filter(
            (b) =>
                b.status === "active" &&
                b.remainingCredits > 0 &&
                (!b.expiresAt || new Date(b.expiresAt) > now)
        )
        .sort((a, b) => {
            if (!a.expiresAt && !b.expiresAt) return new Date(a.grantedAt) - new Date(b.grantedAt);
            if (!a.expiresAt) return 1;
            if (!b.expiresAt) return -1;
            return new Date(a.expiresAt) - new Date(b.expiresAt);
        });

    for (const bucket of eligibleBuckets) {
        if (remainingToDeduct <= 0) break;
        const take = Math.min(bucket.remainingCredits, remainingToDeduct);
        bucket.remainingCredits -= take;
        bucket.usedCredits += take;
        if (bucket.remainingCredits <= 0) {
            bucket.status = "exhausted";
        }
        remainingToDeduct -= take;
    }

    if (remainingToDeduct > 0) {
        throw createApiError(400, "Insufficient active non-expired bucket credits for deduction");
    }

    balanceDoc.currentBalance -= deductTotal;
    balanceDoc.lifetimeConsumed += deductTotal;
    await balanceDoc.save({ session });

    const [tx] = await BrandCreditTransaction.create(
        [
            {
                brand: brandId,
                type: "manual_adjustment",
                amount: delta,
                balanceAfter: balanceDoc.currentBalance,
                referenceType: "admin_audit",
                referenceId: adminId || brandId,
                reason: String(reason).trim(),
                idempotencyKey: txKey
            }
        ],
        { session }
    );

    return { balance: balanceDoc, transaction: tx };
};

const getBrandCreditTransactionsService = async (brandId, { page = 1, limit = 10 } = {}) => {
    const safePage = Math.max(1, parseInt(page, 10) || 1);
    const safeLimit = Math.min(50, Math.max(1, parseInt(limit, 10) || 10));
    const skip = (safePage - 1) * safeLimit;

    const [transactions, total] = await Promise.all([
        BrandCreditTransaction.find({ brand: brandId })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(safeLimit)
            .lean(),
        BrandCreditTransaction.countDocuments({ brand: brandId })
    ]);

    return {
        transactions,
        pagination: {
            page: safePage,
            limit: safeLimit,
            total,
            totalPages: Math.max(1, Math.ceil(total / safeLimit))
        }
    };
};

export {
    getBrandCreditBalanceService,
    grantBrandSubscriptionCreditsService,
    deductBrandCreditService,
    expireDueBrandCreditBucketsService,
    expireDueBrandCreditBalancesService,
    adjustBrandCreditsAdminService,
    getBrandCreditTransactionsService
};
