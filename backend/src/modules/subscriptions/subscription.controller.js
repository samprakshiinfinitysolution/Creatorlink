import asyncHandler from "../../utils/asyncHandler.js";
import sendResponse from "../../utils/response.js";
import createApiError from "../../utils/ApiError.js";
import Subscription from "./subscription.model.js";
import SubscriptionPlan from "./plan.model.js";
import SubscriptionPayment from "./subscriptionPayment.model.js";
import SubscriptionCheckoutAttempt from "./subscriptionCheckoutAttempt.model.js";
import CreatorCreditBalance from "./creatorCreditBalance.model.js";
import CreditTransaction from "./creditTransaction.model.js";
import {
    getBrandCreditBalanceService,
    getBrandCreditTransactionsService
} from "./brandCredit.service.js";
import Auth from "../auth/auth.model.js";
import {
    createCreatorTrialSubscriptionService,
    createBrandTrialSubscriptionService,
    getBrandTrialAvailabilityService,
    isSubscriptionTrialAllowedForRoleService
} from "./trial.service.js";
import { getOrCreateCreatorTrialConfig } from "./creatorTrialConfig.model.js";
import { evaluateBrandEntitlement } from "./entitlement.service.js";
import { syncBrandSubscriptionExpiry, syncCreatorSubscriptionExpiry } from "./expiry.service.js";
import {
    checkCreatorUnlockStatusService,
    unlockCreatorContactService,
    getBrandUnlockedCreatorsService
} from "./contactUnlock.service.js";

const attachCheckoutAttempts = async (payments) => {
    const paymentIds = payments.map((payment) => payment._id);
    if (!paymentIds.length) return payments;
    const attempts = await SubscriptionCheckoutAttempt.find({ payment: { $in: paymentIds } }).sort({ attemptNumber: 1 }).lean();
    const grouped = new Map();
    for (const attempt of attempts) {
        const key = String(attempt.payment);
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(attempt);
    }
    return payments.map((payment) => ({ ...payment, checkoutAttempts: grouped.get(String(payment._id)) || [] }));
};

/**
 * Returns the authenticated Brand's current subscription document.
 * GET /api/subscriptions/current
 */
export const getCurrentSubscription = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;

    // Trigger proactive expiry evaluation and campaign pause sync
    await syncBrandSubscriptionExpiry(brandId);

    const subscription = await Subscription.findOne({ brand: brandId, subscriberRole: { $ne: "creator" }, "planSnapshot.targetRole": { $ne: "creator" } }).populate("plan");

    return sendResponse(
        res,
        200,
        "Current subscription retrieved successfully",
        subscription || null
    );
});

/**
 * Returns full entitlement status breakdown (server UTC verified).
 * GET /api/subscriptions/status
 */
export const getSubscriptionStatus = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;

    // Trigger proactive expiry sync
    await syncBrandSubscriptionExpiry(brandId);

    const entitlement = await evaluateBrandEntitlement(brandId);

    return sendResponse(
        res,
        200,
        "Subscription entitlement status evaluated successfully",
        entitlement
    );
});

export const getBrandTrialConfig = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;
    const availability = await getBrandTrialAvailabilityService(brandId);
    return sendResponse(res, 200, "Brand trial configuration retrieved successfully", availability);
});

export const activateBrandTrial = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;
    const result = await createBrandTrialSubscriptionService({ brandId });
    return sendResponse(res, result.isNew ? 201 : 200, result.isNew ? "Brand free trial activated successfully" : "Brand free trial is already active", result);
});

/**
 * Returns all active subscription plans available for purchase.
 * Supports optional role filtering via query (?role=creator or ?role=brand).
 * Throws HTTP 400 on invalid role filter to prevent unintended mixed plan exposure.
 * GET /api/subscriptions/plans
 */
