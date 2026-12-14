import mongoose from "mongoose";
import Auth from "../auth/auth.model.js";
import Subscription from "./subscription.model.js";
import { grantBrandSubscriptionCreditsService, getBrandCreditBalanceService } from "./brandCredit.service.js";
import SubscriptionPlan from "./plan.model.js";
import SubscriptionPayment from "./subscriptionPayment.model.js";
import BrandProfile from "../brand/profile/profile.model.js";
import CreatorProfile from "../creator/profile/profile.model.js";
import { evaluateTrialEligibility } from "./trialEligibility.service.js";
import {
    grantCreatorSubscriptionCreditsService,
    expireCreatorSubscriptionCreditsService
} from "./creatorCredit.service.js";
import { getOrCreateCreatorTrialConfig } from "./creatorTrialConfig.model.js";
import { getOrCreateBrandTrialConfig } from "./brandTrialConfig.model.js";
import { reconcileBrandSubscriptionPaymentsService } from "./subscriptionPayment.service.js";
import createApiError from "../../utils/ApiError.js";

export const isSubscriptionTrialAllowedForRoleService = async (role) => Boolean(await SubscriptionPlan.exists({
    targetRole: role,
    isActive: true,
    trialAllowed: true
}));

/** Activates the configured one-time Brand trial after an explicit authenticated action. */
export const createBrandTrialSubscriptionService = async ({ brandId, companyName, website }) => {
    if (!brandId) {
        throw createApiError(400, "Brand ID is required to activate a trial");
    }
    const brandUser = await Auth.findById(brandId).select("_id role email name isVerified hasUsedBrandTrial");
    if (!brandUser) {
        throw createApiError(404, "Brand user not found");
    }
    if (brandUser.role !== "brand") {
        throw createApiError(400, `Trials can only be granted to brand accounts (role: ${brandUser.role})`);
    }
    if (!(await isSubscriptionTrialAllowedForRoleService("brand"))) {
        throw createApiError(403, "Brand free trials are disabled for all active Brand plans");
    }
    if (!brandUser.isVerified) {
        throw createApiError(403, "Verify your Brand account before activating a free trial");
    }
    const brandProfile = await BrandProfile.findOne({ user: brandId }).select("isOnboarded companyName website");
    if (!brandProfile?.isOnboarded) throw createApiError(403, "Complete Brand onboarding before activating a free trial");

    const checkoutReconciliation = await reconcileBrandSubscriptionPaymentsService(brandId);
    if (checkoutReconciliation.openOrders > 0) {
        throw createApiError(409, checkoutReconciliation.verificationUnavailable
            ? "The pending Razorpay checkout could not be verified. Please retry after its status can be confirmed."
            : "A Razorpay order is still open or processing. Complete or let it settle before activating a free trial.");
    }

    const config = await getOrCreateBrandTrialConfig();
    const durationDays = Number(config.durationDays);
    const credits = Number(config.credits);
    const title = String(config.title || "").trim();
    const description = String(config.description || "").trim();
    const features = [config.feature1, config.feature2, config.feature3].map((feature) => String(feature || "").trim());
    if (!config.isEnabled) throw createApiError(403, "Brand free trial is currently disabled by platform administration");
    if (!Number.isInteger(durationDays) || durationDays < 1 || durationDays > 90 || !Number.isInteger(credits) || credits < 1 || credits > 100 || !title || !description || features.some((feature) => !feature)) {
        throw createApiError(500, "Invalid Brand free trial configuration");
    }

    let session;
    try {
        session = await mongoose.startSession();
        let activatedSubscription = null;
        let isNew = false;
        await session.withTransaction(async () => {
            const now = new Date();
            const claimedUser = await Auth.findOneAndUpdate(
                { _id: brandId, role: "brand", hasUsedBrandTrial: { $ne: true } },
                { $set: { hasUsedBrandTrial: true, brandTrialUsedAt: now } },
                { new: true, session }
            );
            if (!claimedUser) {
                const priorSub = await Subscription.findOne({ brand: brandId, subscriberRole: { $ne: "creator" }, "planSnapshot.targetRole": { $ne: "creator" } }).session(session);
                const priorTrialEnd = priorSub?.trialEndDate ? new Date(priorSub.trialEndDate) : null;
                if (
                    priorSub?.billingCycle === "trial" &&
                    priorSub.status === "trialing" &&
                    priorTrialEnd &&
                    !Number.isNaN(priorTrialEnd.getTime()) &&
                    priorTrialEnd > now
                ) {
                    activatedSubscription = priorSub;
                    return;
                }
                throw createApiError(409, "Brand free trial has already been used, expired, or this account is not eligible");
            }

            const existingSub = await Subscription.findOne({ brand: brandId, subscriberRole: "brand" }).session(session);
            if (existingSub) {
                const isLegacyOrPriorTrial = existingSub.billingCycle === "trial" || existingSub.trialStartDate || existingSub.trialEndDate;
                const isPaidOrRestricted = ["active", "past_due", "canceled", "suspended"].includes(existingSub.status) ||
                    Boolean(existingSub.razorpayPaymentId || existingSub.isComplimentary);
                const hasCapturedPayment = await SubscriptionPayment.exists({ subscription: existingSub._id, status: "captured" }).session(session);
                const pendingPayment = await SubscriptionPayment.findOne({
                    subscription: existingSub._id,
                    subscriberRole: "brand",
                    $or: [
                        { status: "pending", checkoutResolution: { $nin: ["local_timeout", "creation_rejected"] } },
                        { status: { $in: ["failed", "cancelled", "expired"] }, checkoutResolution: { $nin: ["local_timeout", "creation_rejected"] }, razorpayOrderStatus: { $in: ["created", "attempted"] } },
                        { status: { $in: ["failed", "cancelled", "expired"] }, checkoutResolution: { $nin: ["local_timeout", "creation_rejected"] }, razorpayOrderStatus: { $exists: false } }
                    ]
                }).session(session);
                if (isLegacyOrPriorTrial || isPaidOrRestricted || hasCapturedPayment || pendingPayment) {
                    throw createApiError(409, "This Brand account is not eligible for a free trial");
                }
                if (existingSub.status !== "expired") {
                    throw createApiError(409, "This Brand account already has a subscription record");
                }
            }

            const eligibility = await evaluateTrialEligibility({ brandId, email: brandUser.email, companyName: companyName || brandProfile.companyName, website: website || brandProfile.website });
            const trialEndDate = new Date(now.getTime() + durationDays * 24 * 60 * 60 * 1000);
            const planSnapshot = {
                name: title,
                slug: "brand-trial",
                version: 1,
                price: 0,
                currency: "INR",
                billingCycle: "trial",
                targetRole: "brand",
                description,
                durationDays,
                monthlyCredits: credits,
                monthlyApplicationCredits: 0,
                features: [`${credits} Brand credits`, `${durationDays}-day free trial`, ...features]
            };

            let subscription = existingSub;
            if (subscription) {
                subscription.plan = null;
                subscription.planSnapshot = planSnapshot;
                subscription.status = "trialing";
                subscription.billingCycle = "trial";
                subscription.isComplimentary = false;
                subscription.trialStartDate = now;
                subscription.trialEndDate = trialEndDate;
                subscription.currentPeriodStart = now;
                subscription.currentPeriodEnd = trialEndDate;
                subscription.cancelAtPeriodEnd = false;
                subscription.canceledAt = null;
                subscription.quotaState = {};
                subscription.trialEligibility = { isFlagged: eligibility.isFlagged, flagReasons: eligibility.matchedSignals, evaluatedAt: now };
                await subscription.save({ session });
            } else {
                [subscription] = await Subscription.create([{
                    brand: brandId,
                    subscriber: brandId,
                    subscriberRole: "brand",
                    plan: null,
                    planSnapshot,
                    status: "trialing",
                    billingCycle: "trial",
                    isComplimentary: false,
                    trialStartDate: now,
                    trialEndDate,
                    currentPeriodStart: now,
                    currentPeriodEnd: trialEndDate,
                    quotaState: {},
                    trialEligibility: { isFlagged: eligibility.isFlagged, flagReasons: eligibility.matchedSignals, evaluatedAt: now }
                }], { session });
            }

            await grantBrandSubscriptionCreditsService({
                brandId,
                subscriptionId: subscription._id,
                allocationType: "trial",
                credits,
                expiresAt: trialEndDate,
                idempotencyKey: `brand_trial_grant_${brandId}`,
                reason: `Brand ${durationDays}-day free trial initial credits`,
                session
            });
            activatedSubscription = subscription;
            isNew = true;
        });
        return { subscription: activatedSubscription, isNew };
    } catch (error) {
        const message = String(error?.message || "").toLowerCase();
        if (error?.code === 20 || message.includes("transaction numbers are only allowed") || message.includes("replica set") || message.includes("mongoclient must be connected")) {
            throw createApiError(503, "Brand free trial activation requires MongoDB transaction support and is currently unavailable");
        }
        if (error?.code === 11000) throw createApiError(409, "Brand free trial has already been activated");
        throw error;
    } finally {
        if (session) await session.endSession();
    }
};

