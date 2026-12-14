import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Auth from "../src/modules/auth/auth.model.js";
import AuditLog from "../src/modules/admin/audit/audit.model.js";
import BrandProfile from "../src/modules/brand/profile/profile.model.js";
import ContactUnlock from "../src/modules/subscriptions/contactUnlock.model.js";
import CreatorProfile from "../src/modules/creator/profile/profile.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import CreatorCreditBalance from "../src/modules/subscriptions/creatorCreditBalance.model.js";
import CreditTransaction from "../src/modules/subscriptions/creditTransaction.model.js";
import BrandCreditBalance from "../src/modules/subscriptions/brandCreditBalance.model.js";
import BrandCreditTransaction from "../src/modules/subscriptions/brandCreditTransaction.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import SubscriptionPlan from "../src/modules/subscriptions/plan.model.js";
import Notification from "../src/modules/notifications/notification.model.js";
import {
    adjustCreatorCreditsAdminService,
    updateSubscriptionPlanAdminService,
    grantComplimentarySubscriptionService,
    extendTrialAdminService,
    getAllSubscribersAdminService,
    getSubscriberDetailAdminService
} from "../src/modules/subscriptions/adminSubscription.service.js";

const withAdminCreditMocks = async (run) => {
    const originals = {
        startSession: mongoose.startSession,
        authFindById: Auth.findById,
        balanceFindOne: CreatorCreditBalance.findOne,
        balanceFindOneAndUpdate: CreatorCreditBalance.findOneAndUpdate,
        auditCreate: AuditLog.create,
        auditFindById: AuditLog.findById,
        transactionFindOne: CreditTransaction.findOne,
        transactionCreate: CreditTransaction.create
    };
    const transactions = new Map();
    const audits = new Map();
    const creatorId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();
    let balance = null;

    mongoose.startSession = async () => ({
        withTransaction: async (callback) => callback(),
        endSession: async () => {}
    });
    Auth.findById = async () => ({ _id: creatorId, role: "creator" });
    CreditTransaction.findOne = (query) => ({ session: async () => transactions.get(query.idempotencyKey) || null });
    CreditTransaction.create = async ([record]) => {
        const saved = { ...record, _id: new mongoose.Types.ObjectId() };
        transactions.set(saved.idempotencyKey, saved);
        return [saved];
    };
    AuditLog.create = async ([record]) => {
        const saved = { ...record, _id: new mongoose.Types.ObjectId() };
        audits.set(saved._id.toString(), saved);
        return [saved];
    };
    AuditLog.findById = (id) => ({ session: async () => audits.get(id.toString()) || null });
    CreatorCreditBalance.findOne = () => ({ session: async () => balance });
    CreatorCreditBalance.findOneAndUpdate = async (_filter, update) => {
        const increment = update.$inc;
        const bucket = update.$push.buckets;
        balance ||= { _id: new mongoose.Types.ObjectId(), creator: creatorId, currentBalance: 0, lifetimeIssued: 0, buckets: [] };
        balance.currentBalance += increment.currentBalance;
        balance.lifetimeIssued += increment.lifetimeIssued;
        balance.buckets.push({ ...bucket, _id: new mongoose.Types.ObjectId() });
        return balance;
    };

    try {
        await run({ creatorId, adminId, transactions, audits, getBalance: () => balance, setBalance: (value) => { balance = value; } });
    } finally {
        mongoose.startSession = originals.startSession;
        Auth.findById = originals.authFindById;
        CreatorCreditBalance.findOne = originals.balanceFindOne;
        CreatorCreditBalance.findOneAndUpdate = originals.balanceFindOneAndUpdate;
        AuditLog.create = originals.auditCreate;
        AuditLog.findById = originals.auditFindById;
        CreditTransaction.findOne = originals.transactionFindOne;
        CreditTransaction.create = originals.transactionCreate;
    }
};

test("admin positive credit adjustment creates a spendable bucket and is idempotent", async () => {
    await withAdminCreditMocks(async ({ creatorId, adminId, transactions, getBalance }) => {
        const args = { creatorId, amount: 4, reason: "Support credit", idempotencyKey: "positive-1" };
        const first = await adjustCreatorCreditsAdminService(adminId, args);
        const replay = await adjustCreatorCreditsAdminService(adminId, args);

        assert.equal(first.creditBalance.currentBalance, 4);
        assert.equal(first.creditBalance.lifetimeIssued, 4);
        assert.equal(first.creditBalance.buckets.length, 1);
        assert.equal(first.creditBalance.buckets[0].remainingCredits, 4);
        assert.equal(first.transaction.amount, 4);
        assert.equal(replay.alreadyProcessed, true);
        assert.equal(getBalance().currentBalance, 4);
        assert.equal(transactions.size, 1);
    });
});

