import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import Auth from "../src/modules/auth/auth.model.js";
import SubscriptionPlan from "../src/modules/subscriptions/plan.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import { createSubscriptionOrderService } from "../src/modules/subscriptions/subscriptionPayment.service.js";

test("concurrent Creator checkout requests create only one Razorpay order", async () => {
    const originals = {
        planFindById: SubscriptionPlan.findById,
        authFindById: Auth.findById,
        subscriptionFindOne: Subscription.findOne,
        subscriptionFindOneAndUpdate: Subscription.findOneAndUpdate,
        subscriptionUpdateOne: Subscription.updateOne,
        paymentFind: SubscriptionPayment.find,
        paymentFindOne: SubscriptionPayment.findOne,
        paymentCreate: SubscriptionPayment.create,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET
    };

    const creatorId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    const subscription = { _id: new mongoose.Types.ObjectId() };
    const user = { _id: creatorId, role: "creator", name: "Creator", email: "creator@example.test" };
    let lockToken = "";
    let orderCalls = 0;
    let paymentCreates = 0;
    let signalOrderStarted;
    let releaseOrder;
    const orderStarted = new Promise((resolve) => { signalOrderStarted = resolve; });
    const holdOrder = new Promise((resolve) => { releaseOrder = resolve; });

    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        SubscriptionPlan.findById = async () => ({
            _id: planId, name: "Creator Plus", slug: "creator-plus", version: 2,
            targetRole: "creator", isActive: true, priceMonthly: 99, priceYearly: 999,
            currency: "INR", monthlyApplicationCredits: 15, features: []
        });
        Auth.findById = () => ({ select: async () => user });
        SubscriptionPayment.find = () => ({ populate: async () => [] });
        SubscriptionPayment.findOne = () => ({ lean: async () => null });
        SubscriptionPayment.create = async (doc) => {
            paymentCreates += 1;
            return { _id: new mongoose.Types.ObjectId(), ...doc };
        };
        SubscriptionPayment.updateOne = async () => ({ modifiedCount: 1 });
        Subscription.findOne = async () => subscription;
        Subscription.findOneAndUpdate = async (filter, update) => {
            if (filter._id) {
                if (lockToken) return null;
                lockToken = update.$set.checkoutLockToken;
                return subscription;
            }
            return subscription;
        };
        Subscription.updateOne = async (filter) => {
            if (filter.checkoutLockToken === lockToken) lockToken = "";
            return { modifiedCount: 1 };
        };
        Razorpay.prototype.addResources = function () {
            this.orders = {
                create: async (options) => {
                    orderCalls += 1;
                    signalOrderStarted();
                    await holdOrder;
                    return { id: "order_creator_serialized", status: "created", ...options };
                }
            };
        };

        const params = { userId: creatorId, planId, billingCycle: "monthly" };
        const firstRequest = createSubscriptionOrderService(params);
        await orderStarted;
        await assert.rejects(
            () => createSubscriptionOrderService(params),
            (error) => error.statusCode === 409 && /checkout is being created/.test(error.message)
        );
        releaseOrder();
        const result = await firstRequest;

        assert.equal(result.orderId, "order_creator_serialized");
        assert.equal(orderCalls, 1);
        assert.equal(paymentCreates, 1);
        assert.equal(lockToken, "");
    } finally {
        releaseOrder();
        SubscriptionPlan.findById = originals.planFindById;
        Auth.findById = originals.authFindById;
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
