import mongoose from "mongoose";
import SubscriptionPlan from "./plan.model.js";
import Subscription from "./subscription.model.js";
import SubscriptionPayment from "./subscriptionPayment.model.js";
import ContactUnlock from "./contactUnlock.model.js";
import Auth from "../auth/auth.model.js";
import BrandProfile from "../brand/profile/profile.model.js";
import CreatorProfile from "../creator/profile/profile.model.js";
import CreatorCreditBalance from "./creatorCreditBalance.model.js";
import CreatorTrialConfig, { getOrCreateCreatorTrialConfig } from "./creatorTrialConfig.model.js";
import BrandTrialConfig, { getOrCreateBrandTrialConfig } from "./brandTrialConfig.model.js";
import CreditTransaction from "./creditTransaction.model.js";
import { grantCreatorSubscriptionCreditsService } from "./creatorCredit.service.js";
import BrandCreditBalance from "./brandCreditBalance.model.js";
import BrandCreditTransaction from "./brandCreditTransaction.model.js";
import {
    grantBrandSubscriptionCreditsService,
    adjustBrandCreditsAdminService
} from "./brandCredit.service.js";
import Campaign from "../brand/campaigns/campaign.model.js";
import AuditLog from "../admin/audit/audit.model.js";
import { createNotificationService } from "../notifications/notification.service.js";
import createApiError from "../../utils/ApiError.js";
import { getPagination, getPaginationData } from "../../utils/pagination.js";

/**
 * Aggregates complete subscription analytics for the Admin Subscription Dashboard.
 * 
 * Rules:
 * - Revenue strictly excludes free trials and complimentary subscriptions.
 * - Revenue is grouped by currency (currencies are never combined).
 */
export const getAdminSubscriptionAnalyticsService = async (subscriberRole = "brand") => {
    if (!["brand", "creator"].includes(subscriberRole)) {
        throw createApiError(400, "Invalid subscriberRole filter. Allowed values: brand, creator");
    }
    const now = new Date();
    const roleMatch = subscriberRole === "creator"
        ? { subscriberRole: "creator" }
        : { $or: [{ subscriberRole: "brand" }, { subscriberRole: { $exists: false }, brand: { $exists: true } }] };
    const scoped = (filter = {}) => ({ $and: [roleMatch, filter] });

    // 1. Subscriber Counts by Status
    const [
        totalSubscribers,
        activeTrials,
        activePaid,
        expiredCount,
        pastDueCount,
        complimentaryCount
    ] = await Promise.all([
        Subscription.countDocuments(roleMatch),
        Subscription.countDocuments(scoped({
            status: "trialing",
            trialEndDate: { $gt: now }
        })),
        Subscription.countDocuments(scoped({
            status: "active",
            isComplimentary: false,
            currentPeriodEnd: { $gt: now }
        })),
        Subscription.countDocuments(scoped({
            $or: [
                { status: "expired" },
                { billingCycle: "trial", trialEndDate: { $lte: now } },
                { billingCycle: { $ne: "trial" }, status: { $ne: "trialing" }, currentPeriodEnd: { $lte: now } }
            ]
        })),
        Subscription.countDocuments(scoped({ status: "past_due" })),
        Subscription.countDocuments(scoped({ isComplimentary: true, status: "active" }))
    ]);

    // 2. Revenue Aggregation (Grouped by Currency from captured payments)
    const revenueByCurrency = await SubscriptionPayment.aggregate([
        {
            $match: {
                $and: [roleMatch, { status: "captured" }]
            }
        },
        {
            $group: {
                _id: "$currency",
                totalRevenue: { $sum: "$amount" },
                transactionCount: { $sum: 1 }
            }
        }
    ]);

    // 3. Plan & Billing Cycle Distribution
    const planDistribution = await Subscription.aggregate([
        { $match: roleMatch },
        {
            $group: {
                _id: {
                    billingCycle: "$billingCycle",
                    planSlug: "$planSnapshot.slug",
                    status: "$status"
                },
                count: { $sum: 1 }
            }
        }
    ]);

    return {
        telemetry: {
            totalSubscribers,
            activeTrials,
            activePaid,
            expiredCount,
            pastDueCount,
            complimentaryCount
        },
        revenue: revenueByCurrency.map((r) => ({
            currency: r._id,
            totalRevenue: r.totalRevenue,
            transactionCount: r.transactionCount
        })),
        distribution: planDistribution.map((d) => ({
            billingCycle: d._id.billingCycle,
            planSlug: d._id.planSlug || "custom",
            status: d._id.status,
            count: d.count
        }))
    };
};

/**
 * Creates a new SubscriptionPlan.
 */
export const createSubscriptionPlanAdminService = async (adminId, planData) => {
    const {
        name,
        slug,
        description,
        priceMonthly,
        priceYearly,
        currency = "INR",
        targetRole = "brand",
        monthlyCredits = 0,
        monthlyApplicationCredits = 0,
        features = [],
        trialAllowed = true
    } = planData;

    if (!["brand", "creator"].includes(targetRole)) {
        throw createApiError(400, "Invalid targetRole. Allowed values: brand, creator");
    }
    if (!name || !slug || priceMonthly === undefined || priceYearly === undefined) {
        throw createApiError(400, "Missing required plan fields (name, slug, priceMonthly, priceYearly)");
    }
    const resolvedBrandCredits = Number(monthlyCredits || 0);
    if (targetRole === "brand" && (!Number.isInteger(resolvedBrandCredits) || resolvedBrandCredits < 1)) {
        throw createApiError(400, "Brand plans require a positive integer monthlyCredits (>= 1)");
    }
    const creatorCredits = Number(monthlyApplicationCredits);
    if (targetRole === "creator" && (!Number.isSafeInteger(creatorCredits) || creatorCredits <= 0)) {
        throw createApiError(400, "Creator plans require monthlyApplicationCredits to be a positive integer");
    }

    const existing = await SubscriptionPlan.findOne({ slug: slug.trim().toLowerCase() });
    if (existing) {
        throw createApiError(409, `A plan with slug "${slug}" already exists`);
    }

    const plan = await SubscriptionPlan.create({
        name: name.trim(),
        slug: slug.trim().toLowerCase(),
        version: 1,
        description: description ? description.trim() : "",
        priceMonthly: Number(priceMonthly),
        priceYearly: Number(priceYearly),
        currency: currency.trim().toUpperCase(),
        targetRole,
        monthlyCredits: targetRole === "brand" ? resolvedBrandCredits : 0,
        monthlyApplicationCredits: targetRole === "creator" ? creatorCredits : 0,
        features: Array.isArray(features) ? features : [],
        trialAllowed: Boolean(trialAllowed),
        isActive: true
    });

    await AuditLog.create({
        admin: adminId,
        action: "SUBSCRIPTION_PLAN_CREATE",
        targetType: "subscription",
        targetId: plan._id,
        reason: "Initial plan creation by admin",
        newState: plan.toObject()
    });

    return plan;
};

/**
 * Updates an existing SubscriptionPlan and increments version.
 * Existing active subscriptions preserve their original planSnapshot.
 */