test("admin negative adjustment deducts eligible buckets FIFO without changing grant history", async () => {
    await withAdminCreditMocks(async ({ creatorId, adminId, getBalance, setBalance }) => {
        const now = Date.now();
        const firstBucketId = new mongoose.Types.ObjectId();
        const secondBucketId = new mongoose.Types.ObjectId();
        const balance = {
            _id: new mongoose.Types.ObjectId(),
            creator: creatorId,
            currentBalance: 5,
            buckets: [
                { _id: firstBucketId, status: "active", grantedCredits: 3, usedCredits: 0, remainingCredits: 3, expiresAt: new Date(now + 1000) },
                { _id: secondBucketId, status: "active", grantedCredits: 2, usedCredits: 0, remainingCredits: 2, expiresAt: new Date(now + 5000) }
            ],
            markModified() {},
            async save() { return this; }
        };
        setBalance(balance);

        const result = await adjustCreatorCreditsAdminService(adminId, {
            creatorId,
            amount: -4,
            reason: "Correct mistaken allocation",
            idempotencyKey: "negative-1"
        });

        assert.equal(result.creditBalance.currentBalance, 1);
        assert.equal(result.creditBalance.buckets[0].remainingCredits, 0);
        assert.equal(result.creditBalance.buckets[0].status, "exhausted");
        assert.equal(result.creditBalance.buckets[0].grantedCredits, 3);
        assert.equal(result.creditBalance.buckets[1].remainingCredits, 1);
        assert.equal(result.transaction.amount, -4);
    });
});

test("Creator complimentary grant is transactional and retries do not grant credits twice", async () => {
    const originals = {
        startSession: mongoose.startSession,
        authFindById: Auth.findById,
        planFindById: SubscriptionPlan.findById,
        subscriptionFindOne: Subscription.findOne,
        subscriptionFindById: Subscription.findById,
        subscriptionCreate: Subscription.create,
        balanceFindOneAndUpdate: CreatorCreditBalance.findOneAndUpdate,
        auditFindOne: AuditLog.findOne,
        auditCreate: AuditLog.create,
        transactionFindOne: CreditTransaction.findOne,
        transactionCreate: CreditTransaction.create
    };
    const creatorId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    const plan = { _id: planId, targetRole: "creator", name: "Test Creator", slug: "test-creator", monthlyApplicationCredits: 5, features: [] };
    const auditByKey = new Map();
    const transactionByKey = new Map();
    let subscription = null;
    let subscriptionCreates = 0;
    let currentBalance = 0;

    mongoose.startSession = async () => ({ withTransaction: async (callback) => callback(), endSession: async () => {} });
    Auth.findById = async () => ({ _id: creatorId, role: "creator" });
    SubscriptionPlan.findById = async () => plan;
    Subscription.findOne = () => ({ session: async () => subscription });
    Subscription.findById = () => ({ session: async () => subscription });
    Subscription.create = async ([doc]) => {
        subscriptionCreates++;
        subscription = { ...doc, _id: subscriptionId, toObject() { return { ...this }; }, async save() { return this; } };
        return [subscription];
    };
    CreatorCreditBalance.findOneAndUpdate = async (_filter, update) => {
        currentBalance += update.$inc.currentBalance;
        return { creator: creatorId, currentBalance, buckets: [update.$push.buckets] };
    };
    AuditLog.findOne = (query) => ({ session: async () => auditByKey.get(query["metadata.idempotencyKey"]) || null });
    AuditLog.create = async ([record]) => {
        const saved = { ...record, _id: new mongoose.Types.ObjectId() };
        auditByKey.set(saved.metadata.idempotencyKey, saved);
        return [saved];
    };
    CreditTransaction.findOne = (query) => ({ session: async () => transactionByKey.get(query.idempotencyKey) || null });
    CreditTransaction.create = async ([record]) => {
        const saved = { ...record, _id: new mongoose.Types.ObjectId() };
        transactionByKey.set(saved.idempotencyKey, saved);
        return [saved];
    };

    try {
        const args = { creatorId, subscriberRole: "creator", planId, durationDays: 30, reason: "Creator support grant", idempotencyKey: "complimentary-1" };
        const first = await grantComplimentarySubscriptionService(adminId, args);
        const retry = await grantComplimentarySubscriptionService(adminId, args);
        assert.equal(first.status, "active");
        assert.equal(retry._id.toString(), subscriptionId.toString());
        assert.equal(currentBalance, 5);
        assert.equal(subscriptionCreates, 1);
        assert.equal(transactionByKey.size, 1);
        assert.equal(auditByKey.size, 1);
    } finally {
        mongoose.startSession = originals.startSession;
        Auth.findById = originals.authFindById;
        SubscriptionPlan.findById = originals.planFindById;
        Subscription.findOne = originals.subscriptionFindOne;
        Subscription.findById = originals.subscriptionFindById;
        Subscription.create = originals.subscriptionCreate;
        CreatorCreditBalance.findOneAndUpdate = originals.balanceFindOneAndUpdate;
        AuditLog.findOne = originals.auditFindOne;
        AuditLog.create = originals.auditCreate;
        CreditTransaction.findOne = originals.transactionFindOne;
        CreditTransaction.create = originals.transactionCreate;
    }
});

