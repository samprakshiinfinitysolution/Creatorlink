import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import { getBrandMembershipRoute } from "../../frontend/lib/brandMembershipRoute.mjs";
import { createBrandTrialSubscriptionService, getBrandTrialAvailabilityService } from "../src/modules/subscriptions/trial.service.js";
import Auth from "../src/modules/auth/auth.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import BrandProfile from "../src/modules/brand/profile/profile.model.js";
import BrandTrialConfig from "../src/modules/subscriptions/brandTrialConfig.model.js";
import BrandCreditBalance from "../src/modules/subscriptions/brandCreditBalance.model.js";
import BrandCreditTransaction from "../src/modules/subscriptions/brandCreditTransaction.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import SubscriptionPlan from "../src/modules/subscriptions/plan.model.js";
import AuditLog from "../src/modules/admin/audit/audit.model.js";
import { createSubscriptionPlanAdminService, updateBrandTrialConfigAdminService } from "../src/modules/subscriptions/adminSubscription.service.js";
import { createSubscriptionOrderService, verifySubscriptionPaymentService } from "../src/modules/subscriptions/subscriptionPayment.service.js";
import { evaluateBrandEntitlement, requireBrandSubscription } from "../src/modules/subscriptions/entitlement.service.js";

const readRepoFile = (relativePath) => readFile(new URL(relativePath, import.meta.url), "utf8");

test("Brand trial Admin configuration edits the database-backed card and activation fields", async () => {
    const originals = { findOne: BrandTrialConfig.findOne, auditCreate: AuditLog.create };
    const adminId = new mongoose.Types.ObjectId();
    const config = {
        isEnabled: true, durationDays: 5, credits: 5, title: "Free Trial", description: "Old description",
        feature1: "Old one", feature2: "Old two", feature3: "Old three",
        toObject() { return { ...this }; },
        async save() { return this; }
    };
    BrandTrialConfig.findOne = async () => config;
    AuditLog.create = async () => ({ acknowledged: true });
    try {
        const updated = await updateBrandTrialConfigAdminService(adminId, {
            title: "Brand Preview", description: "A configured trial", durationDays: 12, credits: 18,
            feature1: "Credits", feature2: "Campaign tools", feature3: "One-time eligibility"
        });
        assert.equal(updated.title, "Brand Preview");
        assert.equal(updated.durationDays, 12);
        assert.equal(updated.credits, 18);
        assert.equal(updated.feature3, "One-time eligibility");
        assert.ok(BrandTrialConfig.schema.path("description"));
        const ui = await readRepoFile("../../frontend/components/admin/subscriptions/AdminSubscriptionsManager.jsx");
        assert.match(ui, /brandTrialForm\.title/);
        assert.match(ui, /brandTrialForm\.description/);
        assert.match(ui, /feature\$\{index\}/);
    } finally {
        BrandTrialConfig.findOne = originals.findOne;
        AuditLog.create = originals.auditCreate;
    }
});

test("Admin creates Brand paid plans with Brand role and credit allocation", async () => {
    const originals = { planFindOne: SubscriptionPlan.findOne, planCreate: SubscriptionPlan.create, auditCreate: AuditLog.create };
    const adminId = new mongoose.Types.ObjectId();
    let created;
    SubscriptionPlan.findOne = async () => null;
    SubscriptionPlan.create = async (document) => { created = document; return { _id: new mongoose.Types.ObjectId(), ...document, toObject() { return { ...this }; } }; };
    AuditLog.create = async () => ({ acknowledged: true });
    try {
        const plan = await createSubscriptionPlanAdminService(adminId, {
            name: "Brand Launch", slug: "brand-launch", description: "Brand paid tier", targetRole: "brand",
            priceMonthly: 500, priceYearly: 5000, monthlyCredits: 30,
            features: ["Campaign tools"]
        });
        assert.equal(plan.targetRole, "brand");
        assert.equal(created.monthlyCredits, 30);
        assert.equal(created.monthlyContactQuota, undefined);
        assert.equal(plan.priceYearly, 5000);
    } finally {
        SubscriptionPlan.findOne = originals.planFindOne;
        SubscriptionPlan.create = originals.planCreate;
        AuditLog.create = originals.auditCreate;
    }
});