export const updateSubscriptionPlanAdminService = async (adminId, planId, updateData, reason = "Plan details updated by admin") => {
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
        throw createApiError(404, "Subscription plan not found");
    }

    const previousState = plan.toObject();

    // Check if price or credit allocation changed; if so, bump version
    const priceChanged =
        (updateData.priceMonthly !== undefined && updateData.priceMonthly !== plan.priceMonthly) ||
        (updateData.priceYearly !== undefined && updateData.priceYearly !== plan.priceYearly);
    const creditAllocationChanged =
        (updateData.monthlyCredits !== undefined && updateData.monthlyCredits !== plan.monthlyCredits) ||
        (updateData.monthlyApplicationCredits !== undefined && updateData.monthlyApplicationCredits !== plan.monthlyApplicationCredits);

    let cleanCurrency;
    let currencyChanged = false;
    if (updateData.currency !== undefined) {
        cleanCurrency = typeof updateData.currency === "string" ? updateData.currency.trim().toUpperCase() : "";
        if (!/^[A-Z]{3}$/.test(cleanCurrency)) {
            throw createApiError(400, "Currency must be a valid 3-letter ISO code (e.g., INR, USD)");
        }
        currencyChanged = cleanCurrency !== (plan.currency || "INR");
    }

    if (priceChanged || creditAllocationChanged || currencyChanged) {
        plan.version = (plan.version || 1) + 1;
    }

    if (updateData.name) plan.name = updateData.name.trim();
    if (updateData.description !== undefined) plan.description = updateData.description.trim();
    if (updateData.priceMonthly !== undefined) plan.priceMonthly = Number(updateData.priceMonthly);
    if (updateData.priceYearly !== undefined) plan.priceYearly = Number(updateData.priceYearly);
    if (cleanCurrency !== undefined) plan.currency = cleanCurrency;
    if (updateData.monthlyCredits !== undefined) {
        const nextCredits = Number(updateData.monthlyCredits);
        if ((plan.targetRole || "brand") === "brand" && (!Number.isInteger(nextCredits) || nextCredits < 1)) {
            throw createApiError(400, "Brand monthlyCredits must be a positive integer");
        }
        plan.monthlyCredits = nextCredits;
    }
    if (updateData.monthlyApplicationCredits !== undefined) {
        const creatorCredits = Number(updateData.monthlyApplicationCredits);
        if ((plan.targetRole || "brand") === "creator" && (!Number.isSafeInteger(creatorCredits) || creatorCredits <= 0)) {
            throw createApiError(400, "Creator monthlyApplicationCredits must be a positive integer");
        }
        plan.monthlyApplicationCredits = creatorCredits;
    }
    if (updateData.features !== undefined) plan.features = updateData.features;
    if (updateData.trialAllowed !== undefined) plan.trialAllowed = Boolean(updateData.trialAllowed);
    if (updateData.isActive !== undefined) plan.isActive = Boolean(updateData.isActive);

    await plan.save();

    await AuditLog.create({
        admin: adminId,
        action: "SUBSCRIPTION_PLAN_UPDATE",
        targetType: "subscription",
        targetId: plan._id,
        reason: reason.trim(),
        previousState,
        newState: plan.toObject()
    });

    return plan;
};

/**
 * Toggles a plan's active status (deactivates without deleting).
 */
export const togglePlanStatusAdminService = async (adminId, planId, isActive, reason = "Plan active status toggled") => {
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan) {
        throw createApiError(404, "Subscription plan not found");
    }

    const previousState = { isActive: plan.isActive };
    plan.isActive = Boolean(isActive);
    await plan.save();

    await AuditLog.create({
        admin: adminId,
        action: plan.isActive ? "SUBSCRIPTION_PLAN_ACTIVATE" : "SUBSCRIPTION_PLAN_DEACTIVATE",
        targetType: "subscription",
        targetId: plan._id,
        reason: reason.trim(),
        previousState,
        newState: { isActive: plan.isActive }
    });

    return plan;
};

/**
 * Returns all plans for Admin view (active and inactive).
 */
export const getAllPlansAdminService = async (targetRole = null) => {
    const query = {};
    if (targetRole) {
        if (!["brand", "creator"].includes(targetRole)) {
            throw createApiError(400, "Invalid targetRole filter. Allowed values: brand, creator");
        }
        query.targetRole = targetRole;
    }
    const plans = await SubscriptionPlan.find(query).sort({ createdAt: -1 });

    // Aggregate subscriber counts for each plan
    const subscriberRoleMatch = targetRole === "creator"
        ? { subscriberRole: "creator" }
        : targetRole === "brand"
            ? { $or: [{ subscriberRole: "brand" }, { subscriberRole: { $exists: false }, brand: { $exists: true } }] }
            : {};
    const now = new Date();
    const planCounts = await Subscription.aggregate([
        ...(targetRole ? [{ $match: subscriberRoleMatch }] : []),
        {
            $group: {
                _id: "$plan",
                activeCount: {
                    $sum: {
                        $cond: [{
                            $or: [
                                { $and: [{ $eq: ["$status", "active"] }, { $gt: ["$currentPeriodEnd", now] }] },
                                { $and: [{ $eq: ["$status", "trialing"] }, { $gt: ["$trialEndDate", now] }] },
                                { $and: [{ $eq: ["$status", "canceled"] }, { $gt: ["$currentPeriodEnd", now] }] },
                                { $and: [{ $eq: ["$status", "past_due"] }, { $gte: ["$gracePeriodEnd", now] }] }
                            ]
                        }, 1, 0]
                    }
                },
                totalCount: { $sum: 1 }
            }
        }
    ]);

    const countMap = new Map();
    planCounts.forEach((c) => {
        if (c._id) countMap.set(c._id.toString(), c);
    });

    return plans.map((p) => {
        const counts = countMap.get(p._id.toString()) || { activeCount: 0, totalCount: 0 };
        return {
            ...p.toObject(),
            activeSubscribersCount: counts.activeCount,
            totalSubscribersCount: counts.totalCount
        };
    });
};

/**
 * Returns paginated, searchable list of all Brand subscribers.
 */
