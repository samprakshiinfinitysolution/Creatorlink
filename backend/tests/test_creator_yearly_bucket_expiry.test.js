import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import {
    grantCreatorSubscriptionCreditsService,
    deductCreatorApplicationCreditService,
    calculateMonthlyAnniversaryDate,
    processCreatorMonthlyAllocationsService,
    expireCreatorSubscriptionCreditsService
} from "../src/modules/subscriptions/creatorCredit.service.js";
import { handleSubscriptionWebhookService, verifySubscriptionPaymentService } from "../src/modules/subscriptions/subscriptionPayment.service.js";
import CreatorCreditBalance from "../src/modules/subscriptions/creatorCreditBalance.model.js";
import CreditTransaction from "../src/modules/subscriptions/creditTransaction.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import SubscriptionPlan from "../src/modules/subscriptions/plan.model.js";
import Notification from "../src/modules/notifications/notification.model.js";
import BrandProfile from "../src/modules/brand/profile/profile.model.js";
import BrandCreditBalance from "../src/modules/subscriptions/brandCreditBalance.model.js";
import BrandCreditTransaction from "../src/modules/subscriptions/brandCreditTransaction.model.js";

test("Yearly purchase grants the full allocation and scheduler does not grant installments", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const subId = new mongoose.Types.ObjectId();
    const paymentId = new mongoose.Types.ObjectId();
    const start = new Date("2026-01-01T00:00:00.000Z");
    const yearlyEnd = new Date("2027-01-01T00:00:00.000Z");

    const pushedBuckets = [];
    const seenKeys = new Set();

    const origStartSession = mongoose.startSession;
    const origTxFindOne = CreditTransaction.findOne;
    const origTxCreate = CreditTransaction.create;
    const origBalanceFindOne = CreatorCreditBalance.findOne;
    const origBalanceFindOneAndUpdate = CreatorCreditBalance.findOneAndUpdate;
    const origSubFind = Subscription.find;
    const origSubFindOneAndUpdate = Subscription.findOneAndUpdate;

    mongoose.startSession = async () => ({
        startTransaction: () => { },
        commitTransaction: async () => { },
        abortTransaction: async () => { },
        inTransaction: () => false,
        endSession: async () => { }
    });

    CreditTransaction.findOne = (q) => ({
        session: async () => (seenKeys.has(q.idempotencyKey) ? { _id: new mongoose.Types.ObjectId() } : null)
    });
    CreditTransaction.create = async ([doc]) => {
        seenKeys.add(doc.idempotencyKey);
        return [{ ...doc, _id: new mongoose.Types.ObjectId() }];
    };
    CreatorCreditBalance.findOne = () => ({
        session: async () => ({
            creator: creatorId,
            currentBalance: pushedBuckets.reduce((sum, b) => sum + b.remainingCredits, 0),
            buckets: pushedBuckets
        })
    });
    CreatorCreditBalance.findOneAndUpdate = async (q, update) => {
        if (update.$push?.buckets) {
            pushedBuckets.push(update.$push.buckets);
        }
        return {
            creator: creatorId,
            currentBalance: pushedBuckets.reduce((sum, b) => sum + b.remainingCredits, 0),
            buckets: pushedBuckets
        };
    };

    try {
        // Yearly purchase grants all twelve monthly allowances in one bucket.
        await grantCreatorSubscriptionCreditsService({
            creatorId,
            subscriptionId: subId,
            paymentId,
            credits: 180,
            expiresAt: yearlyEnd,
            allocationType: "initial_purchase",
            reason: "Yearly full allocation"
        });
        assert.equal(pushedBuckets.length, 1);
        assert.equal(pushedBuckets[0].expiresAt.toISOString(), yearlyEnd.toISOString());

        // Running the allocation scheduler cannot create additional yearly grants.
        Subscription.find = () => ({
            populate: async () => [
                {
                    _id: subId,
                    subscriber: creatorId,
                    subscriberRole: "creator",
                    status: "active",
                    billingCycle: "yearly",
                    currentPeriodStart: start,
                    currentPeriodEnd: yearlyEnd,
                    planSnapshot: { name: "Yearly Pro", monthlyApplicationCredits: 15 }
                }
            ]
        });

        const schedulerResult = await processCreatorMonthlyAllocationsService(new Date("2026-03-05T00:00:00.000Z"));
        assert.equal(schedulerResult.allocatedCount, 0);
        assert.equal(pushedBuckets.length, 1);
        assert.equal(pushedBuckets[0].grantedCredits, 180);
        assert.equal(pushedBuckets[0].expiresAt.toISOString(), yearlyEnd.toISOString());
    } finally {
        mongoose.startSession = origStartSession;
        CreditTransaction.findOne = origTxFindOne;
        CreditTransaction.create = origTxCreate;
        CreatorCreditBalance.findOne = origBalanceFindOne;
        CreatorCreditBalance.findOneAndUpdate = origBalanceFindOneAndUpdate;
        Subscription.find = origSubFind;
        Subscription.findOneAndUpdate = origSubFindOneAndUpdate;
    }
});