test("Admin rejects Brand plan creation when only the deprecated contact quota is supplied", async () => {
    const originalFindOne = SubscriptionPlan.findOne;
    const originalCreate = SubscriptionPlan.create;
    SubscriptionPlan.findOne = async () => null;
    SubscriptionPlan.create = async () => { throw new Error("quota-only plan must not be persisted"); };
    try {
        await assert.rejects(
            () => createSubscriptionPlanAdminService(new mongoose.Types.ObjectId(), {
                name: "Legacy only", slug: "legacy-only", targetRole: "brand",
                priceMonthly: 10, priceYearly: 100, monthlyContactQuota: 50
            }),
            (error) => error.statusCode === 400 && /monthlyCredits/.test(error.message)
        );
    } finally {
        SubscriptionPlan.findOne = originalFindOne;
        SubscriptionPlan.create = originalCreate;
    }
});

test("Brand membership routing keeps onboarding and plans available and requires verified entitlement for dashboard", async () => {
    const fetchMembershipStatus = async () => ({ data: { success: true, data: { hasEntitlement: false } } });

    assert.equal(await getBrandMembershipRoute({ profile: { isOnboarded: false }, fetchMembershipStatus }), "/brand/onboarding");
    assert.equal(await getBrandMembershipRoute({ profile: { isOnboarded: true }, fetchMembershipStatus }), "/brand/subscription/plans");
    assert.equal(await getBrandMembershipRoute({
        profile: { isOnboarded: true },
        fetchMembershipStatus: async () => ({ data: { success: true, data: { hasEntitlement: true } } })
    }), "/brand/dashboard");
    await assert.rejects(() => getBrandMembershipRoute({
        profile: { isOnboarded: true },
        fetchMembershipStatus: async () => { throw new Error("network failure"); }
    }), /network failure/);
    await assert.rejects(() => getBrandMembershipRoute({ profile: null, fetchMembershipStatus }), /verify your Brand profile/);

    const source = await readRepoFile("../../frontend/components/auth/LoginForm.jsx");
    assert.match(source, /router\.replace\(destination\)/);
    assert.match(source, /Unable to fetch your Brand profile/);
    assert.match(source, /setErrorMsg\(error\.message/);
    assert.doesNotMatch(source, /catch\s*\{\s*router\.push\("\/brand\/onboarding"\)/);
    assert.doesNotMatch(source, /createBrandTrialSubscriptionService/);
});

test("Brand layout gate renders children in one conditional and exempts onboarding and subscription pages", async () => {
    const source = await readRepoFile("../../frontend/components/brand/BrandGuard.jsx");
    assert.equal((source.match(/\{canRenderChildren && children\}/g) || []).length, 1);
    assert.match(source, /"\/brand\/onboarding"/);
    assert.match(source, /"\/brand\/subscription\/plans"/);
    assert.match(source, /verification\.path === pathname && verification\.verified/);
    assert.match(source, /getBrandProfile\(\{ force: true \}\)/);
    assert.match(source, /profile\.isOnboarded/);
});

test("Brand protected API routers are mounted once with auth, role, and membership middleware", async () => {
    const source = await readRepoFile("../src/routes/index.js");
    const protectedMounts = [
        ["/brand/dashboard", "brandDashboardRoutes"],
        ["/brand/creators", "brandCreatorsRouter"],
        ["/brand/bookings", "brandBookingRouter"],
        ["/brand/workspace", "brandWorkspaceRouter"],
        ["/brand/messages", "brandMessagesRouter"],
        ["/brand/payments", "brandPaymentRouter"],
        ["/brand/reviews", "brandReviewRouter"]
    ];
    for (const [path, router] of protectedMounts) {
        const lines = source.split(/\r?\n/).filter((line) => line.includes(`router.use("${path}"`));
        assert.equal(lines.length, 1, `${path} must be mounted exactly once`);
        assert.match(lines[0], /authenticateUser.*authorizeRoles\("brand"\).*requireBrandSubscription/);
        assert.ok(lines[0].includes(router), `${path} should use ${router}`);
    }
    assert.match(source, /router\.use\("\/brand\/profile", brandProfileRoutes\)/);
    assert.match(source, /router\.use\("\/subscriptions", subscriptionRoutes\)/);
    assert.doesNotMatch(source, /router\.use\("\/brand\/(?:dashboard|creators)",\s*(?:brandDashboardRoutes|brandCreatorsRouter)/);
});

test("Brand registration, auth, status, and checkout never invoke automatic trial activation", async () => {
    const paths = [
        "../src/modules/auth/auth.service.js",
        "../src/modules/subscriptions/entitlement.service.js",
        "../src/modules/subscriptions/subscriptionPayment.service.js",
        "../../frontend/components/auth/SignupForm.jsx"
    ];
    for (const path of paths) {
        const source = await readRepoFile(path);
        assert.doesNotMatch(source, /createBrandTrialSubscriptionService/);
    }
    const controller = await readRepoFile("../src/modules/subscriptions/subscription.controller.js");
    assert.match(controller, /createBrandTrialSubscriptionService/);
    assert.match(controller, /getBrandTrialAvailabilityService/);

    const routes = await readRepoFile("../src/modules/subscriptions/subscription.route.js");
    assert.match(routes, /router\.get\("\/brand\/trial-config", authenticateUser, authorizeRoles\("brand"\), getBrandTrialConfig\)/);
    assert.match(routes, /router\.post\("\/brand\/trial", authenticateUser, authorizeRoles\("brand"\), activateBrandTrial\)/);
    const signup = await readRepoFile("../../frontend/components/auth/SignupForm.jsx");
    assert.match(signup, /getBrandMembershipRoute/);
    assert.doesNotMatch(signup, /router\.push\("\/brand\/dashboard"\)/);
});

test("explicit Brand trial activation is one-time and concurrent calls share the single credit grant", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    const originals = {
        startSession: mongoose.startSession,
        authFindById: Auth.findById,
        authFindOneAndUpdate: Auth.findOneAndUpdate,
        profileFindOne: BrandProfile.findOne,
        profileFind: BrandProfile.find,
        configFindOne: BrandTrialConfig.findOne,
        subscriptionFindOne: Subscription.findOne,
        subscriptionCreate: Subscription.create,
        paymentFind: SubscriptionPayment.find,
        balanceFindOneAndUpdate: BrandCreditBalance.findOneAndUpdate,
        transactionFindOne: BrandCreditTransaction.findOne,
        transactionCreate: BrandCreditTransaction.create,
        planExists: SubscriptionPlan.exists,
    };
    let trialUsed = false;
    let subscription = null;
    let currentBalance = 0;
    const ledger = [];
    let failLedgerWrite = true;
    let transactionTail = Promise.resolve();
    const config = { isEnabled: true, durationDays: 7, credits: 9, title: "Brand Preview", description: "Preview the platform", feature1: "Brand credits", feature2: "Campaign tools", feature3: "One-time offer" };

    mongoose.startSession = async () => ({
        active: false,
        inTransaction() { return this.active; },
        async withTransaction(callback) {
            const previous = transactionTail;
            let release;
            transactionTail = new Promise((resolve) => { release = resolve; });
            await previous;
            const before = { trialUsed, subscription, currentBalance, ledger: [...ledger] };
            this.active = true;
            try { return await callback(); }
            catch (error) {
                trialUsed = before.trialUsed;
                subscription = before.subscription;
                currentBalance = before.currentBalance;
                ledger.splice(0, ledger.length, ...before.ledger);
                throw error;
            }
            finally { this.active = false; release(); }
        },
        async endSession() {},
    });
    Auth.findById = () => ({ select: async () => ({ _id: brandId, role: "brand", email: "brand@gmail.com", isVerified: true }) });
    BrandProfile.findOne = () => ({ select: async () => ({ isOnboarded: true, companyName: "Test Brand", website: "" }) });
    Auth.findOneAndUpdate = async () => {
        if (trialUsed) return null;
        trialUsed = true;
        return { _id: brandId };
    };
    BrandProfile.find = () => ({ select: () => ({ lean: async () => [] }) });
    BrandTrialConfig.findOne = async () => config;
    SubscriptionPlan.exists = async () => true;
    SubscriptionPayment.find = () => ({ populate: async () => [] });
    Subscription.findOne = (filter) => ({
        session: async () => filter.subscriberRole === "brand" ? subscription : subscription,
    });
    Subscription.create = async ([document]) => {
        subscription = { ...document, _id: subscriptionId };
        return [subscription];
    };
    BrandCreditTransaction.findOne = ({ idempotencyKey }) => ({
        session: async () => ledger.find((entry) => entry.idempotencyKey === idempotencyKey) || null,
    });
    BrandCreditBalance.findOneAndUpdate = async (_filter, update) => {
        currentBalance += update.$inc.currentBalance;
        return { brand: brandId, currentBalance };
    };
    BrandCreditTransaction.create = async ([document]) => {
        if (failLedgerWrite) throw new Error("simulated ledger failure");
        const transaction = { ...document, _id: new mongoose.Types.ObjectId() };
        ledger.push(transaction);
        return [transaction];
    };

    try {
        await assert.rejects(() => createBrandTrialSubscriptionService({ brandId }), /simulated ledger failure/);
        assert.equal(trialUsed, false);
        assert.equal(subscription, null);
        assert.equal(currentBalance, 0);
        assert.equal(ledger.length, 0);

        failLedgerWrite = false;
        const [first, concurrentRetry] = await Promise.all([
            createBrandTrialSubscriptionService({ brandId }),
            createBrandTrialSubscriptionService({ brandId }),
        ]);
        assert.equal(first.subscription._id.toString(), subscriptionId.toString());
        assert.equal(concurrentRetry.subscription._id.toString(), subscriptionId.toString());
        assert.equal(ledger.length, 1);
        assert.equal(ledger[0].type, "trial_grant");
        assert.equal(ledger[0].amount, 9);
        assert.equal(ledger[0].brand.toString(), brandId.toString());
        assert.equal(currentBalance, 9);
        assert.equal(subscription.planSnapshot.monthlyCredits, 9);
        assert.equal(trialUsed, true);

        const savedStart = subscription.trialStartDate.getTime();
        const expiredEnd = new Date(Date.now() - 1000);
        subscription.trialEndDate = expiredEnd;
        await assert.rejects(() => createBrandTrialSubscriptionService({ brandId }), (error) => error.statusCode === 409);
        assert.equal(subscription.trialStartDate.getTime(), savedStart);
        assert.equal(subscription.trialEndDate.getTime(), expiredEnd.getTime());
        assert.equal(ledger.length, 1);
        assert.equal(currentBalance, 9);
    } finally {
        mongoose.startSession = originals.startSession;
        Auth.findById = originals.authFindById;
        Auth.findOneAndUpdate = originals.authFindOneAndUpdate;
        BrandProfile.findOne = originals.profileFindOne;
        BrandProfile.find = originals.profileFind;
        BrandTrialConfig.findOne = originals.configFindOne;
        Subscription.findOne = originals.subscriptionFindOne;
        Subscription.create = originals.subscriptionCreate;
        SubscriptionPayment.find = originals.paymentFind;
        BrandCreditBalance.findOneAndUpdate = originals.balanceFindOneAndUpdate;
        BrandCreditTransaction.findOne = originals.transactionFindOne;
        BrandCreditTransaction.create = originals.transactionCreate;
        SubscriptionPlan.exists = originals.planExists;
    }
});

test("Brand trial availability enforces verification, onboarding, one-time use, payment state, and expiry", async () => {
    const originals = {
        authFindById: Auth.findById, profileFindOne: BrandProfile.findOne, configFindOne: BrandTrialConfig.findOne,
        planExists: SubscriptionPlan.exists,
        subscriptionFindOne: Subscription.findOne, paymentExists: SubscriptionPayment.exists, paymentFind: SubscriptionPayment.find,
    };
    const brandId = new mongoose.Types.ObjectId();
    const activeTrial = { status: "trialing", billingCycle: "trial", trialEndDate: new Date(Date.now() + 86400000) };
    let user = { role: "brand", isVerified: true, hasUsedBrandTrial: false };
    let profile = { isOnboarded: true };
    let subscription = null;
    let pending = false;
    try {
        Auth.findById = () => ({ select: async () => user });
        BrandProfile.findOne = () => ({ select: async () => profile });
        BrandTrialConfig.findOne = async () => ({ isEnabled: true, durationDays: 9, credits: 11, title: "Brand Trial", description: "Test description", feature1: "Feature A", feature2: "Feature B", feature3: "Feature C" });
        SubscriptionPlan.exists = async () => true;
        Subscription.findOne = async () => subscription;
        SubscriptionPayment.exists = async () => pending ? { _id: new mongoose.Types.ObjectId() } : null;
        SubscriptionPayment.find = () => ({ populate: async () => [] });

        let availability = await getBrandTrialAvailabilityService(brandId);
        assert.equal(availability.eligible, true);
        assert.equal(availability.durationDays, 9);
        assert.equal(availability.credits, 11);
        assert.equal(availability.price, 0);

        profile = { isOnboarded: false };
        availability = await getBrandTrialAvailabilityService(brandId);
        assert.equal(availability.eligible, false);
        assert.match(availability.reason, /onboarding/);
        profile = { isOnboarded: true };

        user = { ...user, hasUsedBrandTrial: true };
        availability = await getBrandTrialAvailabilityService(brandId);
        assert.equal(availability.eligible, false);
        assert.match(availability.reason, /once per lifetime/);
        availability = await getBrandTrialAvailabilityService(brandId);
        assert.equal(availability.eligible, false);

        subscription = activeTrial;
        availability = await getBrandTrialAvailabilityService(brandId);
        assert.equal(availability.isTrialActive, true);

        subscription = { ...activeTrial, status: "expired", trialEndDate: new Date(Date.now() - 1000) };
        availability = await getBrandTrialAvailabilityService(brandId);
        assert.equal(availability.isTrialActive, false);
        assert.equal(availability.eligible, false);

        user = { ...user, hasUsedBrandTrial: false };
        subscription = { status: "expired", isComplimentary: false, razorpayPaymentId: null };
        pending = true;
        availability = await getBrandTrialAvailabilityService(brandId);
        assert.equal(availability.eligible, false);
        assert.match(availability.reason, /Razorpay order is still open/);
    } finally {
        Auth.findById = originals.authFindById;
        BrandProfile.findOne = originals.profileFindOne;
        BrandTrialConfig.findOne = originals.configFindOne;
        SubscriptionPlan.exists = originals.planExists;
        Subscription.findOne = originals.subscriptionFindOne;
        SubscriptionPayment.exists = originals.paymentExists;
        SubscriptionPayment.find = originals.paymentFind;
    }
});

test("valid Brand trial and active paid access require completed onboarding; expired/restricted access is denied", async () => {
    const originals = { subscriptionFindOne: Subscription.findOne, balanceFindOne: BrandCreditBalance.findOne, profileFindOne: BrandProfile.findOne };
    const brandId = new mongoose.Types.ObjectId();
    const now = Date.now();
    try {
        BrandCreditBalance.findOne = async () => ({ currentBalance: 4 });
        BrandProfile.findOne = () => ({ select: async () => ({ isOnboarded: true }) });
        for (const subscription of [
            { brand: brandId, status: "trialing", billingCycle: "trial", trialEndDate: new Date(now + 86400000), quotaState: {} },
            { brand: brandId, status: "active", billingCycle: "monthly", currentPeriodEnd: new Date(now + 86400000), quotaState: {} },
            { brand: brandId, status: "past_due", billingCycle: "monthly", currentPeriodEnd: new Date(now + 86400000), gracePeriodEnd: new Date(now + 86400000), quotaState: {} },
            { brand: brandId, status: "canceled", billingCycle: "monthly", currentPeriodEnd: new Date(now + 86400000), cancelAtPeriodEnd: false, quotaState: {} },
        ]) {
            Subscription.findOne = () => ({ populate: async () => subscription });
            const entitlement = await evaluateBrandEntitlement(brandId);
            let nextCalled = false;
            let forbiddenStatus;
            await requireBrandSubscription("access feature")(
                { user: { userId: brandId } },
                { status(value) { forbiddenStatus = value; return this; }, json() { return this; } },
                () => { nextCalled = true; }
            );
            if (subscription.billingCycle === "trial") {
                assert.equal(entitlement.hasEntitlement, true);
                assert.equal(nextCalled, true);
            } else if (subscription.status === "active" || subscription.status === "past_due") {
                assert.equal(entitlement.hasEntitlement, true);
                assert.equal(entitlement.creditBalance, 4);
                assert.equal(nextCalled, true);
            } else {
                assert.equal(entitlement.hasEntitlement, false);
                assert.equal(forbiddenStatus, 403);
                assert.equal(nextCalled, false);
            }
        }

        Subscription.findOne = () => ({ populate: async () => ({
            brand: brandId, status: "trialing", billingCycle: "trial", trialEndDate: new Date(now - 86400000), quotaState: {},
        }) });
        let forbiddenStatus;
        await requireBrandSubscription("access feature")(
            { user: { userId: brandId } },
            { status(value) { forbiddenStatus = value; return this; }, json() { return this; } },
            () => { throw new Error("expired Brand unexpectedly passed membership middleware"); }
        );
        assert.equal(forbiddenStatus, 403);

        BrandProfile.findOne = () => ({ select: async () => ({ isOnboarded: false }) });
        Subscription.findOne = () => ({ populate: async () => ({
            brand: brandId, status: "active", billingCycle: "monthly", currentPeriodEnd: new Date(now + 86400000), quotaState: {},
        }) });
        const beforeOnboarding = await evaluateBrandEntitlement(brandId);
        assert.equal(beforeOnboarding.hasEntitlement, false);
        assert.match(beforeOnboarding.reason, /Complete Brand onboarding/);
    } finally {
        Subscription.findOne = originals.subscriptionFindOne;
        BrandCreditBalance.findOne = originals.balanceFindOne;
        BrandProfile.findOne = originals.profileFindOne;
    }
});

test("Brand paid checkout uses a non-entitled placeholder and grants credits only in verified activation", async () => {
    const source = await readRepoFile("../src/modules/subscriptions/subscriptionPayment.service.js");
    assert.match(source, /if \(isBrand\)[\s\S]*?Subscription\.findOneAndUpdate/);
    assert.match(source, /status:\s*"expired"/);
    assert.match(source, /gatewayPayment\?\.status !== "captured"/);
    assert.match(source, /gatewayOrder\?\.status !== "paid"/);
    assert.match(source, /creditQuantity: monthlyCreditQuantity \* \(billingCycle === "yearly" \? 12 : 1\)/);
    assert.match(source, /idempotencyKey: `brand_sub_grant_\$\{currentPayment\._id\}`/);
    assert.doesNotMatch(source, /createBrandTrialSubscriptionService/);
    const plansUi = await readRepoFile("../../frontend/components/brand/subscription/BrandPlansCheckout.jsx");
    assert.match(plansUi, /axiosInstance\.get\("\/subscriptions\/brand\/trial-config"\)/);
    assert.match(plansUi, /axiosInstance\.post\("\/subscriptions\/brand\/trial"\)/);
    assert.match(plansUi, /trialConfig\.durationDays/);
    assert.match(plansUi, /trialConfig\.credits/);
    assert.match(plansUi, /plans\.map\(\(plan\)/);
    const publicPricing = await readRepoFile("../../frontend/components/Public/Pricing/PricingPlans.jsx");
    assert.doesNotMatch(publicPricing, /Start 5-Day Free Trial|5-DAY FREE TRIAL ELIGIBLE/);
});

test("Brand checkout creates an expired placeholder when the Brand has no subscription", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    const originals = {
        planFindById: SubscriptionPlan.findById,
        authFindById: Auth.findById,
        brandProfileFindOne: BrandProfile.findOne,
        subscriptionFindOne: Subscription.findOne,
        subscriptionFindOneAndUpdate: Subscription.findOneAndUpdate,
        subscriptionUpdateOne: Subscription.updateOne,
        paymentFind: SubscriptionPayment.find,
        paymentFindOne: SubscriptionPayment.findOne,
        paymentCreate: SubscriptionPayment.create,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET,
    };
    let placeholder;
    let createdPayment;
    try {
        process.env.RAZORPAY_KEY_ID = "test_brand_key";
        process.env.RAZORPAY_KEY_SECRET = "test_brand_secret";
        SubscriptionPlan.findById = async () => ({
            _id: planId, name: "Brand Plus", slug: "brand-plus", version: 3,
            targetRole: "brand", isActive: true, priceMonthly: 500, priceYearly: 5000,
            currency: "INR", monthlyCredits: 20, features: [],
        });
        Auth.findById = () => ({ select: async () => ({ _id: brandId, role: "brand", name: "Brand", email: "brand@example.test" }) });
        BrandProfile.findOne = () => ({ select: async () => ({ isOnboarded: true }) });
        Subscription.findOne = async () => null;
        SubscriptionPayment.find = () => ({ populate: async () => [] });
        SubscriptionPayment.findOne = () => ({ lean: async () => null });
        Subscription.findOneAndUpdate = async (_filter, update) => {
            if (_filter._id) return placeholder;
            placeholder = { _id: subscriptionId, ...update.$setOnInsert };
            return placeholder;
        };
        Subscription.updateOne = async () => ({ modifiedCount: 1 });
        Razorpay.prototype.addResources = function () {
            this.orders = { create: async (options) => ({ id: "order_brand_1", ...options }) };
        };
        SubscriptionPayment.create = async (document) => {
            createdPayment = { _id: new mongoose.Types.ObjectId(), ...document };
            return createdPayment;
        };
        SubscriptionPayment.updateOne = async () => ({ modifiedCount: 1 });

        const result = await createSubscriptionOrderService({ userId: brandId, planId, billingCycle: "monthly" });
        assert.equal(placeholder.status, "expired");
        assert.equal(placeholder.billingCycle, "monthly");
        assert.equal(placeholder.planSnapshot.monthlyCredits, 20);
        assert.equal(placeholder.currentPeriodEnd.getTime(), placeholder.currentPeriodStart.getTime());
        assert.equal(createdPayment.subscription.toString(), subscriptionId.toString());
        assert.equal(result.orderId, "order_brand_1");
        assert.equal(result.plan.monthlyCredits, 20);
    } finally {
        SubscriptionPlan.findById = originals.planFindById;
        Auth.findById = originals.authFindById;
        BrandProfile.findOne = originals.brandProfileFindOne;
        Subscription.findOne = originals.subscriptionFindOne;
        Subscription.findOneAndUpdate = originals.subscriptionFindOneAndUpdate;
        Subscription.updateOne = originals.subscriptionUpdateOne;
        SubscriptionPayment.find = originals.paymentFind;
        SubscriptionPayment.findOne = originals.paymentFindOne;
        SubscriptionPayment.create = originals.paymentCreate;
        SubscriptionPayment.updateOne = originals.paymentUpdateOne;
        Razorpay.prototype.addResources = originals.addResources;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});

test("failed Brand payment cannot activate the placeholder or grant wallet credits", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    const orderId = "order_brand_failed";
    const paymentId = "payment_brand_failed";
    const originals = {
        paymentFindOne: SubscriptionPayment.findOne,
        balanceFindOneAndUpdate: BrandCreditBalance.findOneAndUpdate,
        transactionCreate: BrandCreditTransaction.create,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET,
    };
    const payment = {
        _id: new mongoose.Types.ObjectId(),
        amount: 500,
        currency: "INR",
        billingCycle: "monthly",
        subscriber: brandId,
        brand: brandId,
        subscriberRole: "brand",
        subscription: subscriptionId,
        plan: { _id: new mongoose.Types.ObjectId(), targetRole: "brand", monthlyCredits: 10 },
        status: "pending",
        razorpayOrderId: orderId,
    };
    const placeholder = { _id: subscriptionId, status: "expired", billingCycle: "monthly" };
    let grantCount = 0;
    try {
        process.env.RAZORPAY_KEY_ID = "test_brand_key";
        process.env.RAZORPAY_KEY_SECRET = "test_brand_secret";
        SubscriptionPayment.findOne = () => ({ populate: async () => payment });
        BrandCreditBalance.findOneAndUpdate = async (...args) => { grantCount++; return originals.balanceFindOneAndUpdate(...args); };
        BrandCreditTransaction.create = async (...args) => { grantCount++; return originals.transactionCreate(...args); };
        Razorpay.prototype.addResources = function () {
            this.payments = { fetch: async () => ({ id: paymentId, order_id: orderId, status: "failed", captured: false, amount: 50000, currency: "INR" }) };
            this.orders = { fetch: async () => ({ id: orderId, status: "paid", amount: 50000, currency: "INR", notes: { subscriberId: brandId.toString(), brandId: brandId.toString(), subscriberRole: "brand", planId: payment.plan._id?.toString(), billingCycle: "monthly" } }) };
        };
        const signature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");
        await assert.rejects(() => verifySubscriptionPaymentService({
            userId: brandId,
            razorpay_order_id: orderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: signature,
        }), (error) => error.statusCode === 409 && /do not match the subscription order/.test(error.message));
        assert.equal(payment.status, "pending");
        assert.equal(placeholder.status, "expired");
        assert.equal(grantCount, 0);
    } finally {
        SubscriptionPayment.findOne = originals.paymentFindOne;
        BrandCreditBalance.findOneAndUpdate = originals.balanceFindOneAndUpdate;
        BrandCreditTransaction.create = originals.transactionCreate;
        Razorpay.prototype.addResources = originals.addResources;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});
