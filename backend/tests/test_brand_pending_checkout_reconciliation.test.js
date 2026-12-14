import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import Notification from "../src/modules/notifications/notification.model.js";
import BrandProfile from "../src/modules/brand/profile/profile.model.js";
import BrandCreditBalance from "../src/modules/subscriptions/brandCreditBalance.model.js";
import BrandCreditTransaction from "../src/modules/subscriptions/brandCreditTransaction.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import { reconcileBrandSubscriptionPaymentsService } from "../src/modules/subscriptions/subscriptionPayment.service.js";

const makeOrder = (payment, status) => ({
    id: payment.razorpayOrderId,
    status,
    amount: Math.round(payment.amount * 100),
    currency: payment.currency,
    notes: {
        subscriberId: payment.brand.toString(),
        brandId: payment.brand.toString(),
        subscriberRole: "brand",
        planId: payment.plan._id.toString(),
        billingCycle: payment.billingCycle,
        ...(payment.checkoutSnapshot ? {
            planVersion: String(payment.checkoutSnapshot.planVersion),
            creditQuantity: String(payment.checkoutSnapshot.creditQuantity),
            checkoutSnapshotSignature: payment.checkoutSnapshotSignature
        } : {})
    }
});

test("Brand pending checkouts are reconciled against Razorpay order and payment state", async () => {
    const originals = {
        addResources: Razorpay.prototype.addResources,
        paymentFind: SubscriptionPayment.find,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET
    };
    const brand = new mongoose.Types.ObjectId();
    const plan = { _id: new mongoose.Types.ObjectId(), targetRole: "brand" };
    const payment = {
        _id: new mongoose.Types.ObjectId(), brand, subscriber: brand, subscriberRole: "brand",
        subscription: new mongoose.Types.ObjectId(), plan, amount: 500, currency: "INR",
        billingCycle: "monthly", razorpayOrderId: "order_pending", status: "pending"
    };
    let orderState = "attempted";
    let attempts = [{ id: "pay_failed", status: "failed", captured: false }];
    const updates = [];
    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        SubscriptionPayment.find = () => ({ populate: async () => [payment] });
        SubscriptionPayment.updateOne = async (...args) => { updates.push(args); return { modifiedCount: 1 }; };
        Razorpay.prototype.addResources = function () {
            this.orders = {
                fetch: async () => makeOrder(payment, orderState),
                fetchPayments: async () => ({ items: attempts })
            };
        };

        let result = await reconcileBrandSubscriptionPaymentsService(brand);
        assert.equal(payment.status, "pending");
        assert.equal(result.openOrders, 1, "a failed attempt on a retryable attempted order must remain blocking");
        assert.equal(updates.at(-1)[1].$set.status, "failed", "the failed attempt is recorded while the underlying order remains open");

        orderState = "created";
        attempts = [];
        result = await reconcileBrandSubscriptionPaymentsService(brand);
        assert.equal(result.openOrders, 1, "an untouched created order is still payable");

        payment.status = "pending";
        orderState = "failed";
        result = await reconcileBrandSubscriptionPaymentsService(brand);
        assert.equal(result.openOrders, 0);
        assert.equal(updates.at(-1)[1].$set.status, "failed");

        payment.status = "pending";
        orderState = "cancelled";
        result = await reconcileBrandSubscriptionPaymentsService(brand);
        assert.equal(result.openOrders, 0);
        assert.equal(updates.at(-1)[1].$set.status, "cancelled");

        payment.status = "pending";
        orderState = "expired";
        result = await reconcileBrandSubscriptionPaymentsService(brand);
        assert.equal(result.openOrders, 0);
        assert.equal(updates.at(-1)[1].$set.status, "expired");
    } finally {
        Razorpay.prototype.addResources = originals.addResources;
        SubscriptionPayment.find = originals.paymentFind;
        SubscriptionPayment.updateOne = originals.paymentUpdateOne;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});