export const getAllSubscribersAdminService = async (queryParams = {}) => {
    const {
        page = 1,
        limit = 10,
        status = "all",
        billingCycle = "all",
        search = "",
        subscriberRole = "brand",
        sortBy = "newest"
    } = queryParams;

    const { page: currentPage, limit: itemsPerPage, skip } = getPagination(page, limit);

    if (!["brand", "creator"].includes(subscriberRole)) {
        throw createApiError(400, "Invalid subscriberRole filter. Allowed values: brand, creator");
    }
    const matchQuery = subscriberRole === "creator"
        ? { subscriberRole: "creator" }
        : { $or: [{ subscriberRole: "brand" }, { subscriberRole: { $exists: false }, brand: { $exists: true } }] };

    if (status && status !== "all") {
        matchQuery.status = status;
    }
    if (billingCycle && billingCycle !== "all") {
        matchQuery.billingCycle = billingCycle;
    }

    // Text search on Brand name or email via lookup
    const pipeline = [
        { $match: matchQuery },
        {
            $addFields: {
                adminSubscriberId: subscriberRole === "creator" ? "$subscriber" : { $ifNull: ["$brand", "$subscriber"] }
            }
        },
        {
            $lookup: {
                from: Auth.collection.name,
                localField: "adminSubscriberId",
                foreignField: "_id",
                as: "brandUser"
            }
        },
        { $unwind: { path: "$brandUser", preserveNullAndEmptyArrays: true } },
        {
            $lookup: {
                from: subscriberRole === "creator" ? CreatorProfile.collection.name : BrandProfile.collection.name,
                localField: "adminSubscriberId",
                foreignField: "user",
                as: "brandProfile"
            }
        },
        {
            $addFields: {
                brandProfile: { $arrayElemAt: ["$brandProfile", 0] }
            }
        }
    ];

    if (subscriberRole === "creator") {
        pipeline.push(
            {
                $lookup: {
                    from: CreatorCreditBalance.collection.name,
                    localField: "subscriber",
                    foreignField: "creator",
                    as: "creatorBalance"
                }
            },
            { $addFields: { creatorBalance: { $arrayElemAt: ["$creatorBalance", 0] } } }
        );
    } else {
        pipeline.push(
            {
                $lookup: {
                    from: BrandCreditBalance.collection.name,
                    localField: "adminSubscriberId",
                    foreignField: "brand",
                    as: "brandBalance"
                }
            },
            { $addFields: { brandBalance: { $arrayElemAt: ["$brandBalance", 0] } } }
        );
    }

    if (search && search.trim()) {
        const safeSearch = search.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const searchFields = subscriberRole === "creator"
            ? ["brandUser.name", "brandUser.email", "brandProfile.title", "brandProfile.category"]
            : ["brandUser.name", "brandUser.email", "brandProfile.companyName"];
        pipeline.push({
            $match: {
                $or: searchFields.map((field) => ({ [field]: { $regex: safeSearch, $options: "i" } }))
            }
        });
    }

    // Sort
    const sortStage = {};
    if (sortBy === "oldest") {
        sortStage.createdAt = 1;
    } else {
        sortStage.createdAt = -1;
    }
    pipeline.push({ $sort: sortStage });

    // Faceted pagination
    pipeline.push({
        $facet: {
            data: [{ $skip: skip }, { $limit: itemsPerPage }],
            totalCount: [{ $count: "count" }]
        }
    });

    const [aggregateResult] = await Subscription.aggregate(pipeline);
    const subscribers = aggregateResult?.data || [];
    const totalItems = aggregateResult?.totalCount?.[0]?.count || 0;

    return {
        subscribers: subscribers.map((sub) => {
            const creator = subscriberRole === "creator";
            const account = sub.brandUser || {};
            const accountId = account._id || sub.adminSubscriberId || (creator ? sub.subscriber : (sub.brand || sub.subscriber));
            const brand = {
                _id: accountId,
                name: account.name || "Unlinked subscriber",
                email: account.email || "",
                avatar: account.avatar || sub.brandProfile?.logo || "",
                logo: sub.brandProfile?.logo || account.avatar || "",
                companyName: sub.brandProfile?.companyName || "",
                website: sub.brandProfile?.website || ""
            };
            const subscriber = {
                id: accountId,
                role: subscriberRole,
                name: account.name || `Unlinked ${creator ? "Creator" : "Brand"}`,
                email: account.email || "",
                avatar: creator
                    ? (sub.brandProfile?.profileImage || account.avatar || "")
                    : (sub.brandProfile?.logo || account.avatar || ""),
                identityMissing: !account._id,
                profile: creator
                    ? {
                        title: sub.brandProfile?.title || "",
                        category: sub.brandProfile?.category || "",
                        location: sub.brandProfile?.location || "",
                        bio: sub.brandProfile?.bio || ""
                    }
                    : {
                        companyName: sub.brandProfile?.companyName || "",
                        website: sub.brandProfile?.website || ""
                    }
            };
            return {
                _id: sub._id,
                subscriberRole,
                subscriber,
                status: sub.status,
                billingCycle: sub.billingCycle,
                isComplimentary: sub.isComplimentary,
                trialStartDate: sub.trialStartDate,
                trialEndDate: sub.trialEndDate,
                currentPeriodStart: sub.currentPeriodStart,
                currentPeriodEnd: sub.currentPeriodEnd,
                quotaState: sub.quotaState,
                planSnapshot: sub.planSnapshot,
                trialEligibility: sub.trialEligibility,
                ...(creator
                    ? { creditBalance: { currentBalance: sub.creatorBalance?.currentBalance || 0 } }
                    : {
                        creditBalance: {
                            currentBalance: sub.brandBalance?.currentBalance || 0,
                            lifetimeIssued: sub.brandBalance?.lifetimeIssued || 0,
                            lifetimeConsumed: sub.brandBalance?.lifetimeConsumed || 0,
                            lifetimeExpired: sub.brandBalance?.lifetimeExpired || 0
                        }
                    }),
                createdAt: sub.createdAt,
                brand
            };
        }),
        pagination: getPaginationData(currentPage, itemsPerPage, totalItems)
    };
};

/**
 * Returns full subscriber dossier for a specific subscription.
 */
export const getSubscriberDetailAdminService = async (subscriptionId) => {
    const subscription = await Subscription.findById(subscriptionId).populate("plan");
    if (!subscription) {
        throw createApiError(404, "Subscription not found");
    }

    if (subscription.subscriberRole === "creator") {
        const creatorId = subscription.subscriber;
        if (!creatorId) {
            throw createApiError(404, "Creator subscriber not found");
        }
        const creatorUser = await Auth.findById(creatorId).select("name email role avatar isVerified createdAt");
        if (!creatorUser || creatorUser.role !== "creator") {
            throw createApiError(404, "Creator subscriber not found");
        }
        const creatorProfile = await CreatorProfile.findOne({ user: creatorId });
        const payments = await SubscriptionPayment.find({ subscriber: creatorId, subscriberRole: "creator" }).populate("plan").sort({ createdAt: -1 }).limit(10);
        const creditBalance = await CreatorCreditBalance.findOne({ creator: creatorId });
        const creditTransactions = await CreditTransaction.find({ creator: creatorId }).sort({ createdAt: -1 }).limit(20);
        const auditLogs = await AuditLog.find({
            targetType: "subscription",
            $or: [
                { targetId: subscription._id },
                { action: "CREATOR_CREDITS_ADJUST", "metadata.creatorId": creatorId.toString() }
            ]
        }).populate("admin", "name email").sort({ createdAt: -1 });
        return { subscription, creator: { user: creatorUser, profile: creatorProfile }, payments, creditBalance, creditTransactions, auditLogs };
    }
    const brandUser = await Auth.findById(subscription.brand).select("name email role avatar isVerified createdAt");
    const brandProfile = await BrandProfile.findOne({ user: subscription.brand });

    // Recent payments
    const payments = await SubscriptionPayment.find({ brand: subscription.brand })
        .populate("plan")
        .sort({ createdAt: -1 })
        .limit(10);

    // Recent contact unlocks
    const unlocks = await ContactUnlock.find({ brand: subscription.brand })
        .populate("creator", "name email")
        .sort({ unlockedAt: -1 })
        .limit(15);

    // Audit logs relating to this subscription
    const auditLogs = await AuditLog.find({
        targetType: "subscription",
        targetId: subscription._id
    })
        .populate("admin", "name email")
        .sort({ createdAt: -1 });

    // Brand credit balance & recent transactions
    const [creditBalance, creditTransactions] = await Promise.all([
        BrandCreditBalance.findOne({ brand: subscription.brand }).lean(),
        BrandCreditTransaction.find({ brand: subscription.brand }).sort({ createdAt: -1 }).limit(20).lean()
    ]);

    return {
        subscription,
        trialRemainingDays: subscription.trialEndDate && new Date(subscription.trialEndDate) > new Date()
            ? Math.ceil((new Date(subscription.trialEndDate).getTime() - Date.now()) / (24 * 60 * 60 * 1000))
            : 0,
        creditBalance,
        creditTransactions,
        brand: {
            user: brandUser,
            profile: brandProfile
        },
        payments,
        unlocks,
        auditLogs
    };
};