export const getBrandTrialAvailabilityService = async (brandId) => {
    if (!brandId) throw createApiError(400, "Brand ID is required");
    const [brandUser, profile, config, roleTrialAllowed] = await Promise.all([
        Auth.findById(brandId).select("role isVerified hasUsedBrandTrial"),
        BrandProfile.findOne({ user: brandId }).select("isOnboarded"),
        getOrCreateBrandTrialConfig(),
        isSubscriptionTrialAllowedForRoleService("brand")
    ]);
    if (!brandUser || brandUser.role !== "brand") throw createApiError(404, "Brand account not found");
    const reconciliation = await reconcileBrandSubscriptionPaymentsService(brandId);
    const subscription = await Subscription.findOne({ brand: brandId, subscriberRole: "brand" });
    const currentTrialActive = Boolean(subscription?.billingCycle === "trial" && subscription.status === "trialing" && subscription.trialEndDate && new Date(subscription.trialEndDate) > new Date());
    const [storedPendingPayment, capturedPayment] = subscription
        ? await Promise.all([
            SubscriptionPayment.exists({ subscription: subscription._id, status: "pending", checkoutResolution: { $nin: ["local_timeout", "creation_rejected"] } }),
            SubscriptionPayment.exists({ subscription: subscription._id, status: "captured" })
        ])
        : [false, false];
    const pendingPayment = Boolean(reconciliation.openOrders || storedPendingPayment);
    const hasUsedTrial = Boolean(brandUser.hasUsedBrandTrial);
    let reason = "";
    if (!brandUser.isVerified) reason = "Verify your Brand account to activate the trial.";
    else if (!profile?.isOnboarded) reason = "Complete Brand onboarding to activate the trial.";
    else if ((!config.isEnabled || !roleTrialAllowed) && !currentTrialActive) reason = "Brand free trials are currently unavailable.";
    else if (currentTrialActive) reason = "Your Brand free trial is active.";
    else if (hasUsedTrial) reason = "Brand free trials are available once per lifetime.";
    else if (reconciliation.verificationUnavailable) reason = "We could not verify the pending Razorpay checkout right now. Trial availability will refresh after the payment status can be confirmed.";
    else if (pendingPayment) reason = "A Razorpay order is still open or processing. It can still complete or be retried, so the trial will remain unavailable until Razorpay confirms its final state.";
    else if (capturedPayment) reason = "This account already has a verified paid subscription.";
    else if (subscription && (subscription.status !== "expired" || subscription.isComplimentary || subscription.razorpayPaymentId)) reason = "This account already has or had a paid or complimentary subscription.";
    return {
        isEnabled: Boolean(config.isEnabled && roleTrialAllowed),
        eligible: Boolean(config.isEnabled && roleTrialAllowed && brandUser.isVerified && profile?.isOnboarded && !hasUsedTrial && !pendingPayment && !capturedPayment && !currentTrialActive && (!subscription || (subscription.status === "expired" && !subscription.isComplimentary && !subscription.razorpayPaymentId))),
        hasUsedBrandTrial: hasUsedTrial,
        isTrialActive: currentTrialActive,
        reason,
        title: config.title,
        description: config.description,
        feature1: config.feature1,
        feature2: config.feature2,
        feature3: config.feature3,
        durationDays: config.durationDays,
        credits: config.credits,
        price: 0,
        currency: "INR"
    };
};