test("trial extension accepts only valid unexpired Brand and Creator trials", async () => {
    const originals = { authFindById: Auth.findById, subFindOne: Subscription.findOne, auditCreate: AuditLog.create };
    const brandId = new mongoose.Types.ObjectId();
    const creatorId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();
    const future = new Date(Date.now() + 60_000);
    const past = new Date(Date.now() - 60_000);
    const makeTrial = () => ({
        status: "trialing", billingCycle: "trial", trialStartDate: past, trialEndDate: future, currentPeriodEnd: future,
        async save() { return this; }
    });
    let subscription;
    Auth.findById = async (id) => ({ role: id.toString() === creatorId.toString() ? "creator" : "brand" });
    Subscription.findOne = async (query) => {
        assert.ok(query.subscriberRole === "creator" ? query.subscriber.toString() === creatorId.toString() : query.brand.toString() === brandId.toString());
        return subscription;
    };
    AuditLog.create = async () => ({});
    try {
        for (const [role, id] of [["brand", brandId], ["creator", creatorId]]) {
            subscription = makeTrial();
            const result = await extendTrialAdminService(adminId, { subscriberRole: role, subscriberId: id, extraDays: 3, reason: "Eligible trial extension" });
            assert.equal(result.status, "trialing");
            assert.equal(result.billingCycle, "trial");
            assert.equal(result.trialEndDate.getTime(), future.getTime() + 3 * 86400000);
            assert.equal(result.currentPeriodEnd.getTime(), result.trialEndDate.getTime());
        }

        subscription = { ...makeTrial(), status: "active", billingCycle: "monthly", trialStartDate: null, trialEndDate: null };
        const paidBefore = { ...subscription };
        await assert.rejects(
            () => extendTrialAdminService(adminId, { creatorId, subscriberRole: "creator", extraDays: 3, reason: "Paid plan" }),
            (error) => error.statusCode === 400 && /active, unexpired trial/.test(error.message)
        );
        assert.equal(subscription.status, paidBefore.status);
        assert.equal(subscription.currentPeriodEnd, paidBefore.currentPeriodEnd);

        subscription = { ...makeTrial(), trialEndDate: past, currentPeriodEnd: past };
        await assert.rejects(
            () => extendTrialAdminService(adminId, { creatorId, subscriberRole: "creator", extraDays: 3, reason: "Expired trial" }),
            (error) => error.statusCode === 400 && /active, unexpired trial/.test(error.message)
        );
    } finally {
        Auth.findById = originals.authFindById;
        Subscription.findOne = originals.subFindOne;
        AuditLog.create = originals.auditCreate;
    }
});