/**
 * Grants a complimentary subscription to a Brand.
 * Strictly requires admin ID and audit reason.
 */
const resolveSubscriberTarget = async ({ brandId, creatorId, subscriberId, subscriberRole }) => {
    const role = subscriberRole == null ? null : String(subscriberRole).toLowerCase();
    if (role && !["brand", "creator"].includes(role)) {
        throw createApiError(400, "subscriberRole must be either 'brand' or 'creator'");
    }
    if (brandId && creatorId) {
        throw createApiError(400, "Conflicting brandId and creatorId were provided");
    }

    const explicitIdentity = role === "creator" ? creatorId : role === "brand" ? brandId : (creatorId || brandId);
    const explicitIdentityRole = creatorId ? "creator" : brandId ? "brand" : null;
    if (role && explicitIdentityRole && role !== explicitIdentityRole) {
        throw createApiError(400, "subscriberRole does not match the supplied subscriber identity");
    }
    if (!role && !explicitIdentityRole) {
        throw createApiError(400, "Provide subscriberRole with subscriberId, or provide exactly one of creatorId or brandId");
    }

    const targetRole = role || explicitIdentityRole;
    const targetId = explicitIdentity || subscriberId;
    if (!targetId || !mongoose.Types.ObjectId.isValid(targetId)) {
        throw createApiError(400, `A valid ${targetRole} subscriber ID is required`);
    }
    if (subscriberId && explicitIdentity && subscriberId.toString() !== explicitIdentity.toString()) {
        throw createApiError(400, "subscriberId conflicts with the role-specific subscriber ID");
    }

    const targetUser = await Auth.findById(targetId);
    if (!targetUser || targetUser.role !== targetRole) {
        throw createApiError(404, `${targetRole === "creator" ? "Creator" : "Brand"} user not found`);
    }

    const subQuery = targetRole === "creator"
        ? { subscriber: targetId, subscriberRole: "creator" }
        : { brand: targetId, $or: [{ subscriberRole: "brand" }, { subscriberRole: { $exists: false } }] };
    return { role: targetRole, targetId, subQuery };
};