test("Creator can spend the entire yearly allocation without a monthly cap (mocked balance store)", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const bucketId = new mongoose.Types.ObjectId();
    const balance = {
        creator: creatorId,
        currentBalance: 180,
        lifetimeConsumed: 0,
        buckets: [{ _id: bucketId, remainingCredits: 180, usedCredits: 0, status: "active", expiresAt: new Date(Date.now() + 365 * 86400000) }]
    };
    const originals = {
        balanceFindOne: CreatorCreditBalance.findOne,
        balanceFindOneAndUpdate: CreatorCreditBalance.findOneAndUpdate,
        transactionFindOne: CreditTransaction.findOne,
        transactionCreate: CreditTransaction.create
    };
    CreatorCreditBalance.findOne = () => ({ session: async () => balance });
    CreatorCreditBalance.findOneAndUpdate = async (_query, update) => {
        balance.currentBalance += update.$inc.currentBalance;
        balance.lifetimeConsumed += update.$inc.lifetimeConsumed;
        balance.buckets[0].remainingCredits += update.$inc["buckets.$.remainingCredits"];
        balance.buckets[0].usedCredits += update.$inc["buckets.$.usedCredits"];
        if (update.$set?.["buckets.$.status"]) balance.buckets[0].status = update.$set["buckets.$.status"];
        return balance;
    };
    CreditTransaction.findOne = () => ({ session: async () => null });
    CreditTransaction.create = async ([doc]) => [{ ...doc, _id: new mongoose.Types.ObjectId() }];

    try {
        for (let index = 0; index < 180; index++) {
            await deductCreatorApplicationCreditService({ creatorId, bookingId: new mongoose.Types.ObjectId(), session: {} });
        }
        assert.equal(balance.currentBalance, 0);
        assert.equal(balance.buckets[0].remainingCredits, 0);
        assert.equal(balance.buckets[0].status, "exhausted");
        assert.equal(balance.lifetimeConsumed, 180);
    } finally {
        CreatorCreditBalance.findOne = originals.balanceFindOne;
        CreatorCreditBalance.findOneAndUpdate = originals.balanceFindOneAndUpdate;
        CreditTransaction.findOne = originals.transactionFindOne;
        CreditTransaction.create = originals.transactionCreate;
    }
});

test("calendar anniversaries clamp month ends and preserve UTC time, including leap years", () => {
    const januaryEnd = new Date("2027-01-31T18:24:36.789Z");
    const february = calculateMonthlyAnniversaryDate(januaryEnd, 2);
    assert.equal(february.toISOString(), "2027-02-28T18:24:36.789Z");

    const leapDay = new Date("2024-02-29T18:24:36.789Z");
    const nextYear = calculateMonthlyAnniversaryDate(leapDay, 13);
    assert.equal(nextYear.toISOString(), "2025-02-28T18:24:36.789Z");
});

