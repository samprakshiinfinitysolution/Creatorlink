import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import Auth from "../src/modules/auth/auth.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import SubscriptionPlan from "../src/modules/subscriptions/plan.model.js";
import { createSubscriptionOrderService, reconcileSubscriptionPaymentsService } from "../src/modules/subscriptions/subscriptionPayment.service.js";

test("a plan without targetRole cannot enter Brand checkout by default", async () => {
    const originals = { planFindById: SubscriptionPlan.findById, authFindById: Auth.findById };
    try {
        SubscriptionPlan.findById = async () => ({ _id: new mongoose.Types.ObjectId(), isActive: true });
        Auth.findById = () => ({ select: async () => ({ role: "brand" }) });
        await assert.rejects(
            () => createSubscriptionOrderService({ userId: new mongoose.Types.ObjectId(), planId: new mongoose.Types.ObjectId(), billingCycle: "monthly" }),
            (error) => error.statusCode === 409 && /no target role/.test(error.message)
        );
    } finally {
        SubscriptionPlan.findById = originals.planFindById;
        Auth.findById = originals.authFindById;
    }
});

test("Creator reconciliation times out locally but keeps a payable legacy order blocking", async () => {
    const originals = {
        paymentFind: SubscriptionPayment.find,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET
    };
    const creatorId = new mongoose.Types.ObjectId();
    const payment = {
        _id: new mongoose.Types.ObjectId(),
        subscriber: creatorId,
        subscriberRole: "creator",
        plan: { _id: new mongoose.Types.ObjectId() },
        amount: 99,
        currency: "INR",
        billingCycle: "monthly",
        razorpayOrderId: "order_creator_legacy_pending",
        status: "pending",
        createdAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
        checkoutSnapshot: null,
        checkoutSnapshotSignature: ""
    };
    let update;
    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        SubscriptionPayment.find = () => ({ populate: async () => [payment] });
        SubscriptionPayment.updateOne = async (_filter, changes) => {
            update = changes.$set;
            return { modifiedCount: 1 };
        };
        Razorpay.prototype.addResources = function () {
            this.orders = {
                fetch: async () => ({
                    id: payment.razorpayOrderId,
                    status: "created",
                    amount: 9900,
                    currency: "INR",
                    notes: {
                        subscriberId: creatorId.toString(),
                        creatorId: creatorId.toString(),
                        subscriberRole: "creator",
                        planId: payment.plan._id.toString(),
                        billingCycle: "monthly"
                    }
                }),
                fetchPayments: async () => ({ items: [] })
            };
        };

        const result = await reconcileSubscriptionPaymentsService({
            subscriberRole: "creator",
            subscriberId: creatorId
        });

        assert.equal(result.checked, 1);
        assert.equal(result.openOrders, 1);
        assert.equal(result.locallyExpired, 1);
        assert.equal(payment.status, "pending");
        assert.equal(update.checkoutResolution, "local_timeout");
        assert.equal(update.razorpayOrderStatus, "created");
    } finally {
        SubscriptionPayment.find = originals.paymentFind;
        SubscriptionPayment.updateOne = originals.paymentUpdateOne;
        Razorpay.prototype.addResources = originals.addResources;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});

test("Creator reconciliation fails closed for a captured legacy order without a signed checkout snapshot", async () => {
    const originals = {
        paymentFind: SubscriptionPayment.find,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET
    };
    const creatorId = new mongoose.Types.ObjectId();
    const payment = {
        _id: new mongoose.Types.ObjectId(),
        subscriber: creatorId,
        subscriberRole: "creator",
        plan: { _id: new mongoose.Types.ObjectId(), targetRole: "creator", monthlyApplicationCredits: 15 },
        amount: 99,
        currency: "INR",
        billingCycle: "monthly",
        razorpayOrderId: "order_creator_legacy_paid",
        status: "pending",
        checkoutSnapshot: null,
        checkoutSnapshotSignature: ""
    };
    let updates = 0;
    let paymentFetches = 0;
    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        SubscriptionPayment.find = () => ({ populate: async () => [payment] });
        SubscriptionPayment.updateOne = async () => { updates += 1; return { modifiedCount: 0 }; };
        Razorpay.prototype.addResources = function () {
            this.orders = {
                fetch: async () => ({
                    id: payment.razorpayOrderId,
                    status: "paid",
                    amount: 9900,
                    currency: "INR",
                    notes: {
                        subscriberId: creatorId.toString(),
                        creatorId: creatorId.toString(),
                        subscriberRole: "creator",
                        planId: payment.plan._id.toString(),
                        billingCycle: "monthly"
                    }
                }),
                fetchPayments: async () => ({ items: [{ id: "pay_creator_legacy", status: "captured", captured: true }] })
            };
            this.payments = {
                fetch: async () => {
                    paymentFetches += 1;
                    return { id: "pay_creator_legacy", order_id: payment.razorpayOrderId, status: "captured", captured: true, amount: 9900, currency: "INR" };
                }
            };
        };

        const result = await reconcileSubscriptionPaymentsService({
            subscriberRole: "creator",
            subscriberId: creatorId
        });

        assert.equal(result.openOrders, 1);
        assert.equal(result.verificationUnavailable, true);
        assert.equal(paymentFetches, 1);
        assert.equal(payment.status, "pending");
        assert.equal(updates, 0);
    } finally {
        SubscriptionPayment.find = originals.paymentFind;
        SubscriptionPayment.updateOne = originals.paymentUpdateOne;
        Razorpay.prototype.addResources = originals.addResources;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});