export const grantComplimentarySubscriptionService = async (adminId, { brandId, creatorId, subscriberId, subscriberRole, planId, durationDays = 30, reason, idempotencyKey }) => {
    if (!reason || !reason.trim()) {
        throw createApiError(400, "A valid reason is required for administrative complimentary grants");
    }

    const { role: targetRole, targetId, subQuery } = await resolveSubscriberTarget({ brandId, creatorId, subscriberId, subscriberRole });
    if (targetRole === "creator") {
        const requestKey = String(idempotencyKey || "").trim();
        if (!requestKey || requestKey.length > 150) {
            throw createApiError(400, "A valid idempotencyKey is required for Creator complimentary grants");
        }
        const creatorUser = await Auth.findById(targetId);
        if (!creatorUser || creatorUser.role !== "creator") throw createApiError(404, "Creator user not found");
        const plan = await SubscriptionPlan.findById(planId);
        if (!plan || plan.targetRole !== "creator") throw createApiError(404, "Creator subscription plan not found");
        const session = await mongoose.startSession();
        let resultSubscription = null;
        try {
            await session.withTransaction(async () => {
                const existingRequest = await AuditLog.findOne({ "metadata.idempotencyKey": `complimentary_${requestKey}` }).session(session);
                if (existingRequest) {
                    if (existingRequest.metadata?.creatorId !== targetId.toString() || existingRequest.metadata?.planId !== plan._id.toString() || existingRequest.metadata?.durationDays !== Number(durationDays) || existingRequest.reason !== reason.trim()) {
                        throw createApiError(409, "Idempotency key was already used for a different complimentary grant");
                    }
                    resultSubscription = await Subscription.findById(existingRequest.targetId).session(session);
                    if (!resultSubscription) throw createApiError(409, "Previously granted complimentary subscription no longer exists");
                    return;
                }

                let subscription = await Subscription.findOne(subQuery).session(session);
                if (subscription && (subscription.subscriberRole !== "creator" || subscription.subscriber?.toString() !== targetId.toString())) {
                    throw createApiError(409, "Subscription role or creator identity does not match the requested grant");
                }
                const previousState = subscription ? subscription.toObject() : null;
                const now = new Date();
                const periodEnd = new Date(now.getTime() + Number(durationDays) * 24 * 60 * 60 * 1000);
                const planSnapshot = { name: plan.name, slug: plan.slug, version: plan.version || 1, price: 0, currency: plan.currency || "INR", billingCycle: "monthly", targetRole: "creator", monthlyApplicationCredits: plan.monthlyApplicationCredits || 0, features: plan.features || [] };
                if (subscription) {
                    subscription.plan = plan._id; subscription.planSnapshot = planSnapshot; subscription.status = "active"; subscription.billingCycle = "monthly"; subscription.isComplimentary = true; subscription.currentPeriodStart = now; subscription.currentPeriodEnd = periodEnd; subscription.quotaState = { monthlyCreditsAllocated: plan.monthlyApplicationCredits || 0, creditsUsed: 0 }; await subscription.save({ session });
                } else {
                    [subscription] = await Subscription.create([{ subscriber: targetId, subscriberRole: "creator", plan: plan._id, planSnapshot, status: "active", billingCycle: "monthly", isComplimentary: true, currentPeriodStart: now, currentPeriodEnd: periodEnd, quotaState: { monthlyCreditsAllocated: plan.monthlyApplicationCredits || 0, creditsUsed: 0 } }], { session });
                }
                if ((plan.monthlyApplicationCredits || 0) > 0) {
                    await grantCreatorSubscriptionCreditsService({ creatorId: targetId, subscriptionId: subscription._id, paymentId: subscription._id, credits: plan.monthlyApplicationCredits, expiresAt: periodEnd, allocationType: "initial_purchase", idempotencyKey: `complimentary_grant_${requestKey}`, reason: reason.trim(), session });
                }
                await AuditLog.create([{ admin: adminId, action: "SUBSCRIPTION_GRANT_COMPLIMENTARY", targetType: "subscription", targetId: subscription._id, reason: reason.trim(), previousState, newState: { ...subscription.toObject(), subscriberRole: "creator" }, metadata: { idempotencyKey: `complimentary_${requestKey}`, creatorId: targetId.toString(), planId: plan._id.toString(), credits: plan.monthlyApplicationCredits || 0, durationDays: Number(durationDays) } }], { session });
                resultSubscription = subscription;
            });
            return resultSubscription;
        } catch (err) {
            const isDuplicateKey = err?.code === 11000 && (err.keyPattern?.["metadata.idempotencyKey"] || String(err.message || "").includes("metadata.idempotencyKey"));
            if (isDuplicateKey) {
                const existingRequest = await AuditLog.findOne({ "metadata.idempotencyKey": `complimentary_${requestKey}` });
                if (existingRequest && existingRequest.metadata?.creatorId === targetId.toString() && existingRequest.metadata?.planId === plan._id.toString()) {
                    const existingSubscription = await Subscription.findById(existingRequest.targetId);
                    if (existingSubscription) return existingSubscription;
                }
            }
            throw err;
        } finally {
            await session.endSession();
        }
    }
    const plan = await SubscriptionPlan.findById(planId);
    if (!plan || plan.targetRole !== "brand") {
        throw createApiError(404, "Brand subscription plan not found");
    }

    const compCredits = Number(plan.monthlyCredits || 0);
    if (!Number.isInteger(compCredits) || compCredits <= 0) {
        throw createApiError(400, "Brand plan must have a positive integer monthlyCredits configured for complimentary grant");
    }

    if (!idempotencyKey || !String(idempotencyKey).trim()) {
        throw createApiError(400, "idempotencyKey is required for Brand complimentary subscription grant");
    }
    const compIdempotencyKey = String(idempotencyKey).trim();
    const session = await mongoose.startSession();
    let subscription = null;
    let shouldNotify = false;
    const requestMatches = (tx) => Boolean(tx) &&
        String(tx.brand) === String(targetId) &&
        tx.allocationType === "complimentary" &&
        tx.referenceType === "subscription" &&
        String(tx.requestPlanId) === String(plan._id) &&
        Number(tx.requestDurationDays) === Number(durationDays) &&
        Number(tx.amount) === compCredits &&
        tx.reason === reason.trim();
    const existingGrant = async (sessionArg = null) => {
        let query = BrandCreditTransaction.findOne({ idempotencyKey: compIdempotencyKey });
        if (sessionArg) query = query.session(sessionArg);
        return query;
    };
    try {
        await session.withTransaction(async () => {
            const priorTx = await existingGrant(session);
            if (priorTx) {
                if (!requestMatches(priorTx)) {
                    throw createApiError(409, "Idempotency key already used with different complimentary grant parameters");
                }
                subscription = await Subscription.findById(priorTx.referenceId).session(session);
                if (!subscription) throw createApiError(409, "Previously granted complimentary subscription no longer exists");
                return;
            }

            subscription = await Subscription.findOne(subQuery).session(session);
            if (subscription && ((subscription.subscriberRole && subscription.subscriberRole !== "brand") || subscription.brand?.toString() !== targetId.toString())) {
                throw createApiError(409, "Subscription role or brand identity does not match the requested grant");
            }
            const previousState = subscription ? subscription.toObject() : null;
            const now = new Date();
            const periodEnd = new Date(now.getTime() + Number(durationDays) * 24 * 60 * 60 * 1000);
            const monthKey = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
            const planSnapshot = {
                name: plan.name,
                slug: plan.slug,
                version: plan.version || 1,
                price: 0,
                currency: plan.currency || "INR",
                billingCycle: "monthly",
                monthlyCredits: compCredits,
                features: plan.features || []
            };

            if (subscription) {
                subscription.plan = plan._id;
                subscription.planSnapshot = planSnapshot;
                subscription.status = "active";
                subscription.billingCycle = "monthly";
                subscription.isComplimentary = true;
                subscription.currentPeriodStart = now;
                subscription.currentPeriodEnd = periodEnd;
                subscription.quotaState = {};
                await subscription.save({ session });
            } else {
                const [createdSub] = await Subscription.create(
                    [
                        {
                            brand: targetId,
                            plan: plan._id,
                            planSnapshot,
                            status: "active",
                            billingCycle: "monthly",
                            isComplimentary: true,
                            currentPeriodStart: now,
                            currentPeriodEnd: periodEnd,
                            quotaState: {}
                        }
                    ],
                    { session }
                );
                subscription = createdSub;
            }

            const grantRes = await grantBrandSubscriptionCreditsService({
                brandId: targetId,
                subscriptionId: subscription._id,
                allocationType: "complimentary",
                credits: compCredits,
                expiresAt: periodEnd,
                idempotencyKey: compIdempotencyKey,
                requestPlanId: plan._id,
                requestDurationDays: Number(durationDays),
                reason: reason.trim(),
                session
            });

            if (grantRes?.idempotent) {
                const existingTx = grantRes.transaction;
                if (
                    !requestMatches(existingTx)
                ) {
                    throw createApiError(409, "Idempotency key already used with different complimentary grant parameters");
                }
                const exactRetry = new Error("Exact complimentary retry requires transaction rollback");
                exactRetry.brandExactComplimentaryRetry = true;
                throw exactRetry;
            }

            await AuditLog.create(
                [
                    {
                        admin: adminId,
                        action: "SUBSCRIPTION_GRANT_COMPLIMENTARY",
                        targetType: "subscription",
                        targetId: subscription._id,
                        reason: reason.trim(),
                        previousState,
                        newState: subscription.toObject(),
                        metadata: { idempotencyKey: `brand_complimentary_${compIdempotencyKey}`, brandId: String(targetId), planId: String(plan._id), durationDays: Number(durationDays), credits: compCredits }
                    }
                ],
                { session }
            );
            shouldNotify = true;
        });
    } catch (err) {
        const recoverableRetry = err?.brandExactComplimentaryRetry || err?.code === 11000 || err?.code === 112 || err?.hasErrorLabel?.("TransientTransactionError");
        if (recoverableRetry) {
            const priorTx = await existingGrant();
            if (priorTx) {
                if (!requestMatches(priorTx)) throw createApiError(409, "Idempotency key already used with different complimentary grant parameters");
                const originalSubscription = await Subscription.findById(priorTx.referenceId);
                if (originalSubscription) return originalSubscription;
            }
        }
        throw err;
    } finally {
        await session.endSession();
    }

    if (shouldNotify) {
        try {
            await createNotificationService({
                recipient: targetId,
                sender: adminId,
                type: "subscription_activated",
                title: "Complimentary Subscription Granted",
                message: `Platform administration has granted you a complimentary ${plan.name} subscription valid until ${subscription.currentPeriodEnd.toLocaleDateString()}. (Reason: ${reason.trim()})`,
                entityType: "subscription",
                entityId: subscription._id,
                destination: "/brand/subscription",
                idempotencyKey: `brand_complimentary_${compIdempotencyKey}`
            });
        } catch (notifErr) {
            console.error("Failed to notify brand of complimentary grant:", notifErr);
        }
    }

    return subscription;
};

