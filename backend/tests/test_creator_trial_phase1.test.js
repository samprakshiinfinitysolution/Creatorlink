import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import { createCreatorTrialSubscriptionService } from "../src/modules/subscriptions/trial.service.js";
import { evaluateCreatorEntitlement } from "../src/modules/subscriptions/entitlement.service.js";
import Auth from "../src/modules/auth/auth.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import CreatorCreditBalance from "../src/modules/subscriptions/creatorCreditBalance.model.js";
import CreditTransaction from "../src/modules/subscriptions/creditTransaction.model.js";
import CreatorTrialConfig from "../src/modules/subscriptions/creatorTrialConfig.model.js";
import CreatorProfile from "../src/modules/creator/profile/profile.model.js";
import SubscriptionPlan from "../src/modules/subscriptions/plan.model.js";

const mockTrialConfig = {
    isEnabled: true,
    durationDays: 5,
    credits: 5,
    title: "Free Trial",
    description: "Try CreatorLink risk-free. Available once per lifetime.",
    feature1: "Campaign Application Credits",
    feature2: "Full access to apply",
    feature3: "One-time lifetime eligibility (non-renewable)"
};
CreatorTrialConfig.findOne = async () => mockTrialConfig;
Auth.findById = () => ({ select: async () => ({ role: "creator", isVerified: true }) });
CreatorProfile.findOne = () => ({ select: async () => ({ isOnboarded: true }) });
SubscriptionPlan.exists = async () => true;

test("createCreatorTrialSubscriptionService rejects missing or invalid creatorId", async () => {
    await assert.rejects(
        () => createCreatorTrialSubscriptionService(null),
        (err) => err.statusCode === 400
    );
    await assert.rejects(
        () => createCreatorTrialSubscriptionService("not-an-object-id"),
        (err) => err.statusCode === 400
    );
});

test("createCreatorTrialSubscriptionService returns 503 when mongoose.startSession fails", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const origStartSession = mongoose.startSession;

    mongoose.startSession = async () => {
        throw new Error("MongoClient must be connected");
    };

    try {
        await assert.rejects(
            () => createCreatorTrialSubscriptionService(creatorId),
            (err) => err.statusCode === 503
        );
    } finally {
        mongoose.startSession = origStartSession;
    }
});

test("createCreatorTrialSubscriptionService rejects standalone MongoDB without executing writes and cleans up session", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const origStartSession = mongoose.startSession;
    const origFindOneAndUpdate = Auth.findOneAndUpdate;
    const origSubCreate = Subscription.create;
    const origBalanceFindOneAndUpdate = CreatorCreditBalance.findOneAndUpdate;

    let authCalled = false;
    let subCalled = false;
    let creditCalled = false;
    let endSessionCalled = false;

    mongoose.startSession = async () => ({
        withTransaction: async () => {
            const err = new Error("Transaction numbers are only allowed on a replica set member or mongos");
            err.code = 20;
            err.codeName = "IllegalOperation";
            throw err;
        },
        endSession: async () => {
            endSessionCalled = true;
        }
    });
    Auth.findOneAndUpdate = async () => {
        authCalled = true;
        return null;
    };
    Subscription.create = async () => {
        subCalled = true;
        return [];
    };
    CreatorCreditBalance.findOneAndUpdate = async () => {
        creditCalled = true;
        return null;
    };

    try {
        await assert.rejects(
            () => createCreatorTrialSubscriptionService(creatorId),
            (err) => err.statusCode === 503
        );
        assert.equal(authCalled, false);
        assert.equal(subCalled, false);
        assert.equal(creditCalled, false);
        assert.equal(endSessionCalled, true);
    } finally {
        mongoose.startSession = origStartSession;
        Auth.findOneAndUpdate = origFindOneAndUpdate;
        Subscription.create = origSubCreate;
        CreatorCreditBalance.findOneAndUpdate = origBalanceFindOneAndUpdate;
    }
});
test("createCreatorTrialSubscriptionService propagates subscription creation failure", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const origStartSession = mongoose.startSession;
    const origFindOneAndUpdate = Auth.findOneAndUpdate;
    const origSubFindOne = Subscription.findOne;
    const origSubCreate = Subscription.create;

    mongoose.startSession = async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => { }
    });
    Auth.findOneAndUpdate = async () => ({ _id: creatorId, role: "creator", hasUsedCreatorTrial: true });
    Subscription.findOne = () => ({ session: async () => null });
    Subscription.create = async () => {
        throw new Error("Simulated subscription write failure");
    };

    try {
        await assert.rejects(
            () => createCreatorTrialSubscriptionService(creatorId),
            (err) => err.message === "Simulated subscription write failure"
        );
    } finally {
        mongoose.startSession = origStartSession;
        Auth.findOneAndUpdate = origFindOneAndUpdate;
        Subscription.findOne = origSubFindOne;
        Subscription.create = origSubCreate;
    }
});