test("admin subscriber identity validation rejects missing, conflicting, and role-mismatched identities", async () => {
    const originals = { authFindById: Auth.findById, subFindOne: Subscription.findOne, auditCreate: AuditLog.create };
    const creatorId = new mongoose.Types.ObjectId();
    const brandId = new mongoose.Types.ObjectId();
    Auth.findById = async (id) => ({ role: id.toString() === creatorId.toString() ? "creator" : "brand" });
    Subscription.findOne = async () => ({
        status: "trialing", billingCycle: "trial", trialStartDate: new Date(Date.now() - 60_000),
        trialEndDate: new Date(Date.now() + 60_000), currentPeriodEnd: new Date(Date.now() + 60_000),
        async save() { return this; }
    });
    AuditLog.create = async () => ({});
    try {
        await assert.rejects(() => extendTrialAdminService(new mongoose.Types.ObjectId(), { reason: "x" }), (e) => e.statusCode === 400);
        await assert.rejects(() => extendTrialAdminService(new mongoose.Types.ObjectId(), { creatorId, brandId, subscriberRole: "creator", reason: "x" }), (e) => e.statusCode === 400);
        await assert.rejects(() => extendTrialAdminService(new mongoose.Types.ObjectId(), { creatorId, subscriberRole: "brand", reason: "x" }), (e) => e.statusCode === 400);
        await assert.rejects(() => extendTrialAdminService(new mongoose.Types.ObjectId(), { creatorId, subscriberId: brandId, subscriberRole: "creator", reason: "x" }), (e) => e.statusCode === 400);

        await extendTrialAdminService(new mongoose.Types.ObjectId(), { creatorId, subscriberRole: "creator", reason: "Valid creator identity" });
        await extendTrialAdminService(new mongoose.Types.ObjectId(), { brandId, reason: "Legacy valid brand identity" });
    } finally {
        Auth.findById = originals.authFindById;
        Subscription.findOne = originals.subFindOne;
        AuditLog.create = originals.auditCreate;
    }
});

test("Brand complimentary grants require a Brand plan while valid Brand activation remains available", async () => {
    const originals = {
        startSession: mongoose.startSession,
        authFindById: Auth.findById,
        planFindById: SubscriptionPlan.findById,
        subFindOne: Subscription.findOne,
        subCreate: Subscription.create,
        auditCreate: AuditLog.create,
        notificationFindOne: Notification.findOne,
        notificationCreate: Notification.create,
        brandBalanceFindOneAndUpdate: BrandCreditBalance.findOneAndUpdate,
        brandTransactionFindOne: BrandCreditTransaction.findOne,
        brandTransactionCreate: BrandCreditTransaction.create
    };
    const brandId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    let plan = { _id: planId, targetRole: "brand", name: "Brand Plan", slug: "brand-plan", monthlyCredits: 5, features: [] };
    const createdSubscriptions = [];
    const grantTransactions = new Map();
    let walletBalance = 0;
    mongoose.startSession = async () => ({ inTransaction: () => true, withTransaction: async (callback) => callback(), endSession: async () => {} });
    Auth.findById = async () => ({ _id: brandId, role: "brand" });
    SubscriptionPlan.findById = async () => plan;
    Subscription.findOne = (query) => ({ session: async () => {
        assert.equal(query.brand.toString(), brandId.toString());
        return null;
    } });
    Subscription.create = async ([doc]) => {
        createdSubscriptions.push(doc);
        const result = { ...doc, _id: new mongoose.Types.ObjectId(), toObject() { return { ...this }; }, async save() { return this; } };
        createdSubscriptions[createdSubscriptions.length - 1] = result;
        return [result];
    };
    BrandCreditTransaction.findOne = ({ idempotencyKey }) => ({ session: async () => grantTransactions.get(idempotencyKey) || null });
    BrandCreditTransaction.create = async ([record]) => {
        const saved = { ...record, _id: new mongoose.Types.ObjectId() };
        grantTransactions.set(saved.idempotencyKey, saved);
        return [saved];
    };
    BrandCreditBalance.findOneAndUpdate = async (_filter, update) => {
        walletBalance += update.$inc.currentBalance;
        return { currentBalance: walletBalance };
    };
    AuditLog.create = async ([record]) => [record];
    Notification.findOne = async () => null;
    Notification.create = async (doc) => ({ ...doc, sender: null, toObject() { return { ...this }; } });
    try {
        const result = await grantComplimentarySubscriptionService(adminId, { brandId, planId, reason: "Brand grant", idempotencyKey: "brand-grant-one" });
        assert.equal(result.brand.toString(), brandId.toString());
        assert.equal(result.status, "active");

        const subscriberIdResult = await grantComplimentarySubscriptionService(adminId, {
            subscriberRole: "brand",
            subscriberId: brandId,
            planId,
            reason: "Brand grant through role identity",
            idempotencyKey: "brand-grant-two"
        });
        assert.equal(subscriberIdResult.brand.toString(), brandId.toString());
        assert.equal(createdSubscriptions[1].brand.toString(), brandId.toString());

        plan = { ...plan, targetRole: "creator" };
        await assert.rejects(
            () => grantComplimentarySubscriptionService(adminId, { brandId, planId, reason: "Wrong-role plan", idempotencyKey: "brand-grant-wrong-plan" }),
            (error) => error.statusCode === 404 && /Brand subscription plan/.test(error.message)
        );
    } finally {
        mongoose.startSession = originals.startSession;
        Auth.findById = originals.authFindById;
        SubscriptionPlan.findById = originals.planFindById;
        Subscription.findOne = originals.subFindOne;
        Subscription.create = originals.subCreate;
        AuditLog.create = originals.auditCreate;
        Notification.findOne = originals.notificationFindOne;
        Notification.create = originals.notificationCreate;
        BrandCreditBalance.findOneAndUpdate = originals.brandBalanceFindOneAndUpdate;
        BrandCreditTransaction.findOne = originals.brandTransactionFindOne;
        BrandCreditTransaction.create = originals.brandTransactionCreate;
    }
});

