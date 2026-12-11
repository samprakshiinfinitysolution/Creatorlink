import mongoose from "mongoose";
import Auth from "../auth/auth.model.js";
import Subscription from "./subscription.model.js";
import SubscriptionPlan from "./plan.model.js";
import { evaluateTrialEligibility } from "./trialEligibility.service.js";
import {
    grantCreatorSubscriptionCreditsService,
    expireCreatorSubscriptionCreditsService
} from "./creatorCredit.service.js";
import { getOrCreateCreatorTrialConfig } from "./creatorTrialConfig.model.js";
import createApiError from "../../utils/ApiError.js";

// Trial configuration constants
const TRIAL_DURATION_DAYS = 5;
const TRIAL_DURATION_MS = TRIAL_DURATION_DAYS * 24 * 60 * 60 * 1000;
const TRIAL_CONTACT_QUOTA_LIMIT = 5;

/**
 * Creates an automatic 5-day trial subscription for a newly registered Brand.
 * In accordance with CreatorLink Phase 2 Step 2 requirements:
 * 1. Trial starts immediately upon successful Brand registration/verification.
 * 2. Backend UTC timestamps: trialStartDate = now, trialEndDate = now + 5 days.
 * 3. billingCycle = "trial", status = "trialing".
 * 4. Total contact unlock limit = exactly 5 unique Creators total (never resets by calendar month).
 * 5. Idempotent: Never resets on login, profile updates, or repeated calls.
 * 6. Brand cannot receive multiple active trials (enforced in code and database).
 * 7. Non-brand accounts (creators, admins) are rejected.
 * 
 * @param {Object} params
 * @param {string|mongoose.Types.ObjectId} params.brandId - Auth user ID of the Brand
 * @param {string} [params.email] - Brand email
 * @param {string} [params.name] - Brand contact name
 * @param {string} [params.companyName] - Company name if available
 * @param {string} [params.website] - Company website if available
 * @returns {Promise<{ subscription: Object, isNew: boolean }>}
 */
export const createBrandTrialSubscriptionService = async ({
    brandId,
    email,
    name,
    companyName,
    website
}) => {
    if (!brandId) {
        throw createApiError(400, "Brand ID is required to initialize trial");
    }

    // 1. Verify user exists and has role 'brand'
    const brandUser = await Auth.findById(brandId).select("_id role email name isVerified");
    if (!brandUser) {
        throw createApiError(404, "Brand user not found");
    }

    if (brandUser.role !== "brand") {
        throw createApiError(400, `Trials can only be granted to brand accounts (role: ${brandUser.role})`);
    }

    // 2. Strict idempotency check: if any subscription already exists for this Brand, return it unmodified
    const existingSubscription = await Subscription.findOne({ brand: brandId });
    if (existingSubscription) {
        return {
            subscription: existingSubscription,
            isNew: false
        };
    }

    // 3. Multi-signal eligibility check (does not reject genuine businesses; flags potential duplicates)
    const eligibility = await evaluateTrialEligibility({
        brandId,
        email: email || brandUser.email,
        companyName,
        website
    });

    if (eligibility.isFlagged) {
        console.warn(
            `[Trial Eligibility Warning] Brand ${brandId} (${email || brandUser.email}) flagged for admin review. Signals: ${eligibility.matchedSignals.join("; ")}`
        );
    }

    // 4. Calculate exact UTC dates
    const trialStartDate = new Date();
    const trialEndDate = new Date(trialStartDate.getTime() + TRIAL_DURATION_MS);

    // 5. Build trial subscription document with clean planSnapshot (price = 0, plan = null)
    const trialData = {
        brand: brandId,
        plan: null,
        planSnapshot: {
            name: "Free Trial",
            slug: "trial",
            version: 1,
            price: 0,
            currency: "INR",
            billingCycle: "trial",
            monthlyContactQuota: TRIAL_CONTACT_QUOTA_LIMIT,
            features: [
                "5 Creator Contact Unlocks",
                "Campaign Creation & Publishing",
                "Workspace Collaborations"
            ]
        },
        status: "trialing",
        billingCycle: "trial",
        isComplimentary: false,
        trialStartDate,
        trialEndDate,
        currentPeriodStart: trialStartDate,
        currentPeriodEnd: trialEndDate,
        quotaState: {
            trialQuotaLimit: TRIAL_CONTACT_QUOTA_LIMIT,
            trialQuotaUsed: 0,
            currentCalendarMonthKey: "",
            monthlyQuotaLimit: 0,
            monthlyQuotaUsed: 0
        },
        trialEligibility: {
            isFlagged: eligibility.isFlagged,
            flagReasons: eligibility.matchedSignals,
            evaluatedAt: new Date()
        }
    };

    try {
        const subscription = await Subscription.create(trialData);
        return {
            subscription,
            isNew: true
        };
    } catch (error) {
        // Handle concurrent registration race conditions gracefully via partial unique index
        if (error.code === 11000) {
            const existing = await Subscription.findOne({ brand: brandId });
            if (existing) {
                return {
                    subscription: existing,
                    isNew: false
                };
            }
        }
        throw error;
    }
};

/**
 * Retrieves the current subscription status for a Brand with live server-side expiry check.
 * 
 * @param {string|mongoose.Types.ObjectId} brandId
 * @returns {Promise<Object>}
 */
export const getBrandSubscriptionStatusService = async (brandId) => {
    let subscription = await Subscription.findOne({ brand: brandId }).populate("plan");

    if (!subscription) {
        const brandUser = await Auth.findById(brandId).select("name email role");
        if (brandUser && brandUser.role === "brand") {
            const trialResult = await createBrandTrialSubscriptionService({
                brandId: brandUser._id,
                email: brandUser.email,
                name: brandUser.name
            });
            subscription = trialResult?.subscription || (await Subscription.findOne({ brand: brandId }).populate("plan"));
        }
    }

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
    const isExpired = isTrial
        ? Boolean(subscription.trialEndDate && now >= subscription.trialEndDate)
        : Boolean(subscription.currentPeriodEnd && now >= subscription.currentPeriodEnd);

    const remainingQuota = isTrial
        ? Math.max(0, (subscription.quotaState?.trialQuotaLimit || 0) - (subscription.quotaState?.trialQuotaUsed || 0))
        : Math.max(0, (subscription.quotaState?.monthlyQuotaLimit || 0) - (subscription.quotaState?.monthlyQuotaUsed || 0));

    const isStatusActive = subscription.status === "trialing" || subscription.status === "active";
    const isActive = !isExpired && isStatusActive;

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
        remainingContactQuota: remainingQuota,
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
    const subscription = await Subscription.findOne({ brand: brandId });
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
            monthlyContactQuota: 0,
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
    createCreatorTrialSubscriptionService,
    getBrandSubscriptionStatusService,
    reEvaluateBrandTrialEligibilityService
};