/**
 * Extends a Brand's free trial.
 */
export const extendTrialAdminService = async (adminId, { brandId, creatorId, subscriberId, subscriberRole, extraDays = 5, reason }) => {
    if (!reason || !reason.trim()) {
        throw createApiError(400, "A valid reason is required for trial extensions");
    }

    const { role: targetRole, subQuery } = await resolveSubscriberTarget({ brandId, creatorId, subscriberId, subscriberRole });
    const subscription = await Subscription.findOne(subQuery);
    if (!subscription) {
        throw createApiError(404, `${targetRole === "creator" ? "Creator" : "Brand"} subscription not found`);
    }

    const now = new Date();
    const trialStart = subscription.trialStartDate ? new Date(subscription.trialStartDate) : null;
    const trialEnd = subscription.trialEndDate ? new Date(subscription.trialEndDate) : null;
    if (
        subscription.status !== "trialing" ||
        subscription.billingCycle !== "trial" ||
        !trialStart || Number.isNaN(trialStart.getTime()) || trialStart > now ||
        !trialEnd || Number.isNaN(trialEnd.getTime()) || trialEnd <= now
    ) {
        throw createApiError(400, "Only an active, unexpired trial subscription can be extended");
    }
    const daysToAdd = Number(extraDays);
    if (!Number.isInteger(daysToAdd) || daysToAdd < 1 || daysToAdd > 30) {
        throw createApiError(400, "extraDays must be an integer between 1 and 30");
    }

    const previousState = {
        trialStartDate: subscription.trialStartDate,
        trialEndDate: subscription.trialEndDate,
        currentPeriodEnd: subscription.currentPeriodEnd,
        status: subscription.status,
        billingCycle: subscription.billingCycle
    };

    const newEnd = new Date(trialEnd.getTime() + daysToAdd * 24 * 60 * 60 * 1000);

    subscription.trialEndDate = newEnd;
    subscription.currentPeriodEnd = newEnd;
    subscription.status = "trialing";
    await subscription.save();

    await AuditLog.create({
        admin: adminId,
        action: "SUBSCRIPTION_EXTEND_TRIAL",
        targetType: "subscription",
        targetId: subscription._id,
        reason: reason.trim(),
        previousState,
        newState: {
            trialEndDate: subscription.trialEndDate,
            status: subscription.status
        }
    });

    try {
        const recipient = subscription.brand || subscription.creator;
        const isCreator = subscription.subscriberRole === "creator" || Boolean(subscription.creator && !subscription.brand);
        if (recipient) {
            await createNotificationService({
                recipient,
                sender: adminId,
                type: "subscription_activated",
                title: "Trial Period Extended",
                message: `Your trial has been extended by ${extraDays} day(s) until ${new Date(subscription.trialEndDate).toLocaleDateString()}. (Reason: ${reason.trim()})`,
                entityType: "subscription",
                entityId: subscription._id,
                destination: isCreator ? "/creator/subscription" : "/brand/subscription",
                idempotencyKey: `admin_extend_trial_${subscription._id}_${Date.now()}`
            });
        }
    } catch (notifErr) {
        console.error("Failed to notify subscriber of trial extension:", notifErr);
    }

    return subscription;
};

/**
 * Suspends a Brand's subscription.
 */
export const suspendSubscriptionAdminService = async (adminId, { brandId, creatorId, subscriberId, subscriberRole, reason }) => {
    if (!reason || !reason.trim()) {
        throw createApiError(400, "A valid reason is required for subscription suspension");
    }

    const { role: targetRole, subQuery } = await resolveSubscriberTarget({ brandId, creatorId, subscriberId, subscriberRole });
    const subscription = await Subscription.findOne(subQuery);
    if (!subscription) {
        throw createApiError(404, `${targetRole === "creator" ? "Creator" : "Brand"} subscription not found`);
    }

    const previousState = { status: subscription.status };
    subscription.status = "suspended";
    await subscription.save();

    // Pause published campaigns (Brand only)
    if (targetRole === "brand") {
        await Campaign.updateMany({ brand: brandId, status: "published" }, { status: "paused" });
    }

    await AuditLog.create({
        admin: adminId,
        action: "SUBSCRIPTION_SUSPEND",
        targetType: "subscription",
        targetId: subscription._id,
        reason: reason.trim(),
        previousState,
        newState: { status: "suspended" }
    });

    return subscription;
};

/**
 * Reinstates a suspended subscription.
 */
export const reinstateSubscriptionAdminService = async (adminId, { brandId, creatorId, subscriberId, subscriberRole, reason }) => {
    if (!reason || !reason.trim()) {
        throw createApiError(400, "A valid reason is required for subscription reinstatement");
    }

    const { role: targetRole, subQuery } = await resolveSubscriberTarget({ brandId, creatorId, subscriberId, subscriberRole });
    const subscription = await Subscription.findOne(subQuery);
    if (!subscription) {
        throw createApiError(404, `${targetRole === "creator" ? "Creator" : "Brand"} subscription not found`);
    }

    if (targetRole === "brand") {
        if (subscription.status !== "suspended") {
            throw createApiError(409, "Only a suspended Brand subscription can be reinstated");
        }
        const accessEnd = subscription.billingCycle === "trial" ? subscription.trialEndDate : subscription.currentPeriodEnd;
        if (!accessEnd || new Date(accessEnd) <= new Date()) {
            throw createApiError(409, "An expired Brand subscription cannot be reinstated");
        }
    }

    const previousState = { status: subscription.status };
    subscription.status = subscription.billingCycle === "trial" ? "trialing" : "active";
    await subscription.save();

    await AuditLog.create({
        admin: adminId,
        action: "SUBSCRIPTION_REINSTATE",
        targetType: "subscription",
        targetId: subscription._id,
        reason: reason.trim(),
        previousState,
        newState: { status: subscription.status }
    });

    try {
        const recipient = subscription.brand || subscription.creator;
        const isCreator = subscription.subscriberRole === "creator" || Boolean(subscription.creator && !subscription.brand);
        if (recipient) {
            await createNotificationService({
                recipient,
                sender: adminId,
                type: "subscription_activated",
                title: "Subscription Reinstated",
                message: `Your subscription access has been reinstated by administration. (Reason: ${reason.trim()})`,
                entityType: "subscription",
                entityId: subscription._id,
                destination: isCreator ? "/creator/subscription" : "/brand/subscription",
                idempotencyKey: `admin_reinstate_${subscription._id}_${Date.now()}`
            });
        }
    } catch (notifErr) {
        console.error("Failed to notify subscriber of reinstatement:", notifErr);
    }

    return subscription;
};

/**
 * Cancels a subscription immediately or at period end.
 */