test("admin subscriber listing preserves Brand response and adds Creator identity, profile, balance, filters, and pagination", async () => {
    const originalAggregate = Subscription.aggregate;
    const brandUserId = new mongoose.Types.ObjectId();
    const creatorUserId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    let pipeline;
    let includeCreatorProfileImage = true;

    Subscription.aggregate = async (value) => {
        pipeline = value;
        const creator = value[0].$match.subscriberRole === "creator";
        return [{
            data: [{
                _id: subscriptionId,
                subscriberRole: creator ? "creator" : "brand",
                status: "active",
                billingCycle: creator ? "yearly" : "monthly",
                currentPeriodEnd: new Date("2027-01-01T00:00:00.000Z"),
                quotaState: {},
                planSnapshot: {},
                brandUser: {
                    _id: creator ? creatorUserId : brandUserId,
                    name: creator ? "Creator Name" : "Brand Auth Name",
                    email: "member@example.test",
                    avatar: "auth-avatar.png"
                },
                brandProfile: creator
                    ? { ...(includeCreatorProfileImage ? { profileImage: "creator-profile.png" } : {}), title: "Video Creator", category: "Video", location: "Delhi", bio: "Creator bio" }
                    : { logo: "brand-logo.png", companyName: "Brand Company", website: "brand.example" },
                creatorBalance: creator ? { currentBalance: 27 } : undefined
            }],
            totalCount: [{ count: 12 }]
        }];
    };

    try {
        const creatorResult = await getAllSubscribersAdminService({
            subscriberRole: "creator", search: "Video", page: 2, limit: 5, sortBy: "oldest"
        });
        const creator = creatorResult.subscribers[0];
        assert.equal(creator.subscriber.id.toString(), creatorUserId.toString());
        assert.equal(creator.subscriber.role, "creator");
        assert.equal(creator.subscriber.avatar, "creator-profile.png");
        assert.deepEqual(creator.subscriber.profile, { title: "Video Creator", category: "Video", location: "Delhi", bio: "Creator bio" });
        assert.equal(creator.creditBalance.currentBalance, 27);
        assert.equal(creatorResult.pagination.page, 2);
        assert.equal(creatorResult.pagination.totalPages, 3);
        assert.equal(pipeline[0].$match.subscriberRole, "creator");
        assert.equal(pipeline.find((stage) => stage.$sort)?.$sort.createdAt, 1);
        assert.deepEqual(pipeline.find((stage) => stage.$facet)?.$facet.data, [{ $skip: 5 }, { $limit: 5 }]);
        const creatorSearch = pipeline.find((stage) => stage.$match?.$or)?.$match.$or;
        assert.ok(creatorSearch.some((entry) => entry["brandProfile.title"]));
        assert.ok(creatorSearch.some((entry) => entry["brandProfile.category"]));

        includeCreatorProfileImage = false;
        const creatorAvatarFallback = await getAllSubscribersAdminService({ subscriberRole: "creator" });
        assert.equal(creatorAvatarFallback.subscribers[0].subscriber.avatar, "auth-avatar.png");

        const brandResult = await getAllSubscribersAdminService({ subscriberRole: "brand" });
        const brand = brandResult.subscribers[0];
        assert.deepEqual(brand.brand, {
            _id: brandUserId,
            name: "Brand Auth Name",
            email: "member@example.test",
            avatar: "auth-avatar.png",
            logo: "brand-logo.png",
            companyName: "Brand Company",
            website: "brand.example"
        });
        assert.equal(brand.subscriber.id.toString(), brandUserId.toString());
        assert.equal(brand.subscriber.avatar, "brand-logo.png");
        assert.deepEqual(brand.creditBalance, { currentBalance: 0, lifetimeIssued: 0, lifetimeConsumed: 0, lifetimeExpired: 0 });
    } finally {
        Subscription.aggregate = originalAggregate;
    }
});