export const getAvailablePlans = asyncHandler(async (req, res) => {
    const roleParam = req.query.role || req.query.targetRole;
    const filter = { isActive: true };

    if (roleParam) {
        const normalizedRole = roleParam.toString().trim().toLowerCase();
        if (!["brand", "creator"].includes(normalizedRole)) {
            throw createApiError(
                400,
                `Invalid plan role filter '${roleParam}'. Allowed values are: 'brand', 'creator'.`
            );
        }
        filter.targetRole = normalizedRole;
    } else {
        // Default to brand plans for public discovery backward compatibility
        filter.targetRole = "brand";
    }

    const plans = await SubscriptionPlan.find(filter).sort({ priceMonthly: 1 });

    return sendResponse(
        res,
        200,
        "Available subscription plans retrieved successfully",
        plans
    );
});

/**
 * Returns active Creator subscription plans available for purchase.
 * Restricted to authenticated Creator accounts.
 * GET /api/subscriptions/creator/plans
 */
export const getCreatorAvailablePlans = asyncHandler(async (req, res) => {
    const plans = await SubscriptionPlan.find({
        isActive: true,
        targetRole: "creator"
    }).sort({ priceMonthly: 1 });

    return sendResponse(
        res,
        200,
        "Available Creator subscription plans retrieved successfully",
        plans
    );
});

/**
 * Returns current subscription document for the authenticated Creator.
 * Strictly uses req.user authentication; never accepts client-provided user IDs.
 * Handles never-purchased, active, canceled, suspended, and expired states.
 * GET /api/subscriptions/creator/current
 */
export const getCreatorCurrentSubscription = asyncHandler(async (req, res) => {
    const creatorId = req.user.userId || req.user._id;

    // Trigger proactive expiry evaluation
    await syncCreatorSubscriptionExpiry(creatorId);

    const subscription = await Subscription.findOne({
        subscriber: creatorId,
        subscriberRole: "creator"
    }).populate("plan");

    // Case 1: Creator has never purchased a subscription, or only has a pre-activation record without plan/payment
    if (!subscription || (subscription.status === "expired" && !subscription.razorpayPaymentId && !subscription.currentPeriodStart)) {
        return sendResponse(
            res,
            200,
            "Current subscription retrieved successfully",
            null
        );
    }

    // Fetch authoritative creator application credit balance
    const creditBalance = await CreatorCreditBalance.findOne({ creator: creatorId }).lean();
    const subscriptionObj = subscription.toObject();
    subscriptionObj.creditBalance = creditBalance
        ? {
            currentBalance: creditBalance.currentBalance ?? 0,
            lifetimeIssued: creditBalance.lifetimeIssued ?? 0,
            lifetimeConsumed: creditBalance.lifetimeConsumed ?? 0,
            buckets: creditBalance.buckets || []
        }
        : {
            currentBalance: 0,
            lifetimeIssued: 0,
            lifetimeConsumed: 0,
            buckets: []
        };

    return sendResponse(
        res,
        200,
        "Current subscription retrieved successfully",
        subscriptionObj
    );
});

/**
 * Returns the Brand credit wallet balance and bucket usage.
 * GET /api/subscriptions/usage
 */
export const getSubscriptionUsage = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;
    const [entitlement, wallet] = await Promise.all([
        evaluateBrandEntitlement(brandId),
        getBrandCreditBalanceService(brandId)
    ]);

    return sendResponse(
        res,
        200,
        "Subscription usage retrieved successfully",
        {
            billingCycle: entitlement.billingCycle,
            isTrial: entitlement.isTrial,
            status: entitlement.status,
            creditBalance: wallet?.currentBalance || 0,
            lifetimeIssued: wallet?.lifetimeIssued || 0,
            lifetimeConsumed: wallet?.lifetimeConsumed || 0,
            lifetimeExpired: wallet?.lifetimeExpired || 0,
            buckets: wallet?.buckets || [],
            canUnlockCreator: entitlement.canUnlockCreator,
            trialEndDate: entitlement.trialEndDate,
            currentPeriodEnd: entitlement.currentPeriodEnd
        }
    );
});