/**
 * Retrieves the current subscription status for a Brand with live server-side expiry check.
 * 
 * @param {string|mongoose.Types.ObjectId} brandId
 * @returns {Promise<Object>}
 */
export const getBrandSubscriptionStatusService = async (brandId) => {
    const subscription = await Subscription.findOne({ brand: brandId, subscriberRole: { $ne: "creator" }, "planSnapshot.targetRole": { $ne: "creator" } }).populate("plan");

    if (!subscription) {
        return {
            hasSubscription: false,
            status: "none",
            isActive: false,
            isExpired: false
        };
    }

    const now = new Date();
    const isTrial = subscription.billingCycle === "trial";
    const expiryDate = isTrial ? subscription.trialEndDate : subscription.currentPeriodEnd;
    const isExpired = !expiryDate || now >= new Date(expiryDate);

    const isStatusActive = subscription.status === "trialing" || subscription.status === "active";
    const isActive = !isExpired && isStatusActive;
    const wallet = await getBrandCreditBalanceService(brandId);

    return {
        hasSubscription: true,
        subscription,
        status: subscription.status,
        billingCycle: subscription.billingCycle,
        isActive,
        isExpired,
        trialStartDate: subscription.trialStartDate,
        trialEndDate: subscription.trialEndDate,
        currentPeriodStart: subscription.currentPeriodStart,
        currentPeriodEnd: subscription.currentPeriodEnd,
        creditBalance: wallet?.currentBalance || 0,
        isTrialFlagged: Boolean(subscription.trialEligibility?.isFlagged),
        flagReasons: subscription.trialEligibility?.flagReasons || []
    };
};