test("createCreatorTrialSubscriptionService propagates credit allocation failure", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const fakeSubId = new mongoose.Types.ObjectId();
    const origStartSession = mongoose.startSession;
    const origFindOneAndUpdate = Auth.findOneAndUpdate;
    const origSubFindOne = Subscription.findOne;
    const origSubCreate = Subscription.create;
    const origTxFindOne = CreditTransaction.findOne;
    const origBalanceFindOneAndUpdate = CreatorCreditBalance.findOneAndUpdate;

    mongoose.startSession = async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => { }
    });
    Auth.findOneAndUpdate = async () => ({ _id: creatorId, role: "creator", hasUsedCreatorTrial: true });
    Subscription.findOne = () => ({ session: async () => null });
    Subscription.create = async ([doc]) => [{ ...doc, _id: fakeSubId }];
    CreditTransaction.findOne = () => ({ session: async () => null });
    CreatorCreditBalance.findOneAndUpdate = async () => {
        throw new Error("Simulated credit balance write failure");
    };

    try {
        await assert.rejects(
            () => createCreatorTrialSubscriptionService(creatorId),
            (err) => err.message === "Simulated credit balance write failure"
        );
    } finally {
        mongoose.startSession = origStartSession;
        Auth.findOneAndUpdate = origFindOneAndUpdate;
        Subscription.findOne = origSubFindOne;
        Subscription.create = origSubCreate;
        CreditTransaction.findOne = origTxFindOne;
        CreatorCreditBalance.findOneAndUpdate = origBalanceFindOneAndUpdate;
    }
});
test("createCreatorTrialSubscriptionService activates 5-day / 5-credit trial once and blocks duplicates", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const fakeSubId = new mongoose.Types.ObjectId();

    let trialClaimed = false;
    const origStartSession = mongoose.startSession;
    const origFindOneAndUpdate = Auth.findOneAndUpdate;
    const origFindById = Auth.findById;
    const origSubFindOne = Subscription.findOne;
    const origSubCreate = Subscription.create;
    const origTxFindOne = CreditTransaction.findOne;
    const origTxCreate = CreditTransaction.create;
    const origBalanceFindOneAndUpdate = CreatorCreditBalance.findOneAndUpdate;

    mongoose.startSession = async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => { }
    });

    Auth.findOneAndUpdate = async (query) => {
        if (trialClaimed || query.hasUsedCreatorTrial?.$ne !== true) return null;
        trialClaimed = true;
        return { _id: creatorId, role: "creator", hasUsedCreatorTrial: true };
    };

    Auth.findById = () => ({
        select: () => ({
            session: async () => ({ _id: creatorId, role: "creator", isVerified: true, hasUsedCreatorTrial: trialClaimed }),
            then: (resolve, reject) => Promise.resolve({ _id: creatorId, role: "creator", isVerified: true }).then(resolve, reject)
        })
    });

    Subscription.findOne = () => ({ session: async () => null });
    Subscription.create = async ([doc]) => [{ ...doc, _id: fakeSubId }];

    CreditTransaction.findOne = () => ({ session: async () => null });
    CreditTransaction.create = async ([doc]) => [{ ...doc, _id: new mongoose.Types.ObjectId() }];

    CreatorCreditBalance.findOneAndUpdate = async () => ({
        creator: creatorId,
        currentBalance: 5,
        lifetimeIssued: 5
    });

    try {
        const res = await createCreatorTrialSubscriptionService(creatorId);
        assert.equal(res.subscription.status, "trialing");
        assert.equal(res.subscription.billingCycle, "trial");
        assert.equal(res.subscription.planSnapshot.price, 0);
        assert.equal(res.subscription.quotaState.monthlyCreditsAllocated, 5);
        assert.equal(res.creditBalance.currentBalance, 5);

        const durationDays = Math.round(
            (new Date(res.subscription.trialEndDate) - new Date(res.subscription.trialStartDate)) /
            (24 * 60 * 60 * 1000)
        );
        assert.equal(durationDays, 5);

        await assert.rejects(
            () => createCreatorTrialSubscriptionService(creatorId),
            (err) => err.statusCode === 409
        );
    } finally {
        mongoose.startSession = origStartSession;
        Auth.findOneAndUpdate = origFindOneAndUpdate;
        Auth.findById = origFindById;
        Subscription.findOne = origSubFindOne;
        Subscription.create = origSubCreate;
        CreditTransaction.findOne = origTxFindOne;
        CreditTransaction.create = origTxCreate;
        CreatorCreditBalance.findOneAndUpdate = origBalanceFindOneAndUpdate;
    }
});

