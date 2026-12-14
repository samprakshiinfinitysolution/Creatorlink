import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import SubscriptionCheckoutAttempt from "../src/modules/subscriptions/subscriptionCheckoutAttempt.model.js";
import { recordSubscriptionCheckoutAttemptService } from "../src/modules/subscriptions/subscriptionPayment.service.js";

test("signed payment order records checkout attempts without changing order terms", async () => {
    const originalFindOne = SubscriptionPayment.findOne;
    const originalUpdateOne = SubscriptionPayment.updateOne;
    const originalFindOneAndUpdate = SubscriptionPayment.findOneAndUpdate;
    const originalAttemptCreate = SubscriptionCheckoutAttempt.create;
    const originalAttemptFindOne = SubscriptionCheckoutAttempt.findOne;
    const originalAttemptUpdateOne = SubscriptionCheckoutAttempt.updateOne;
    const secret = process.env.RAZORPAY_KEY_SECRET;
    const subscriberId = new mongoose.Types.ObjectId();
    const snapshot = {
        planId: new mongoose.Types.ObjectId().toString(), planVersion: 2, planName: "Creator Pro",
        planSlug: "creator-pro", targetRole: "creator", billingCycle: "monthly", amount: 99,
        currency: "INR", monthlyCreditQuantity: 15, creditQuantity: 15, features: []
    };
    const payment = {
        _id: new mongoose.Types.ObjectId(), subscriber: subscriberId, subscriberRole: "creator",
        razorpayOrderId: "order_attempt_test", status: "pending", checkoutResolution: "open",
        amount: 99, billingCycle: "monthly", checkoutSnapshot: snapshot, checkoutAttemptCounter: 0
    };
    const attempts = [];
    try {
        process.env.RAZORPAY_KEY_SECRET = "attempt_test_secret";
        payment.checkoutSnapshotSignature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(JSON.stringify(snapshot)).digest("hex");
        SubscriptionPayment.findOne = async (query) => query.razorpayOrderId === payment.razorpayOrderId && query.subscriber === subscriberId ? payment : null;
        SubscriptionPayment.findOneAndUpdate = async (_query, update) => {
            payment.checkoutAttemptCounter += update.$inc.checkoutAttemptCounter;
            return payment;
        };
        SubscriptionCheckoutAttempt.create = async (doc) => { const attempt = { ...doc }; attempts.push(attempt); return attempt; };
        SubscriptionCheckoutAttempt.findOne = async (query) => attempts.find((item) => item.attemptId === query.attemptId && item.subscriber === query.subscriber) || null;
        SubscriptionCheckoutAttempt.updateOne = async (query, update) => {
            const attempt = attempts.find((item) => item._id === query._id);
            Object.assign(attempt, update.$set);
            return { modifiedCount: 1 };
        };

        const created = await recordSubscriptionCheckoutAttemptService({
            userId: subscriberId, subscriberRole: "creator", orderId: payment.razorpayOrderId, event: "initiated"
        });
        assert.equal(created.attemptNumber, 1);
        await recordSubscriptionCheckoutAttemptService({
            userId: subscriberId, subscriberRole: "creator", orderId: payment.razorpayOrderId,
            attemptId: created.attemptId, event: "opened"
        });
        await recordSubscriptionCheckoutAttemptService({
            userId: subscriberId, subscriberRole: "creator", orderId: payment.razorpayOrderId,
            attemptId: created.attemptId, event: "user_closed"
        });

        assert.equal(attempts.length, 1);
        assert.equal(attempts[0].outcome, "user_closed");
        assert.ok(attempts[0].openedAt);
        assert.ok(attempts[0].closedAt);
        assert.equal(payment.razorpayOrderId, "order_attempt_test");
        assert.equal(payment.amount, 99);
        assert.deepEqual(payment.checkoutSnapshot, snapshot);
    } finally {
        SubscriptionPayment.findOne = originalFindOne;
        SubscriptionPayment.updateOne = originalUpdateOne;
        SubscriptionPayment.findOneAndUpdate = originalFindOneAndUpdate;
        SubscriptionCheckoutAttempt.create = originalAttemptCreate;
        SubscriptionCheckoutAttempt.findOne = originalAttemptFindOne;
        SubscriptionCheckoutAttempt.updateOne = originalAttemptUpdateOne;
        if (secret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = secret;
    }
});

test("legacy or foreign checkout orders cannot create client attempt history", async () => {
    const originalFindOne = SubscriptionPayment.findOne;
    const originalAttemptCreate = SubscriptionCheckoutAttempt.create;
    const secret = process.env.RAZORPAY_KEY_SECRET;
    const owner = new mongoose.Types.ObjectId();
    const payment = { _id: new mongoose.Types.ObjectId(), subscriber: owner, subscriberRole: "creator", razorpayOrderId: "order_legacy_attempt", checkoutSnapshot: null };
    try {
        process.env.RAZORPAY_KEY_SECRET = "attempt_test_secret";
        SubscriptionPayment.findOne = async (query) => query.subscriber?.toString() === owner.toString() ? payment : null;
        SubscriptionCheckoutAttempt.create = async () => { throw new Error("attempt record must not be created"); };
        await assert.rejects(
            () => recordSubscriptionCheckoutAttemptService({ userId: owner, subscriberRole: "creator", orderId: payment.razorpayOrderId, event: "initiated" }),
            (error) => error.statusCode === 409 && /manual reconciliation/.test(error.message)
        );
        await assert.rejects(
            () => recordSubscriptionCheckoutAttemptService({ userId: new mongoose.Types.ObjectId(), subscriberRole: "creator", orderId: payment.razorpayOrderId, event: "initiated" }),
            (error) => error.statusCode === 404
        );
    } finally {
        SubscriptionPayment.findOne = originalFindOne;
        SubscriptionCheckoutAttempt.create = originalAttemptCreate;
        if (secret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = secret;
    }
});