export const cancelSubscriptionAdminService = async (adminId, { brandId, creatorId, subscriberId, subscriberRole, immediately = false, reason }) => {
    if (!reason || !reason.trim()) {
        throw createApiError(400, "A valid reason is required for administrative cancellation");
    }

    const { role: targetRole, subQuery } = await resolveSubscriberTarget({ brandId, creatorId, subscriberId, subscriberRole });
    const subscription = await Subscription.findOne(subQuery);
    if (!subscription) {
        throw createApiError(404, `${targetRole === "creator" ? "Creator" : "Brand"} subscription not found`);
    }

    const previousState = {
        status: subscription.status,
        cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
        currentPeriodEnd: subscription.currentPeriodEnd,
        trialEndDate: subscription.trialEndDate
    };

    if (immediately) {
        subscription.status = "canceled";
        subscription.canceledAt = new Date();
        subscription.currentPeriodEnd = subscription.canceledAt;
        if (subscription.billingCycle === "trial") subscription.trialEndDate = subscription.canceledAt;
        subscription.cancelAtPeriodEnd = false;
    } else {
        subscription.cancelAtPeriodEnd = true;
        subscription.canceledAt = new Date();
    }
    await subscription.save();

    await AuditLog.create({
        admin: adminId,
        action: immediately ? "SUBSCRIPTION_CANCEL_IMMEDIATE" : "SUBSCRIPTION_CANCEL_PERIOD_END",
        targetType: "subscription",
        targetId: subscription._id,
        reason: reason.trim(),
        previousState,
        newState: {
            status: subscription.status,
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd
        }
    });

    return subscription;
};


export const adjustCreatorCreditsAdminService = async (adminId, { creatorId, amount, reason, idempotencyKey }) => {
    if (!reason || !reason.trim()) throw createApiError(400, "A valid reason is required for creator credit adjustments");
    const delta = Number(amount);
    if (!Number.isInteger(delta) || delta === 0) throw createApiError(400, "Adjustment amount must be a non-zero integer");
    const requestKey = String(idempotencyKey || "").trim();
    if (!requestKey || requestKey.length > 150) throw createApiError(400, "A valid idempotencyKey is required for creator credit adjustments");
    const creatorUser = await Auth.findById(creatorId);
    if (!creatorUser || creatorUser.role !== "creator") throw createApiError(404, "Creator user not found");
    const ledgerKey = `admin_adj_${requestKey}`;
    const session = await mongoose.startSession();
    let result = null;
    try {
        await session.withTransaction(async () => {
            const existingTx = await CreditTransaction.findOne({ idempotencyKey: ledgerKey }).session(session);
            if (existingTx) {
                if (existingTx.creator.toString() !== creatorId.toString() || existingTx.amount !== delta) {
                    throw createApiError(409, "Idempotency key was already used for a different credit adjustment");
                }
                const creditBalance = await CreatorCreditBalance.findOne({ creator: creatorId }).session(session);
                const auditLog = await AuditLog.findById(existingTx.referenceId).session(session);
                result = { creditBalance, transaction: existingTx, auditLog, alreadyProcessed: true };
                return;
            }

            const now = new Date();
            let updatedBalance;
            if (delta > 0) {
                updatedBalance = await CreatorCreditBalance.findOneAndUpdate(
                    { creator: creatorId },
                    {
                        $inc: { currentBalance: delta, lifetimeIssued: delta },
                        $set: { lastAllocatedAt: now },
                        $push: { buckets: { subscriptionId: null, paymentId: null, allocationType: "manual_adjustment", grantedCredits: delta, usedCredits: 0, remainingCredits: delta, grantedAt: now, expiresAt: null, status: "active", idempotencyKey: ledgerKey } }
                    },
                    { new: true, upsert: true, setDefaultsOnInsert: true, session }
                );
            } else {
                updatedBalance = await CreatorCreditBalance.findOne({ creator: creatorId }).session(session);
                const amountToRemove = Math.abs(delta);
                if (!updatedBalance || updatedBalance.currentBalance < amountToRemove) {
                    throw createApiError(400, "Insufficient creator credit balance for deduction");
                }
                const buckets = Array.isArray(updatedBalance.buckets) ? [...updatedBalance.buckets] : [];
                const eligibleBuckets = buckets
                    .filter((bucket) => bucket.status === "active" && bucket.remainingCredits > 0 && (!bucket.expiresAt || new Date(bucket.expiresAt) > now))
                    .sort((a, b) => (a.expiresAt ? new Date(a.expiresAt).getTime() : Number.MAX_SAFE_INTEGER) - (b.expiresAt ? new Date(b.expiresAt).getTime() : Number.MAX_SAFE_INTEGER));
                const bucketTotal = buckets.reduce((sum, bucket) => sum + Math.max(0, Number(bucket.remainingCredits) || 0), 0);
                const legacyAvailable = Math.max(0, updatedBalance.currentBalance - bucketTotal);
                const bucketAvailable = eligibleBuckets.reduce((sum, bucket) => sum + bucket.remainingCredits, 0);
                if (amountToRemove > bucketAvailable + legacyAvailable) {
                    throw createApiError(400, "Insufficient unexpired creator credit balance for deduction");
                }
                let remainingToRemove = Math.min(amountToRemove, bucketAvailable);
                for (const bucket of eligibleBuckets) {
                    if (!remainingToRemove) break;
                    const removed = Math.min(bucket.remainingCredits, remainingToRemove);
                    bucket.remainingCredits -= removed;
                    if (bucket.remainingCredits === 0) bucket.status = "exhausted";
                    remainingToRemove -= removed;
                }
                updatedBalance.currentBalance -= amountToRemove;
                updatedBalance.markModified("buckets");
                await updatedBalance.save({ session });
            }

            const [auditLog] = await AuditLog.create([{
                admin: adminId,
                action: "CREATOR_CREDITS_ADJUST",
                targetType: "subscription",
                targetId: updatedBalance._id,
                reason: reason.trim(),
                previousState: { currentBalance: updatedBalance.currentBalance - delta },
                newState: { currentBalance: updatedBalance.currentBalance },
                metadata: { idempotencyKey: `credit_adjust_${requestKey}`, creatorId: creatorId.toString(), amount: delta }
            }], { session });
            const [transaction] = await CreditTransaction.create([{
                creator: creatorId,
                type: "manual_adjustment",
                amount: delta,
                balanceAfter: updatedBalance.currentBalance,
                referenceType: "admin_audit",
                referenceId: auditLog._id,
                performedBy: adminId,
                reason: reason.trim(),
                idempotencyKey: ledgerKey
            }], { session });
            result = { creditBalance: updatedBalance, transaction, auditLog, alreadyProcessed: false };
        });
        return result;
    } catch (err) {
        const isDuplicateKey = err?.code === 11000 && (err.keyPattern?.idempotencyKey || String(err.message || "").includes("idempotencyKey"));
        if (isDuplicateKey) {
            const existingTx = await CreditTransaction.findOne({ idempotencyKey: ledgerKey });
            if (existingTx && existingTx.creator.toString() === creatorId.toString() && existingTx.amount === delta) {
                const creditBalance = await CreatorCreditBalance.findOne({ creator: creatorId });
                const auditLog = await AuditLog.findById(existingTx.referenceId);
                return { creditBalance, transaction: existingTx, auditLog, alreadyProcessed: true };
            }
        }
        throw err;
    } finally {
        await session.endSession();
    }
};