/**
 * Re-evaluates trial eligibility when Brand profile is created or updated.
 * Updates flags for Admin review WITHOUT resetting trial dates or quotas.
 * 
 * @param {string|mongoose.Types.ObjectId} brandId
 * @param {Object} profileData
 * @returns {Promise<void>}
 */
export const reEvaluateBrandTrialEligibilityService = async (brandId, profileData = {}) => {
    const subscription = await Subscription.findOne({ brand: brandId, subscriberRole: { $ne: "creator" }, "planSnapshot.targetRole": { $ne: "creator" } });
    if (!subscription) return;

    const brandUser = await Auth.findById(brandId).select("email");
    const eligibility = await evaluateTrialEligibility({
        brandId,
        email: brandUser?.email,
        companyName: profileData.companyName,
        website: profileData.website
    });

    if (eligibility.isFlagged && !subscription.trialEligibility?.isFlagged) {
        subscription.trialEligibility = {
            isFlagged: true,
            flagReasons: eligibility.matchedSignals,
            evaluatedAt: new Date()
        };
        await subscription.save();
    }
};

/**
 * Activates a one-time free trial for an authenticated Creator using saved CreatorTrialConfig.
 * Uses atomic Auth.hasUsedCreatorTrial claim + unique_creator_subscription index
 * to prevent duplicate or concurrent trial activations.
 *
 * @param {string|mongoose.Types.ObjectId} creatorId
 * @returns {Promise<{ subscription: Object, creditBalance: Object }>}
 */