test("subscription credit expiry duplicate-key recovery uses the bucket idempotency key", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const subscriptionId = new mongoose.Types.ObjectId();
    const bucketId = new mongoose.Types.ObjectId();
    const existingTx = { amount: -2, idempotencyKey: `bucket_expire_${bucketId}` };
    const balance = {
        creator: creatorId,
        currentBalance: 2,
        buckets: [{ _id: bucketId, subscriptionId, status: "active", remainingCredits: 2, expiresAt: new Date(Date.now() - 1000) }]
    };
    const originals = {
        startSession: mongoose.startSession,
        balanceFindOne: CreatorCreditBalance.findOne,
        balanceFindOneAndUpdate: CreatorCreditBalance.findOneAndUpdate,
        transactionFindOne: CreditTransaction.findOne,
        transactionCreate: CreditTransaction.create
    };
    mongoose.startSession = async () => ({
        startTransaction() { },
        commitTransaction: async () => { },
        abortTransaction: async () => { },
        inTransaction: () => false,
        endSession: async () => { }
    });
    CreatorCreditBalance.findOne = () => ({ session: async () => balance });
    CreatorCreditBalance.findOneAndUpdate = async () => ({ ...balance, currentBalance: 0 });
    CreditTransaction.findOne = () => ({
        session: async () => null,
        then: (resolve, reject) => Promise.resolve(existingTx).then(resolve, reject)
    });
    CreditTransaction.create = async () => {
        const error = new Error("duplicate idempotencyKey");
        error.code = 11000;
        error.keyPattern = { idempotencyKey: 1 };
        throw error;
    };

    try {
        const result = await expireCreatorSubscriptionCreditsService({ creatorId, subscriptionId });
        assert.equal(result.alreadyExpired, true);
        assert.equal(result.expiredCredits, 2);
        assert.equal(result.transaction, existingTx);
    } finally {
        mongoose.startSession = originals.startSession;
        CreatorCreditBalance.findOne = originals.balanceFindOne;
        CreatorCreditBalance.findOneAndUpdate = originals.balanceFindOneAndUpdate;
        CreditTransaction.findOne = originals.transactionFindOne;
        CreditTransaction.create = originals.transactionCreate;
    }
});