export const adjustBrandCreditsAdminWrapperService = async (
    adminId,
    { brandId, amount, reason, idempotencyKey }
) => {
    if (!brandId || !mongoose.Types.ObjectId.isValid(brandId)) {
        throw createApiError(400, "A valid brandId is required");
    }
    const delta = Number(amount);
    if (!Number.isInteger(delta) || delta === 0) {
        throw createApiError(400, "Adjustment amount must be a non-zero integer");
    }
    if (!reason || !String(reason).trim()) {
        throw createApiError(400, "Audit reason is required for Brand credit adjustment");
    }

    const brandUser = await Auth.findById(brandId).select("role");
    if (!brandUser || brandUser.role !== "brand") {
        throw createApiError(404, "Brand user not found");
    }

    if (!idempotencyKey || !String(idempotencyKey).trim()) {
        throw createApiError(400, "idempotencyKey is required for manual Brand credit adjustment");
    }
    const stableKey = String(idempotencyKey).trim();

    const session = await mongoose.startSession();
    let result;
    try {
        await session.withTransaction(async () => {
            result = await adjustBrandCreditsAdminService({
                brandId,
                adminId,
                amount: delta,
                reason: String(reason).trim(),
                idempotencyKey: stableKey,
                session
            });

            if (result?.idempotent) {
                const existingTx = result.transaction;
                if (
                    String(existingTx.brand) !== String(brandId) ||
                    existingTx.amount !== delta ||
                    existingTx.reason !== String(reason).trim()
                ) {
                    throw createApiError(409, "Idempotency key already used with different adjustment parameters");
                }
                return;
            }

            await AuditLog.create(
                [
                    {
                        admin: adminId,
                        action: "BRAND_CREDIT_MANUAL_ADJUSTMENT",
                        targetType: "brand_credit_balance",
                        targetId: brandId,
                        reason: String(reason).trim(),
                        newState: {
                            amount: delta,
                            balanceAfter: result.balance?.currentBalance ?? result.transaction?.balanceAfter,
                            idempotencyKey: stableKey
                        }
                    }
                ],
                { session }
            );
        });
    } finally {
        await session.endSession();
    }

    return result;
};

export const getCreatorTrialConfigAdminService = async () => {
    return await getOrCreateCreatorTrialConfig();
};

export const updateCreatorTrialConfigAdminService = async (adminId, { isEnabled, durationDays, credits, title, description, feature1, feature2, feature3, reason = "Updated Creator Free Trial settings" }) => {
    const config = await getOrCreateCreatorTrialConfig();
    const previousState = config.toObject();
    if (isEnabled !== undefined) config.isEnabled = Boolean(isEnabled);
    if (durationDays !== undefined) {
        const d = Number(durationDays);
        if (!Number.isInteger(d) || d < 1 || d > 90) throw createApiError(400, "durationDays must be an integer between 1 and 90");
        config.durationDays = d;
    }
    if (credits !== undefined) {
        const c = Number(credits);
        if (!Number.isInteger(c) || c < 1 || c > 100) throw createApiError(400, "credits must be an integer between 1 and 100");
        config.credits = c;
    }
    if (title !== undefined) {
        const t = String(title).trim();
        if (!t) throw createApiError(400, "Trial title is required");
        config.title = t;
    }
    if (description !== undefined) {
        const desc = String(description).trim();
        if (!desc) throw createApiError(400, "Trial description is required");
        config.description = desc;
    }
    if (feature1 !== undefined) {
        const f1 = String(feature1).trim();
        if (!f1) throw createApiError(400, "Feature 1 is required");
        config.feature1 = f1;
    }
    if (feature2 !== undefined) {
        const f2 = String(feature2).trim();
        if (!f2) throw createApiError(400, "Feature 2 is required");
        config.feature2 = f2;
    }
    if (feature3 !== undefined) {
        const f3 = String(feature3).trim();
        if (!f3) throw createApiError(400, "Feature 3 is required");
        config.feature3 = f3;
    }
    await config.save();
    await AuditLog.create({ admin: adminId, action: "CREATOR_TRIAL_CONFIG_UPDATE", targetType: "subscription", targetId: config._id, reason: String(reason).trim(), previousState, newState: config.toObject() });
    return config;
};

export const getBrandTrialConfigAdminService = async () => getOrCreateBrandTrialConfig();

export const updateBrandTrialConfigAdminService = async (adminId, { isEnabled, durationDays, credits, title, description, feature1, feature2, feature3, reason = "Updated Brand Free Trial settings" }) => {
    if (!reason || !String(reason).trim()) throw createApiError(400, "A valid audit reason is required");
    const config = await getOrCreateBrandTrialConfig();
    const previousState = config.toObject();
    if (isEnabled !== undefined) config.isEnabled = Boolean(isEnabled);
    if (durationDays !== undefined) {
        const days = Number(durationDays);
        if (!Number.isInteger(days) || days < 1 || days > 90) throw createApiError(400, "durationDays must be an integer between 1 and 90");
        config.durationDays = days;
    }
    if (credits !== undefined) {
        const amount = Number(credits);
        if (!Number.isInteger(amount) || amount < 1 || amount > 100) throw createApiError(400, "credits must be an integer between 1 and 100");
        config.credits = amount;
    }
    for (const [field, value, maxLength] of [["title", title, 100], ["description", description, 300], ["feature1", feature1, 150], ["feature2", feature2, 150], ["feature3", feature3, 150]]) {
        if (value !== undefined) {
            const cleanValue = String(value).trim();
            if (!cleanValue || cleanValue.length > maxLength) throw createApiError(400, `${field} must be non-empty and no longer than ${maxLength} characters`);
            config[field] = cleanValue;
        }
    }
    await config.save();
    await AuditLog.create({
        admin: adminId,
        action: "BRAND_TRIAL_CONFIG_UPDATE",
        targetType: "subscription",
        targetId: config._id,
        reason: String(reason).trim(),
        previousState,
        newState: config.toObject()
    });
    return config;
};

export default {
    getAdminSubscriptionAnalyticsService,
    createSubscriptionPlanAdminService,
    updateSubscriptionPlanAdminService,
    togglePlanStatusAdminService,
    getAllPlansAdminService,
    getAllSubscribersAdminService,
    getSubscriberDetailAdminService,
    grantComplimentarySubscriptionService,
    extendTrialAdminService,
    suspendSubscriptionAdminService,
    reinstateSubscriptionAdminService,
    cancelSubscriptionAdminService,
    adjustCreatorCreditsAdminService,
    getCreatorTrialConfigAdminService,
    updateCreatorTrialConfigAdminService,
    getBrandTrialConfigAdminService,
    updateBrandTrialConfigAdminService
};