test("a captured Brand order is verified and activated with a single credit grant", async () => {
    const originals = {
        addResources: Razorpay.prototype.addResources,
        paymentFind: SubscriptionPayment.find,
        paymentFindById: SubscriptionPayment.findById,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        startSession: mongoose.startSession,
        profileFindOne: BrandProfile.findOne,
        subscriptionFindById: Subscription.findById,
        balanceFindOneAndUpdate: BrandCreditBalance.findOneAndUpdate,
        transactionFindOne: BrandCreditTransaction.findOne,
        transactionCreate: BrandCreditTransaction.create,
        notificationFindOne: Notification.findOne,
        notificationCreate: Notification.create
    };
    const brand = new mongoose.Types.ObjectId();
    const plan = {
        _id: new mongoose.Types.ObjectId(), targetRole: "brand", name: "Pro", slug: "pro", version: 1,
        monthlyCredits: 20, features: []
    };
    const checkoutSnapshot = {
        planId: plan._id.toString(), planVersion: 1, planName: "Pro", planSlug: "pro",
        targetRole: "brand", billingCycle: "monthly", amount: 500, currency: "INR",
        monthlyCreditQuantity: 20, creditQuantity: 20, features: []
    };
    const subscription = {
        _id: new mongoose.Types.ObjectId(), brand, subscriber: brand, subscriberRole: "brand", status: "expired",
        currentPeriodStart: new Date(), currentPeriodEnd: new Date(), quotaState: {},
        async save() { return this; }
    };
    const payment = {
        _id: new mongoose.Types.ObjectId(), brand, subscriber: brand, subscriberRole: "brand", subscription: subscription._id,
        plan, amount: 500, currency: "INR", billingCycle: "monthly", razorpayOrderId: "order_paid",
        checkoutSnapshot,
        checkoutSnapshotSignature: crypto.createHmac("sha256", "test_secret").update(JSON.stringify(checkoutSnapshot)).digest("hex"),
        status: "pending", razorpayPaymentId: "", async save() { return this; }
    };
    let balance = 0;
    let grants = 0;
    const session = {
        active: false,
        startTransaction() { this.active = true; },
        inTransaction() { return this.active; },
        async commitTransaction() { this.active = false; },
        async abortTransaction() { this.active = false; },
        async endSession() {}
    };
    const gatewayOrder = makeOrder(payment, "paid");
    originals.keyId = process.env.RAZORPAY_KEY_ID;
    originals.keySecret = process.env.RAZORPAY_KEY_SECRET;
    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        mongoose.startSession = async () => session;
        SubscriptionPayment.find = () => ({ populate: async () => payment.status === "captured" ? [] : [payment] });
        SubscriptionPayment.findById = () => ({
            populate() { return this; },
            async session() { return payment; }
        });
        SubscriptionPayment.updateOne = async () => ({ modifiedCount: 0 });
        BrandProfile.findOne = () => ({ session: async () => ({ isOnboarded: true }) });
        Subscription.findById = () => ({ session: async () => subscription });
        BrandCreditBalance.findOneAndUpdate = async (_filter, update) => {
            balance += update.$inc.currentBalance;
            return { currentBalance: balance };
        };
        BrandCreditTransaction.findOne = () => ({ session: async () => null });
        BrandCreditTransaction.create = async ([transaction]) => {
            grants += 1;
            return [{ ...transaction, _id: new mongoose.Types.ObjectId() }];
        };
        Notification.findOne = async () => null;
        Notification.create = async (document) => document;
        Razorpay.prototype.addResources = function () {
            this.orders = {
                fetch: async () => gatewayOrder,
                fetchPayments: async () => ({ items: [{ id: "pay_captured", status: "captured", captured: true }] })
            };
            this.payments = {
                fetch: async () => ({
                    id: "pay_captured", order_id: payment.razorpayOrderId, status: "captured", captured: true,
                    amount: 50000, currency: "INR"
                })
            };
        };

        const result = await reconcileBrandSubscriptionPaymentsService(brand);
        assert.equal(result.activated, 1);
        assert.equal(payment.status, "captured");
        assert.equal(subscription.status, "active");
        assert.equal(balance, 20);
        assert.equal(grants, 1);
        const repeated = await reconcileBrandSubscriptionPaymentsService(brand);
        assert.equal(repeated.checked, 0);
        assert.equal(balance, 20);
    } finally {
        Razorpay.prototype.addResources = originals.addResources;
        SubscriptionPayment.find = originals.paymentFind;
        SubscriptionPayment.findById = originals.paymentFindById;
        SubscriptionPayment.updateOne = originals.paymentUpdateOne;
        mongoose.startSession = originals.startSession;
        BrandProfile.findOne = originals.profileFindOne;
        Subscription.findById = originals.subscriptionFindById;
        BrandCreditBalance.findOneAndUpdate = originals.balanceFindOneAndUpdate;
        BrandCreditTransaction.findOne = originals.transactionFindOne;
        BrandCreditTransaction.create = originals.transactionCreate;
        Notification.findOne = originals.notificationFindOne;
        Notification.create = originals.notificationCreate;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});