export const createCreatorTrialSubscriptionService = async (creatorId) => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId)) {
        throw createApiError(400, "Valid creator ID is required to activate trial");
    }

    const [creatorUser, creatorProfile, roleTrialAllowed] = await Promise.all([
        Auth.findById(creatorId).select("role isVerified"),
        CreatorProfile.findOne({ user: creatorId }).select("isOnboarded"),
        isSubscriptionTrialAllowedForRoleService("creator")
    ]);
    if (!creatorUser || creatorUser.role !== "creator") throw createApiError(403, "Only Creator accounts can activate Creator trials");
    if (!creatorUser.isVerified) throw createApiError(403, "Verify your Creator account before activating a free trial");
    if (!creatorProfile?.isOnboarded) throw createApiError(403, "Complete Creator onboarding before activating a free trial");
    if (!roleTrialAllowed) throw createApiError(403, "Creator free trials are disabled for all active Creator plans");

    const trialConfig = await getOrCreateCreatorTrialConfig();
    if (!trialConfig.isEnabled) {
        throw createApiError(403, "Creator free trial is currently disabled by platform administration");
    }
    const trialDurationDays = Number(trialConfig.durationDays);
    const trialCredits = Number(trialConfig.credits);
    const trialTitle = typeof trialConfig.title === "string" ? trialConfig.title.trim() : "";
    const trialDescription = typeof trialConfig.description === "string" ? trialConfig.description.trim() : "";
    const feature1 = typeof trialConfig.feature1 === "string" ? trialConfig.feature1.trim() : "";
    const feature2 = typeof trialConfig.feature2 === "string" ? trialConfig.feature2.trim() : "";
    const feature3 = typeof trialConfig.feature3 === "string" ? trialConfig.feature3.trim() : "";

    if (
        !Number.isInteger(trialDurationDays) ||
        trialDurationDays < 1 ||
        trialDurationDays > 90 ||
        !Number.isInteger(trialCredits) ||
        trialCredits < 1 ||
        trialCredits > 100 ||
        !trialTitle ||
        trialTitle.length > 100 ||
        !trialDescription ||
        trialDescription.length > 300 ||
        !feature1 ||
        feature1.length > 150 ||
        !feature2 ||
        feature2.length > 150 ||
        !feature3 ||
        feature3.length > 150
    ) {
        throw createApiError(500, "Invalid Creator free trial configuration");
    }
    const creatorTrialDurationMs = trialDurationDays * 24 * 60 * 60 * 1000;

    const executeTrialActivation = async (session = null) => {
        const now = new Date();
        const trialEndDate = new Date(now.getTime() + creatorTrialDurationMs);

        // 1. Atomically claim permanent one-time trial on Auth
        const claimedAuth = await Auth.findOneAndUpdate(
            {
                _id: creatorId,
                role: "creator",
                hasUsedCreatorTrial: { $ne: true }
            },
            {
                $set: {
                    hasUsedCreatorTrial: true,
                    creatorTrialUsedAt: now
                }
            },
            { new: true, session }
        );

        if (!claimedAuth) {
            const existingUser = await Auth.findById(creatorId).select("_id role hasUsedCreatorTrial").session(session);
            if (!existingUser) {
                throw createApiError(404, "Creator account not found");
            }
            if (existingUser.role !== "creator") {
                throw createApiError(403, "Only creator accounts can activate a creator free trial");
            }
            throw createApiError(409, "Creator free trial has already been used and is only available once per lifetime");
        }

        // 2. Check existing creator subscription document
        const existingSub = await Subscription.findOne({
            subscriber: creatorId,
            subscriberRole: "creator"
        }).session(session);

        if (existingSub && existingSub.status !== "expired") {
            throw createApiError(409, "Creator already has an active or restricted subscription");
        }

        const trialPlanSnapshot = {
            name: trialTitle,
            slug: "creator-trial",
            version: 1,
            price: 0,
            currency: "INR",
            billingCycle: "trial",
            targetRole: "creator",
            monthlyApplicationCredits: trialCredits,
            description: trialDescription,
            durationDays: trialDurationDays,
            feature1,
            feature2,
            feature3,
            features: [
                `${trialCredits} ${feature1}`,
                `${trialDurationDays}-day ${feature2}`,
                feature3
            ]
        };

        // 3. Expire any leftover credits from the expired subscription before reusing it
        if (existingSub) {
            await expireCreatorSubscriptionCreditsService({
                creatorId,
                subscriptionId: existingSub._id,
                reason: "Expired previous subscription credits before Creator Free Trial activation",
                session
            });
        }

        // 4. Create or reuse expired subscription document
        let subscription;
        if (existingSub) {
            existingSub.plan = null;
            existingSub.planSnapshot = trialPlanSnapshot;
            existingSub.status = "trialing";
            existingSub.billingCycle = "trial";
            existingSub.isComplimentary = false;
            existingSub.trialStartDate = now;
            existingSub.trialEndDate = trialEndDate;
            existingSub.currentPeriodStart = now;
            existingSub.currentPeriodEnd = trialEndDate;
            existingSub.quotaState = {
                monthlyCreditsAllocated: trialCredits,
                creditsUsed: 0
            };
            await existingSub.save({ session });
            subscription = existingSub;
        } else {
            [subscription] = await Subscription.create(
                [
                    {
                        subscriber: creatorId,
                        subscriberRole: "creator",
                        plan: null,
                        planSnapshot: trialPlanSnapshot,
                        status: "trialing",
                        billingCycle: "trial",
                        isComplimentary: false,
                        trialStartDate: now,
                        trialEndDate,
                        currentPeriodStart: now,
                        currentPeriodEnd: trialEndDate,
                        quotaState: {
                            monthlyCreditsAllocated: trialCredits,
                            creditsUsed: 0
                        }
                    }
                ],
                { session }
            );
        }

        // 5. Grant initial trial credits via existing credit service
        const creditResult = await grantCreatorSubscriptionCreditsService({
            creatorId,
            subscriptionId: subscription._id,
            paymentId: subscription._id,
            credits: trialCredits,
            expiresAt: trialEndDate,
            allocationType: "trial",
            reason: `Creator ${trialDurationDays}-day free trial initial credits`,
            session
        });

        return {
            subscription,
            creditBalance: creditResult?.creditBalance || null
        };
    };