test("Creator dossier returns role-scoped profile, recent payments, credits, transactions, and adjustment audits", async () => {
    const originals = {
        subscriptionFindById: Subscription.findById,
        authFindById: Auth.findById,
        creatorProfileFindOne: CreatorProfile.findOne,
        paymentFind: SubscriptionPayment.find,
        balanceFindOne: CreatorCreditBalance.findOne,
        transactionFind: CreditTransaction.find,
        auditFind: AuditLog.find
    };
    const creatorId = new mongoose.Types.ObjectId();
    const brandId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    const subscription = { _id: subscriptionId, subscriber: creatorId, brand: brandId, subscriberRole: "creator", planSnapshot: { name: "Creator Plus" } };
    const creatorUser = { _id: creatorId, name: "Creator Name", email: "creator@example.test", role: "creator", avatar: "auth.png" };
    const creatorProfile = { user: creatorId, profileImage: "profile.png", title: "Video Creator", category: "Video", location: "Delhi", bio: "Profile bio", socialLinks: { instagram: "creator.example" } };
    const payments = [{ _id: new mongoose.Types.ObjectId(), amount: 499, currency: "INR", status: "captured", razorpayOrderId: "order-1", razorpayPaymentId: "payment-1" }];
    const creditBalance = { creator: creatorId, currentBalance: 12, lifetimeIssued: 20, lifetimeConsumed: 8, buckets: [{ grantedCredits: 20, usedCredits: 8, remainingCredits: 12, expiresAt: new Date("2027-01-01T00:00:00.000Z") }] };
    const creditTransactions = [{ _id: new mongoose.Types.ObjectId(), type: "subscription_grant", amount: 20, balanceAfter: 20, reason: "Plan grant" }];
    const auditLogs = [
        { _id: new mongoose.Types.ObjectId(), action: "SUBSCRIPTION_SUSPEND", reason: "Policy review" },
        { _id: new mongoose.Types.ObjectId(), action: "CREATOR_CREDITS_ADJUST", reason: "Support adjustment" }
    ];
    let queriedAuthId;
    let auditQuery;

    Subscription.findById = (id) => {
        assert.equal(id.toString(), subscriptionId.toString());
        return { populate: async (field) => { assert.equal(field, "plan"); return subscription; } };
    };
    Auth.findById = (id) => {
        queriedAuthId = id;
        return { select: async (fields) => {
            assert.equal(fields, "name email role avatar isVerified createdAt");
            return creatorUser;
        } };
    };
    CreatorProfile.findOne = async (query) => {
        assert.equal(query.user.toString(), creatorId.toString());
        return creatorProfile;
    };
    SubscriptionPayment.find = (query) => {
        assert.equal(query.subscriber.toString(), creatorId.toString());
        assert.equal(query.subscriberRole, "creator");
        return {
            populate() { return this; },
            sort() { return this; },
            limit(value) { assert.equal(value, 10); return Promise.resolve(payments); }
        };
    };
    CreatorCreditBalance.findOne = async (query) => {
        assert.equal(query.creator.toString(), creatorId.toString());
        return creditBalance;
    };
    CreditTransaction.find = (query) => {
        assert.equal(query.creator.toString(), creatorId.toString());
        return {
            sort() { return this; },
            limit(value) { assert.equal(value, 20); return Promise.resolve(creditTransactions); }
        };
    };
    AuditLog.find = (query) => {
        auditQuery = query;
        return {
            populate() { return this; },
            sort() { return Promise.resolve(auditLogs); }
        };
    };

    try {
        const result = await getSubscriberDetailAdminService(subscriptionId);
        assert.equal(queriedAuthId.toString(), creatorId.toString());
        assert.equal(result.subscription, subscription);
        assert.deepEqual(result.creator, { user: creatorUser, profile: creatorProfile });
        assert.deepEqual(result.payments, payments);
        assert.equal(result.creditBalance, creditBalance);
        assert.deepEqual(result.creditTransactions, creditTransactions);
        assert.deepEqual(result.auditLogs, auditLogs);
        assert.equal(auditQuery.targetType, "subscription");
        assert.equal(auditQuery.$or[0].targetId.toString(), subscriptionId.toString());
        assert.equal(auditQuery.$or[1].action, "CREATOR_CREDITS_ADJUST");
        assert.equal(auditQuery.$or[1]["metadata.creatorId"], creatorId.toString());
        assert.equal(new Set(result.auditLogs.map((log) => log._id.toString())).size, result.auditLogs.length);
    } finally {
        Subscription.findById = originals.subscriptionFindById;
        Auth.findById = originals.authFindById;
        CreatorProfile.findOne = originals.creatorProfileFindOne;
        SubscriptionPayment.find = originals.paymentFind;
        CreatorCreditBalance.findOne = originals.balanceFindOne;
        CreditTransaction.find = originals.transactionFind;
        AuditLog.find = originals.auditFind;
    }
});