/**
 * Returns subscription history for the authenticated Brand.
 * GET /api/subscriptions/history
 */
export const getSubscriptionHistory = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;

    const history = await Subscription.find({ brand: brandId, subscriberRole: { $ne: "creator" }, "planSnapshot.targetRole": { $ne: "creator" } })
        .populate("plan")
        .sort({ createdAt: -1 });

    return sendResponse(
        res,
        200,
        "Subscription history retrieved successfully",
        history
    );
});

/**
 * Returns renewal, expiration, and billing cycle timing details.
 * GET /api/subscriptions/billing
 */
export const getSubscriptionBilling = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;

    const subscription = await Subscription.findOne({ brand: brandId, subscriberRole: { $ne: "creator" }, "planSnapshot.targetRole": { $ne: "creator" } }).populate("plan");

    if (!subscription) {
        throw createApiError(404, "No subscription found for this brand");
    }

    const now = new Date();
    const isTrial = subscription.billingCycle === "trial";
    const isExpired = isTrial
        ? Boolean(subscription.trialEndDate && now >= subscription.trialEndDate)
        : Boolean(subscription.currentPeriodEnd && now >= subscription.currentPeriodEnd);

    return sendResponse(
        res,
        200,
        "Subscription billing details retrieved successfully",
        {
            status: subscription.status,
            billingCycle: subscription.billingCycle,
            isTrial,
            isExpired,
            isComplimentary: subscription.isComplimentary,
            cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
            canceledAt: subscription.canceledAt,
            trialStartDate: subscription.trialStartDate,
            trialEndDate: subscription.trialEndDate,
            currentPeriodStart: subscription.currentPeriodStart,
            currentPeriodEnd: subscription.currentPeriodEnd,
            gracePeriodEnd: subscription.gracePeriodEnd,
            planSnapshot: subscription.planSnapshot
        }
    );
});

/**
 * Returns subscription payment transaction records for the authenticated Brand.
 * GET /api/subscriptions/payments
 */
export const getSubscriptionPayments = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;

    const payments = await SubscriptionPayment.find({ brand: brandId })
        .populate("plan", "name slug targetRole")
        .sort({ createdAt: -1 })
        .lean();

    const brandPayments = payments.filter((payment) =>
        payment.subscriberRole === "brand" &&
        (!payment.subscriber || payment.subscriber.toString() === brandId.toString()) &&
        payment.plan?.targetRole !== "creator"
    );

    const paymentsWithAttempts = await attachCheckoutAttempts(brandPayments);
    return sendResponse(
        res,
        200,
        "Subscription payment history retrieved successfully",
        paymentsWithAttempts
    );
});

/** Returns the authenticated Brand's authoritative credit wallet. */
export const getBrandCreditWallet = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;
    const wallet = await getBrandCreditBalanceService(brandId);
    return sendResponse(res, 200, "Brand credit wallet retrieved successfully", {
        currentBalance: wallet.currentBalance || 0,
        lifetimeIssued: wallet.lifetimeIssued || 0,
        lifetimeConsumed: wallet.lifetimeConsumed || 0,
        lifetimeExpired: wallet.lifetimeExpired || 0,
        buckets: wallet.buckets || []
    });
});

/** Returns the authenticated Brand's credit transaction ledger. */
export const getBrandCreditTransactions = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;
    const result = await getBrandCreditTransactionsService(brandId, req.query);
    return sendResponse(res, 200, "Brand credit ledger retrieved successfully", result);
});

/**
 * Checks whether the Brand has unlocked a Creator.
 * GET /api/subscriptions/unlocks/check/:creatorId
 */
export const checkCreatorUnlockStatus = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;
    const { creatorId } = req.params;

    const result = await checkCreatorUnlockStatusService({
        brandId,
        creatorId
    });

    return sendResponse(
        res,
        200,
        "Creator unlock status checked successfully",
        result
    );
});