const runEntitlementCase = async ({ subscriptionDoc, balance }) => {
    const creatorId = new mongoose.Types.ObjectId();
    const origSubFindOne = Subscription.findOne;
    const origBalanceFindOne = CreatorCreditBalance.findOne;

    Subscription.findOne = () => ({
        populate: () => ({
            session: async () => subscriptionDoc,
            then: (resolve) => Promise.resolve(subscriptionDoc).then(resolve)
        })
    });
    CreatorCreditBalance.findOne = () => ({
        session: async () => (balance === null ? null : { currentBalance: balance }),
        then: (resolve) => Promise.resolve(balance === null ? null : { currentBalance: balance }).then(resolve)
    });

    try {
        return await evaluateCreatorEntitlement(creatorId);
    } finally {
        Subscription.findOne = origSubFindOne;
        CreatorCreditBalance.findOne = origBalanceFindOne;
    }
};

test("evaluateCreatorEntitlement: valid trial with 5 credits -> canApply true", async () => {
    const future = new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
    const res = await runEntitlementCase({
        subscriptionDoc: { status: "trialing", billingCycle: "trial", trialEndDate: future, currentPeriodEnd: future },
        balance: 5
    });
    assert.equal(res.hasEntitlement, true);
    assert.equal(res.canApply, true);
    assert.equal(res.currentBalance, 5);
});

test("evaluateCreatorEntitlement: valid trial with 1 credit -> canApply true", async () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const res = await runEntitlementCase({
        subscriptionDoc: { status: "trialing", billingCycle: "trial", trialEndDate: future, currentPeriodEnd: future },
        balance: 1
    });
    assert.equal(res.hasEntitlement, true);
    assert.equal(res.canApply, true);
});

test("evaluateCreatorEntitlement: valid trial with 0 credits -> canApply false", async () => {
    const future = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const res = await runEntitlementCase({
        subscriptionDoc: { status: "trialing", billingCycle: "trial", trialEndDate: future, currentPeriodEnd: future },
        balance: 0
    });
    assert.equal(res.hasEntitlement, true);
    assert.equal(res.canApply, false);
});

test("evaluateCreatorEntitlement: expired trial with remaining credits -> blocked", async () => {
    const past = new Date(Date.now() - 60 * 1000);
    const res = await runEntitlementCase({
        subscriptionDoc: { status: "trialing", billingCycle: "trial", trialEndDate: past, currentPeriodEnd: past },
        balance: 5
    });
    assert.equal(res.hasEntitlement, false);
    assert.equal(res.isExpired, true);
    assert.equal(res.canApply, false);
    assert.equal(res.reason, "Creator free trial has expired. Please upgrade to a plan to apply for campaigns.");
});

test("evaluateCreatorEntitlement: missing trial end date -> blocked", async () => {
    const res = await runEntitlementCase({
        subscriptionDoc: { status: "trialing", billingCycle: "trial", trialEndDate: null, currentPeriodEnd: null },
        balance: 5
    });
    assert.equal(res.hasEntitlement, false);
    assert.equal(res.canApply, false);
});

test("evaluateCreatorEntitlement: invalid trial end date -> blocked", async () => {
    const res = await runEntitlementCase({
        subscriptionDoc: { status: "trialing", billingCycle: "trial", trialEndDate: "invalid-date", currentPeriodEnd: null },
        balance: 5
    });
    assert.equal(res.hasEntitlement, false);
    assert.equal(res.canApply, false);
});

test("evaluateCreatorEntitlement: active paid subscription behavior remains unchanged", async () => {
    const future = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
    const res = await runEntitlementCase({
        subscriptionDoc: { status: "active", billingCycle: "monthly", currentPeriodEnd: future },
        balance: 15
    });
    assert.equal(res.hasEntitlement, true);
    assert.equal(res.canApply, true);
    assert.equal(res.currentBalance, 15);
});