test("Creator dossier rejects role mismatch and never falls back to a Brand ID", async () => {
    const originals = {
        subscriptionFindById: Subscription.findById,
        authFindById: Auth.findById,
        creatorProfileFindOne: CreatorProfile.findOne
    };
    const creatorId = new mongoose.Types.ObjectId();
    const brandId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    let subscription = { _id: subscriptionId, subscriber: creatorId, brand: brandId, subscriberRole: "creator" };
    let authLookupCount = 0;
    let profileLookupCount = 0;

    Subscription.findById = () => ({ populate: async () => subscription });
    Auth.findById = (id) => {
        authLookupCount++;
        assert.equal(id.toString(), creatorId.toString());
        return { select: async () => ({ _id: brandId, role: "brand" }) };
    };
    CreatorProfile.findOne = async () => {
        profileLookupCount++;
        return null;
    };

    try {
        await assert.rejects(
            () => getSubscriberDetailAdminService(subscriptionId),
            (error) => error.statusCode === 404 && /Creator subscriber not found/.test(error.message)
        );
        assert.equal(authLookupCount, 1);
        assert.equal(profileLookupCount, 0);

        subscription = { ...subscription, subscriber: null };
        await assert.rejects(
            () => getSubscriberDetailAdminService(subscriptionId),
            (error) => error.statusCode === 404 && /Creator subscriber not found/.test(error.message)
        );
        assert.equal(authLookupCount, 1);
        assert.equal(profileLookupCount, 0);
    } finally {
        Subscription.findById = originals.subscriptionFindById;
        Auth.findById = originals.authFindById;
        CreatorProfile.findOne = originals.creatorProfileFindOne;
    }
});