test("verifySubscriptionPaymentService: initial yearly, active yearly re-purchase, and monthly regression", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    const subId = new mongoose.Types.ObjectId();

    const origSecret = process.env.RAZORPAY_KEY_SECRET;
    const origKeyId = process.env.RAZORPAY_KEY_ID;
    const origWebhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const origAddResources = Razorpay.prototype.addResources;
    process.env.RAZORPAY_KEY_SECRET = "test_secret_key";
    process.env.RAZORPAY_KEY_ID = "test_key_id";
    process.env.RAZORPAY_WEBHOOK_SECRET = "test_webhook_secret";

    let gatewayPayment = null;
    let gatewayOrder = null;
    let gatewayFetchCount = 0;
    let lastVerifyArgs = null;
    let lastPaymentDoc = null;
    Notification.findOne = async () => null;
    Notification.create = async () => ({ sender: null, toObject: () => ({}) });
    Razorpay.prototype.addResources = function () {
        this.payments = { fetch: async () => { gatewayFetchCount++; return gatewayPayment; } };
        this.orders = { fetch: async () => gatewayOrder };
    };

    const origStartSession = mongoose.startSession;
    const origPayFindOne = SubscriptionPayment.findOne;
    const origPayFindById = SubscriptionPayment.findById;
    const origPayFindOneAndUpdate = SubscriptionPayment.findOneAndUpdate;
    const origPlanFindById = SubscriptionPlan.findById;
    const origSubFindOne = Subscription.findOne;
    const origSubFindOneAndUpdate = Subscription.findOneAndUpdate;
    const origSubFindById = Subscription.findById;
    const origNotificationFindOne = Notification.findOne;
    const origNotificationCreate = Notification.create;
    const origTxFindOne = CreditTransaction.findOne;
    const origTxCreate = CreditTransaction.create;
    const origBalanceFindOneAndUpdate = CreatorCreditBalance.findOneAndUpdate;
    const origBrandProfileFindOne = BrandProfile.findOne;
    const origBrandTxFindOne = BrandCreditTransaction.findOne;
    const origBrandTxCreate = BrandCreditTransaction.create;
    const origBrandBalanceFindOneAndUpdate = BrandCreditBalance.findOneAndUpdate;

    const pushedBuckets = [];
    const pushedBrandBuckets = [];
    const grantLedger = [];
    const brandGrantLedger = [];
    let mockedAggregateBalance = 0;
    let mockedBrandBalance = 0;
    let currentSubDoc = null;

    mongoose.startSession = async () => ({
        startTransaction: () => { },
        commitTransaction: async () => { },
        abortTransaction: async () => { },
        inTransaction: () => true,
        endSession: async () => { }
    });
    CreditTransaction.findOne = () => ({ session: async () => null });
    CreditTransaction.create = async ([doc]) => {
        if (doc.type === "subscription_grant") grantLedger.push(doc);
        return [{ ...doc, _id: new mongoose.Types.ObjectId() }];
    };
    CreatorCreditBalance.findOneAndUpdate = async (q, update) => {
        if (update.$push?.buckets) pushedBuckets.push(update.$push.buckets);
        if (update.$inc?.currentBalance) mockedAggregateBalance += update.$inc.currentBalance;
        return { creator: creatorId, currentBalance: mockedAggregateBalance, buckets: pushedBuckets };
    };
    BrandProfile.findOne = () => ({ session: async () => ({ isOnboarded: true }) });
    BrandCreditTransaction.findOne = () => ({ session: async () => null });
    BrandCreditTransaction.create = async ([doc]) => {
        brandGrantLedger.push(doc);
        return [{ ...doc, _id: new mongoose.Types.ObjectId() }];
    };
    BrandCreditBalance.findOneAndUpdate = async (_q, update) => {
        if (update.$push?.buckets) pushedBrandBuckets.push(update.$push.buckets);
        if (update.$inc?.currentBalance) mockedBrandBalance += update.$inc.currentBalance;
        return { brand: creatorId, currentBalance: mockedBrandBalance, buckets: pushedBrandBuckets };
    };

    const runVerify = async ({ billingCycle, existingSub, role = "creator", gatewayPaymentOverride = {}, gatewayOrderOverride = {}, authenticatedUserId = creatorId }) => {
        const orderId = `order_${Date.now()}_${Math.random()}`;
        const paymentId = `pay_${Date.now()}_${Math.random()}`;
        const sig = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest("hex");

        const planDoc = {
            _id: planId,
            name: "Creator Pro",
            slug: "creator-pro",
            version: 1,
            targetRole: role,
            monthlyApplicationCredits: 15,
            monthlyCredits: 15,
            monthlyContactQuota: 15,
            features: []
        };
        const paymentDoc = {
            _id: new mongoose.Types.ObjectId(),
            brand: role === "brand" ? creatorId : undefined,
            subscriber: creatorId,
            subscriberRole: role,
            plan: planDoc,
            amount: billingCycle === "yearly" ? 999 : 99,
            currency: "INR",
            billingCycle,
            checkoutSnapshot: {
                planId: planId.toString(),
                planVersion: 1,
                planName: "Creator Pro",
                planSlug: "creator-pro",
                targetRole: role,
                billingCycle,
                amount: billingCycle === "yearly" ? 999 : 99,
                currency: "INR",
                monthlyCreditQuantity: 15,
                creditQuantity: 15 * (billingCycle === "yearly" ? 12 : 1),
                features: []
            },
            status: "pending",
            razorpayOrderId: orderId,
            save: async () => paymentDoc
        };
        paymentDoc.checkoutSnapshotSignature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(JSON.stringify(paymentDoc.checkoutSnapshot)).digest("hex");
        lastPaymentDoc = paymentDoc;
        gatewayPayment = {
            id: paymentId,
            order_id: orderId,
            status: "captured",
            captured: true,
            amount: Math.round(paymentDoc.amount * 100),
            currency: paymentDoc.currency,
            ...gatewayPaymentOverride
        };
        gatewayOrder = {
            id: orderId,
            status: "paid",
            amount: Math.round(paymentDoc.amount * 100),
            currency: paymentDoc.currency,
            notes: {
                subscriberId: creatorId.toString(),
                ...(role === "creator" ? { creatorId: creatorId.toString() } : { brandId: creatorId.toString() }),
                subscriberRole: role,
                planId: planId.toString(),
                billingCycle,
                planSlug: "creator-pro",
                planVersion: "1",
                creditQuantity: String(paymentDoc.checkoutSnapshot.creditQuantity),
                checkoutSnapshotSignature: paymentDoc.checkoutSnapshotSignature
            },
            ...gatewayOrderOverride
        };

        SubscriptionPayment.findOne = () => ({
            populate: async () => paymentDoc,
            session: async () => paymentDoc
        });
        SubscriptionPayment.findById = () => ({
            populate: () => ({ session: async () => paymentDoc })
        });
        SubscriptionPayment.findOneAndUpdate = () => ({ session: async () => paymentDoc });
        SubscriptionPlan.findById = () => ({ session: async () => planDoc });

        currentSubDoc = existingSub || {
            _id: subId,
            subscriber: creatorId,
            subscriberRole: role,
            ...(role === "brand" ? { brand: creatorId } : {}),
            status: "pending",
            save: async () => currentSubDoc
        };
        Subscription.findOne = () => ({ session: async () => currentSubDoc });
        Subscription.findOneAndUpdate = () => ({ session: async () => currentSubDoc });
        Subscription.findById = () => ({
            session: async () => currentSubDoc,
            then: (resolve, reject) => Promise.resolve(currentSubDoc).then(resolve, reject)
        });

        lastVerifyArgs = {
            userId: authenticatedUserId,
            userRole: role,
            razorpay_order_id: orderId,
            razorpay_payment_id: paymentId,
            razorpay_signature: sig
        };
        return await verifySubscriptionPaymentService(lastVerifyArgs);
    };

    try {
        // 1. Initial yearly purchase
        const initRes = await runVerify({ billingCycle: "yearly", existingSub: null });
        assert.equal(pushedBuckets.length, 1);
        assert.equal(pushedBuckets[0].grantedCredits, 180);
        assert.equal(pushedBuckets[0].expiresAt.toISOString(), new Date(initRes.subscription.currentPeriodEnd).toISOString());
        const concurrentDuplicateCallbacks = await Promise.all([
            verifySubscriptionPaymentService(lastVerifyArgs),
            verifySubscriptionPaymentService(lastVerifyArgs)
        ]);
        assert.equal(concurrentDuplicateCallbacks.length, 2);
        assert.equal(pushedBuckets.length, 1);
        assert.equal(grantLedger.length, 1);
        const fetchCountAfterFirstVerification = gatewayFetchCount;
        const duplicateVerification = await verifySubscriptionPaymentService(lastVerifyArgs);
        assert.equal(duplicateVerification.alreadyVerified, true);
        assert.equal(gatewayFetchCount, fetchCountAfterFirstVerification);
        assert.equal(pushedBuckets.length, 1);

        // Duplicate captured webhook is acknowledged without granting a second bucket.
        const webhookBody = Buffer.from(JSON.stringify({
            event: "payment.captured",
            payload: { payment: { entity: { id: gatewayPayment.id, order_id: gatewayPayment.order_id } } }
        }));
        const webhookSignature = crypto.createHmac("sha256", process.env.RAZORPAY_WEBHOOK_SECRET).update(webhookBody).digest("hex");
        const duplicateWebhook = await handleSubscriptionWebhookService(webhookBody, webhookSignature);
        assert.equal(duplicateWebhook.alreadyCaptured, true);
        assert.equal(lastPaymentDoc.status, "captured");
        assert.equal(pushedBuckets.length, 1);

        // Simulate the full yearly balance being consumed before paid repurchase.
        const initialGrantLedger = grantLedger[0];
        pushedBuckets[0].remainingCredits = 0;
        pushedBuckets[0].usedCredits = 180;
        pushedBuckets[0].status = "exhausted";
        mockedAggregateBalance = 0;
        assert.equal(mockedAggregateBalance, 0);

        // 2. Zero-balance yearly repurchase creates a separate full-credit bucket.
        const oldEnd = new Date(initRes.subscription.currentPeriodEnd);
        const renewRes = await runVerify({ billingCycle: "yearly", existingSub: initRes.subscription });
        assert.equal(pushedBuckets.length, 2);
        assert.equal(pushedBuckets[1].grantedCredits, 180);
        assert.equal(mockedAggregateBalance, 180);
        assert.equal(pushedBuckets[0].remainingCredits, 0);
        assert.equal(pushedBuckets[0].expiresAt.toISOString(), oldEnd.toISOString());
        assert.equal(grantLedger.length, 2);
        assert.equal(grantLedger[0], initialGrantLedger);
        assert.equal(grantLedger[0].amount, 180);
        assert.equal(pushedBuckets[0].expiresAt.toISOString(), oldEnd.toISOString());
        assert.equal(pushedBuckets[1].expiresAt.toISOString(), new Date(renewRes.subscription.currentPeriodEnd).toISOString());
        assert.ok(new Date(renewRes.subscription.currentPeriodEnd) > oldEnd);

        // 3. Monthly plan regression
        const monthlyRes = await runVerify({ billingCycle: "monthly", existingSub: null });
        assert.equal(pushedBuckets.length, 3);
        assert.equal(pushedBuckets[2].grantedCredits, 15);
        assert.equal(pushedBuckets[2].expiresAt.toISOString(), new Date(monthlyRes.subscription.currentPeriodEnd).toISOString());

        // 4. A new monthly purchase creates another bucket and extends the eligible term.
        const monthlyEnd = new Date(monthlyRes.subscription.currentPeriodEnd);
        const monthlyRenewal = await runVerify({ billingCycle: "monthly", existingSub: monthlyRes.subscription });
        assert.equal(pushedBuckets.length, 4);
        assert.equal(pushedBuckets[2].expiresAt.toISOString(), monthlyEnd.toISOString());
        assert.equal(pushedBuckets[3].grantedCredits, 15);
        assert.equal(new Date(monthlyRenewal.subscription.currentPeriodEnd).toISOString(), calculateMonthlyAnniversaryDate(monthlyEnd, 2).toISOString());

        // 5. Monthly-to-yearly repurchase adds a separate full-allocation bucket.
        const monthlyToYearlyEnd = new Date(monthlyRenewal.subscription.currentPeriodEnd);
        const yearlyRepurchase = await runVerify({ billingCycle: "yearly", existingSub: monthlyRenewal.subscription });
        assert.equal(pushedBuckets.length, 5);
        assert.equal(pushedBuckets[4].grantedCredits, 180);
        assert.equal(pushedBuckets[3].expiresAt.toISOString(), monthlyToYearlyEnd.toISOString());
        assert.equal(new Date(yearlyRepurchase.subscription.currentPeriodEnd).toISOString(), calculateMonthlyAnniversaryDate(monthlyToYearlyEnd, 13).toISOString());

        // 6. Yearly-to-monthly repurchase extends from the same active term.
        const yearlyToMonthlyEnd = new Date(yearlyRepurchase.subscription.currentPeriodEnd);
        const yearlyToMonthly = await runVerify({ billingCycle: "monthly", existingSub: yearlyRepurchase.subscription });
        assert.equal(pushedBuckets.length, 6);
        assert.equal(pushedBuckets[5].grantedCredits, 15);
        assert.equal(pushedBuckets[4].expiresAt.toISOString(), yearlyToMonthlyEnd.toISOString());
        assert.equal(new Date(yearlyToMonthly.subscription.currentPeriodEnd).toISOString(), calculateMonthlyAnniversaryDate(yearlyToMonthlyEnd, 2).toISOString());

        // 7. Expired terms restart from purchase time rather than their old period end.
        const expiredSub = {
            ...yearlyToMonthly.subscription,
            status: "active",
            currentPeriodStart: new Date("2025-01-01T00:00:00.000Z"),
            currentPeriodEnd: new Date("2025-02-01T00:00:00.000Z")
        };
        const purchaseStartedAt = Date.now();
        const expiredRenewal = await runVerify({ billingCycle: "monthly", existingSub: expiredSub });
        const purchaseEndedAt = Date.now();
        const restartedTerm = new Date(expiredRenewal.subscription.currentPeriodEnd).getTime();
        assert.ok(restartedTerm >= calculateMonthlyAnniversaryDate(new Date(purchaseStartedAt), 2).getTime());
        assert.ok(restartedTerm <= calculateMonthlyAnniversaryDate(new Date(purchaseEndedAt), 2).getTime());

        // Brand and Creator use identical UTC calendar-based validity and bucket expiry.
        const brandMonthly = await runVerify({ billingCycle: "monthly", existingSub: null, role: "brand" });
        const brandMonthlyEnd = new Date(brandMonthly.subscription.currentPeriodEnd);
        assert.equal(brandMonthlyEnd.toISOString(), calculateMonthlyAnniversaryDate(brandMonthly.subscription.currentPeriodStart, 2).toISOString());
        assert.equal(pushedBrandBuckets.at(-1).expiresAt.toISOString(), brandMonthlyEnd.toISOString());
        const brandMonthlyRenewal = await runVerify({ billingCycle: "monthly", existingSub: brandMonthly.subscription, role: "brand" });
        assert.equal(new Date(brandMonthlyRenewal.subscription.currentPeriodEnd).toISOString(), calculateMonthlyAnniversaryDate(brandMonthlyEnd, 2).toISOString());
        assert.equal(pushedBrandBuckets.at(-2).expiresAt.toISOString(), brandMonthlyEnd.toISOString());
        assert.equal(pushedBrandBuckets.at(-1).expiresAt.toISOString(), new Date(brandMonthlyRenewal.subscription.currentPeriodEnd).toISOString());

        const brandYearly = await runVerify({ billingCycle: "yearly", existingSub: null, role: "brand" });
        const brandYearlyEnd = new Date(brandYearly.subscription.currentPeriodEnd);
        assert.equal(brandYearlyEnd.toISOString(), calculateMonthlyAnniversaryDate(brandYearly.subscription.currentPeriodStart, 13).toISOString());
        const brandOldBucket = pushedBrandBuckets.at(-1);
        brandOldBucket.remainingCredits = 0;
        brandOldBucket.usedCredits = brandOldBucket.grantedCredits;
        brandOldBucket.status = "exhausted";
        mockedBrandBalance = 0;
        const brandYearlyRenewal = await runVerify({ billingCycle: "yearly", existingSub: brandYearly.subscription, role: "brand" });
        assert.equal(new Date(brandYearlyRenewal.subscription.currentPeriodEnd).toISOString(), calculateMonthlyAnniversaryDate(brandYearlyEnd, 13).toISOString());
        assert.equal(brandOldBucket.expiresAt.toISOString(), brandYearlyEnd.toISOString());
        assert.equal(pushedBrandBuckets.at(-1).expiresAt.toISOString(), new Date(brandYearlyRenewal.subscription.currentPeriodEnd).toISOString());
        assert.equal(mockedBrandBalance, 180);

        // Annual-to-monthly and monthly-to-annual stacking applies to Brands too.
        const brandYearlyToMonthlyBase = new Date(brandYearlyRenewal.subscription.currentPeriodEnd);
        const brandYearlyToMonthly = await runVerify({ billingCycle: "monthly", existingSub: brandYearlyRenewal.subscription, role: "brand" });
        assert.equal(new Date(brandYearlyToMonthly.subscription.currentPeriodEnd).toISOString(), calculateMonthlyAnniversaryDate(brandYearlyToMonthlyBase, 2).toISOString());
        const brandMonthlyToYearlyBase = new Date(brandMonthlyRenewal.subscription.currentPeriodEnd);
        const brandMonthlyToYearly = await runVerify({ billingCycle: "yearly", existingSub: brandMonthlyRenewal.subscription, role: "brand" });
        assert.equal(new Date(brandMonthlyToYearly.subscription.currentPeriodEnd).toISOString(), calculateMonthlyAnniversaryDate(brandMonthlyToYearlyBase, 13).toISOString());

        const expiredBrandSub = {
            ...brandMonthlyToYearly.subscription,
            status: "active",
            currentPeriodStart: new Date("2025-01-01T00:00:00.000Z"),
            currentPeriodEnd: new Date("2025-02-01T00:00:00.000Z")
        };
        const brandExpiredPurchaseStartedAt = Date.now();
        const brandExpiredRestart = await runVerify({ billingCycle: "monthly", existingSub: expiredBrandSub, role: "brand" });
        const brandExpiredPurchaseEndedAt = Date.now();
        assert.ok(new Date(brandExpiredRestart.subscription.currentPeriodEnd).getTime() >= calculateMonthlyAnniversaryDate(new Date(brandExpiredPurchaseStartedAt), 2).getTime());
        assert.ok(new Date(brandExpiredRestart.subscription.currentPeriodEnd).getTime() <= calculateMonthlyAnniversaryDate(new Date(brandExpiredPurchaseEndedAt), 2).getTime());

        await assert.rejects(
            () => runVerify({ billingCycle: "monthly", gatewayPaymentOverride: { status: "authorized", captured: false } }),
            (err) => err.statusCode === 409
        );
        await assert.rejects(
            () => runVerify({ billingCycle: "monthly", gatewayPaymentOverride: { amount: 1 } }),
            (err) => err.statusCode === 409
        );
        await assert.rejects(
            () => runVerify({ billingCycle: "monthly", gatewayOrderOverride: { currency: "USD" } }),
            (err) => err.statusCode === 409
        );
        await assert.rejects(
            () => runVerify({ billingCycle: "monthly", authenticatedUserId: new mongoose.Types.ObjectId() }),
            (err) => err.statusCode === 403
        );
        assert.equal(pushedBuckets.length, 7);
        assert.equal(pushedBrandBuckets.length, 7);
        assert.equal(brandGrantLedger.length, 7);
    } finally {
        process.env.RAZORPAY_KEY_SECRET = origSecret;
        process.env.RAZORPAY_KEY_ID = origKeyId;
        process.env.RAZORPAY_WEBHOOK_SECRET = origWebhookSecret;
        Razorpay.prototype.addResources = origAddResources;
        mongoose.startSession = origStartSession;
        SubscriptionPayment.findOne = origPayFindOne;
        SubscriptionPayment.findById = origPayFindById;
        SubscriptionPayment.findOneAndUpdate = origPayFindOneAndUpdate;
        SubscriptionPlan.findById = origPlanFindById;
        Subscription.findOne = origSubFindOne;
        Subscription.findOneAndUpdate = origSubFindOneAndUpdate;
        Subscription.findById = origSubFindById;
        Notification.findOne = origNotificationFindOne;
        Notification.create = origNotificationCreate;
        CreditTransaction.findOne = origTxFindOne;
        CreditTransaction.create = origTxCreate;
        CreatorCreditBalance.findOneAndUpdate = origBalanceFindOneAndUpdate;
        BrandProfile.findOne = origBrandProfileFindOne;
        BrandCreditTransaction.findOne = origBrandTxFindOne;
        BrandCreditTransaction.create = origBrandTxCreate;
        BrandCreditBalance.findOneAndUpdate = origBrandBalanceFindOneAndUpdate;
    }
});