const isTransactionUnsupportedError = (error) => {
    const candidates = [error, error?.cause].filter(Boolean);
    return candidates.some((err) => {
        const msg = String(err?.message || "").toLowerCase();
        const isTxContext = msg.includes("transaction") || msg.includes("replica set");
        if (
            msg.includes("transaction numbers are only allowed on a replica set member") ||
            msg.includes("transaction is not supported") ||
            msg.includes("transactions are not supported")
        ) {
            return true;
        }
        if ((err?.code === 20 || err?.codeName === "IllegalOperation") && isTxContext) {
            return true;
        }
        return false;
    });
};

    let session = null;
    try {
        try {
            session = await mongoose.startSession();
        } catch {
            throw createApiError(
                503,
                "Database session unavailable for Creator free trial activation."
            );
        }

        let result;
        await session.withTransaction(async () => {
            result = await executeTrialActivation(session);
        });
        return result;
    } catch (error) {
        if (isTransactionUnsupportedError(error)) {
            throw createApiError(
                503,
                "Creator free trial activation requires a MongoDB replica set transaction and is currently unavailable."
            );
        }
        if (error?.code === 11000) {
            throw createApiError(409, "Creator free trial has already been activated");
        }
        throw error;
    } finally {
        if (session) {
            await session.endSession();
        }
    }
};

export default {
    createBrandTrialSubscriptionService,
    getBrandTrialAvailabilityService,
    createCreatorTrialSubscriptionService,
    getBrandSubscriptionStatusService,
    reEvaluateBrandTrialEligibilityService
};