test("Brand dossier response keeps its existing fields and queries", async () => {
    const originals = {
        subscriptionFindById: Subscription.findById,
        authFindById: Auth.findById,
        brandProfileFindOne: BrandProfile.findOne,
        paymentFind: SubscriptionPayment.find,
        unlockFind: ContactUnlock.find,
        auditFind: AuditLog.find,
        brandBalanceFindOne: BrandCreditBalance.findOne,
        brandTransactionFind: BrandCreditTransaction.find
    };
    const brandId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    const subscription = { _id: subscriptionId, brand: brandId, subscriberRole: "brand", planSnapshot: { name: "Brand Pro" } };
    const brandUser = { _id: brandId, name: "Brand Auth", email: "brand@example.test", role: "brand", avatar: "brand-avatar.png" };
    const brandProfile = { user: brandId, companyName: "Brand Company", logo: "brand-logo.png" };
    const payments = [{ _id: new mongoose.Types.ObjectId(), amount: 999, status: "captured" }];
    const unlocks = [{ _id: new mongoose.Types.ObjectId(), creator: new mongoose.Types.ObjectId() }];
    const auditLogs = [{ _id: new mongoose.Types.ObjectId(), action: "SUBSCRIPTION_CANCEL_IMMEDIATE" }];
    const brandCreditBalance = { brand: brandId, currentBalance: 14, lifetimeIssued: 20, lifetimeConsumed: 4, lifetimeExpired: 2, buckets: [] };
    const brandCreditTransactions = [{ _id: new mongoose.Types.ObjectId(), amount: 14 }];

    Subscription.findById = () => ({ populate: async () => subscription });
    Auth.findById = (id) => {
        assert.equal(id.toString(), brandId.toString());
        return { select: async () => brandUser };
    };
    BrandProfile.findOne = async (query) => {
        assert.equal(query.user.toString(), brandId.toString());
        return brandProfile;
    };
    SubscriptionPayment.find = (query) => {
        assert.equal(query.brand.toString(), brandId.toString());
        return {
            populate() { return this; },
            sort() { return this; },
            limit(value) { assert.equal(value, 10); return Promise.resolve(payments); }
        };
    };
    ContactUnlock.find = (query) => {
        assert.equal(query.brand.toString(), brandId.toString());
        return {
            populate(...args) { assert.deepEqual(args, ["creator", "name email"]); return this; },
            sort() { return this; },
            limit(value) { assert.equal(value, 15); return Promise.resolve(unlocks); }
        };
    };
    AuditLog.find = (query) => {
        assert.equal(query.targetType, "subscription");
        assert.equal(query.targetId.toString(), subscriptionId.toString());
        return {
            populate(...args) { assert.deepEqual(args, ["admin", "name email"]); return this; },
            sort() { return Promise.resolve(auditLogs); }
        };
    };
    BrandCreditBalance.findOne = (query) => ({
        lean: async () => {
            assert.equal(query.brand.toString(), brandId.toString());
            return brandCreditBalance;
        }
    });
    BrandCreditTransaction.find = (query) => {
        assert.equal(query.brand.toString(), brandId.toString());
        return {
            sort() { return this; },
            limit(value) { assert.equal(value, 20); return { lean: async () => brandCreditTransactions }; }
        };
    };

    try {
        const result = await getSubscriberDetailAdminService(subscriptionId);
        assert.deepEqual(Object.keys(result).sort(), ["auditLogs", "brand", "creditBalance", "creditTransactions", "payments", "subscription", "trialRemainingDays", "unlocks"]);
        assert.deepEqual(result.brand, { user: brandUser, profile: brandProfile });
        assert.equal(result.subscription, subscription);
        assert.deepEqual(result.payments, payments);
        assert.deepEqual(result.unlocks, unlocks);
        assert.deepEqual(result.auditLogs, auditLogs);
        assert.deepEqual(result.creditBalance, brandCreditBalance);
        assert.deepEqual(result.creditTransactions, brandCreditTransactions);
    } finally {
        Subscription.findById = originals.subscriptionFindById;
        Auth.findById = originals.authFindById;
        BrandProfile.findOne = originals.brandProfileFindOne;
        SubscriptionPayment.find = originals.paymentFind;
        ContactUnlock.find = originals.unlockFind;
        AuditLog.find = originals.auditFind;
        BrandCreditBalance.findOne = originals.brandBalanceFindOne;
        BrandCreditTransaction.find = originals.brandTransactionFind;
    }
});

test("updateSubscriptionPlanAdminService: currency normalization, validation, and version bump", async () => {
    const adminId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    const origFindById = SubscriptionPlan.findById;
    const origAuditCreate = AuditLog.create;

    let planDoc = {
        _id: planId,
        name: "Starter",
        priceMonthly: 99,
        priceYearly: 999,
        currency: "INR",
        version: 1,
        monthlyContactQuota: 0,
        monthlyCredits: 5,
        monthlyApplicationCredits: 15,
        toObject() { return { ...this }; },
        save: async () => planDoc
    };
    SubscriptionPlan.findById = async () => planDoc;
    AuditLog.create = async (doc) => ({ _id: new mongoose.Types.ObjectId(), ...doc });

    try {
        // 1. Lowercase currency normalizes and bumps version
        const updated = await updateSubscriptionPlanAdminService(adminId, planId, { currency: " usd " });
        assert.equal(updated.currency, "USD");
        assert.equal(updated.version, 2);

        // 2. Unchanged currency does not bump version
        const unchanged = await updateSubscriptionPlanAdminService(adminId, planId, { currency: "USD" });
        assert.equal(unchanged.version, 2);

        // 3. Brand credits alone bump the version without rewriting the deprecated historical field
        const creditsChanged = await updateSubscriptionPlanAdminService(adminId, planId, { monthlyCredits: 8 });
        assert.equal(creditsChanged.version, 3);
        assert.equal(creditsChanged.monthlyCredits, 8);
        assert.equal(creditsChanged.monthlyContactQuota, 0);
        await assert.rejects(
            () => updateSubscriptionPlanAdminService(adminId, planId, { monthlyCredits: 0 }),
            (err) => err.statusCode === 400
        );

        // 4. Invalid currency rejected with 400
        await assert.rejects(
            () => updateSubscriptionPlanAdminService(adminId, planId, { currency: "US" }),
            (err) => err.statusCode === 400
        );
    } finally {
        SubscriptionPlan.findById = origFindById;
        AuditLog.create = origAuditCreate;
    }
});