/**
 * Unlocks a Creator's direct contact information.
 * POST /api/subscriptions/unlocks/:creatorId
 */
export const unlockCreatorContact = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;
    const { creatorId } = req.params;

    const result = await unlockCreatorContactService({
        brandId,
        creatorId
    });

    return sendResponse(
        res,
        200,
        result.alreadyUnlocked
            ? "Creator contact information already unlocked"
            : "Creator contact information unlocked successfully",
        result
    );
});

/**
 * Returns all creators unlocked by the authenticated Brand.
 * GET /api/subscriptions/unlocks
 */
export const getBrandUnlockedCreators = asyncHandler(async (req, res) => {
    const brandId = req.user.userId || req.user._id;

    const unlocked = await getBrandUnlockedCreatorsService(brandId);

    return sendResponse(
        res,
        200,
        "Unlocked creators list retrieved successfully",
        unlocked
    );
});

export const getCreatorTrialConfig = asyncHandler(async (req, res) => {
    const creatorId = req.user?.userId || req.user?._id;
    const [config, authUser, roleTrialAllowed] = await Promise.all([
        getOrCreateCreatorTrialConfig(),
        creatorId ? Auth.findById(creatorId).select("hasUsedCreatorTrial").lean() : null,
        isSubscriptionTrialAllowedForRoleService("creator")
    ]);
    return sendResponse(res, 200, "Creator trial configuration retrieved successfully", {
        isEnabled: Boolean(config.isEnabled && roleTrialAllowed),
        durationDays: config.durationDays,
        credits: config.credits,
        title: config.title,
        description: config.description,
        feature1: config.feature1,
        feature2: config.feature2,
        feature3: config.feature3,
        hasUsedCreatorTrial: Boolean(authUser?.hasUsedCreatorTrial)
    });
});

export const getCreatorSubscriptionPayments = asyncHandler(async (req, res) => {
    const creatorId = req.user.userId || req.user._id;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = { subscriber: creatorId, subscriberRole: "creator" };
    const [payments, total] = await Promise.all([
        SubscriptionPayment.find(filter)
            .populate("plan", "name slug targetRole")
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        SubscriptionPayment.countDocuments(filter)
    ]);
    const paymentsWithAttempts = await attachCheckoutAttempts(payments);

    return sendResponse(res, 200, "Creator payment history retrieved successfully", {
        payments: paymentsWithAttempts,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit))
        }
    });
});

export const getCreatorCreditTransactions = asyncHandler(async (req, res) => {
    const creatorId = req.user.userId || req.user._id;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 10));
    const skip = (page - 1) * limit;

    const filter = { creator: creatorId };
    const [transactions, total] = await Promise.all([
        CreditTransaction.find(filter)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),
        CreditTransaction.countDocuments(filter)
    ]);

    return sendResponse(res, 200, "Creator credit ledger retrieved successfully", {
        transactions,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.max(1, Math.ceil(total / limit))
        }
    });
});

export const activateCreatorTrial = asyncHandler(async (req, res) => {
    const creatorId = req.user.userId || req.user._id;
    const { subscription, creditBalance } = await createCreatorTrialSubscriptionService(creatorId);

    return sendResponse(res, 201, "Creator free trial activated successfully", {
        subscription,
        creditBalance
    });
});

export default {
    getCurrentSubscription,
    getSubscriptionStatus,
    getBrandTrialConfig,
    activateBrandTrial,
    getAvailablePlans,
    getSubscriptionUsage,
    getSubscriptionHistory,
    getSubscriptionBilling,
    getSubscriptionPayments,
    checkCreatorUnlockStatus,
    unlockCreatorContact,
    getBrandUnlockedCreators,
    getCreatorAvailablePlans,
    getCreatorCurrentSubscription,
    getCreatorTrialConfig,
    getCreatorSubscriptionPayments,
    getCreatorCreditTransactions,
    activateCreatorTrial
};