const runCustomTrialActivation = async (configOverride) => {
    const creatorId = new mongoose.Types.ObjectId();
    const fakeSubId = new mongoose.Types.ObjectId();
    const origFindOneConfig = CreatorTrialConfig.findOne;
    const origStartSession = mongoose.startSession;
    const origFindOneAndUpdate = Auth.findOneAndUpdate;
    const origSubFindOne = Subscription.findOne;
    const origSubCreate = Subscription.create;
    const origTxFindOne = CreditTransaction.findOne;
    const origTxCreate = CreditTransaction.create;
    const origBalanceFindOneAndUpdate = CreatorCreditBalance.findOneAndUpdate;

    CreatorTrialConfig.findOne = async () => ({ ...mockTrialConfig, ...configOverride });
    mongoose.startSession = async () => ({
        withTransaction: async (fn) => fn(),
        endSession: async () => { }
    });
    Auth.findOneAndUpdate = async () => ({ _id: creatorId, role: "creator", hasUsedCreatorTrial: true });
    Subscription.findOne = () => ({ session: async () => null });
    Subscription.create = async ([doc]) => [{ ...doc, _id: fakeSubId }];
    CreditTransaction.findOne = () => ({ session: async () => null });
    CreditTransaction.create = async ([doc]) => [{ ...doc, _id: new mongoose.Types.ObjectId() }];
    CreatorCreditBalance.findOneAndUpdate = async (q, update) => ({
        creator: creatorId,
        currentBalance: update.$inc.currentBalance,
        lifetimeIssued: update.$inc.lifetimeIssued
    });

    try {
        return await createCreatorTrialSubscriptionService(creatorId);
    } finally {
        CreatorTrialConfig.findOne = origFindOneConfig;
        mongoose.startSession = origStartSession;
        Auth.findOneAndUpdate = origFindOneAndUpdate;
        Subscription.findOne = origSubFindOne;
        Subscription.create = origSubCreate;
        CreditTransaction.findOne = origTxFindOne;
        CreditTransaction.create = origTxCreate;
        CreatorCreditBalance.findOneAndUpdate = origBalanceFindOneAndUpdate;
    }
};

test("createCreatorTrialSubscriptionService applies custom 6 days / 6 credits config", async () => {
    const res = await runCustomTrialActivation({ durationDays: 6, credits: 6 });
    const days = Math.round((new Date(res.subscription.trialEndDate) - new Date(res.subscription.trialStartDate)) / (24 * 60 * 60 * 1000));
    assert.equal(days, 6);
    assert.equal(res.creditBalance.currentBalance, 6);
});

test("createCreatorTrialSubscriptionService applies custom 10 days / 20 credits and snapshot title/features", async () => {
    const res = await runCustomTrialActivation({
        durationDays: 10,
        credits: 20,
        title: "Creator Pro Trial",
        feature1: "Pitch Credits",
        feature2: "full campaign access",
        feature3: "Single-use lifetime trial"
    });
    const days = Math.round((new Date(res.subscription.trialEndDate) - new Date(res.subscription.trialStartDate)) / (24 * 60 * 60 * 1000));
    assert.equal(days, 10);
    assert.equal(res.creditBalance.currentBalance, 20);
    assert.equal(res.subscription.planSnapshot.name, "Creator Pro Trial");
    assert.deepEqual(res.subscription.planSnapshot.features, [
        "20 Pitch Credits",
        "10-day full campaign access",
        "Single-use lifetime trial"
    ]);
});

test("createCreatorTrialSubscriptionService rejects disabled trial (403)", async () => {
    await assert.rejects(() => runCustomTrialActivation({ isEnabled: false }), (err) => err.statusCode === 403);
});

test("createCreatorTrialSubscriptionService rejects out-of-range durationDays and credits (500)", async () => {
    await assert.rejects(() => runCustomTrialActivation({ durationDays: 0 }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ durationDays: 91 }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ credits: 0 }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ credits: 101 }), (err) => err.statusCode === 500);
});

test("createCreatorTrialSubscriptionService rejects missing title or feature content (500)", async () => {
    await assert.rejects(() => runCustomTrialActivation({ title: "   " }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ description: "" }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ description: "   " }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ feature1: "" }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ feature2: "   " }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ feature3: "" }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ title: "a".repeat(101) }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ description: "a".repeat(301) }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ feature1: "a".repeat(151) }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ feature2: "a".repeat(151) }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ feature3: "a".repeat(151) }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ durationDays: 5.5 }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ credits: 5.5 }), (err) => err.statusCode === 500);
    await assert.rejects(() => runCustomTrialActivation({ title: undefined }), (err) => err.statusCode === 500);
});
