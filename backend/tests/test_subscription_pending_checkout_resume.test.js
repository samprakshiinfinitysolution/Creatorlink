import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import Auth from "../src/modules/auth/auth.model.js";
import BrandProfile from "../src/modules/brand/profile/profile.model.js";
import SubscriptionPlan from "../src/modules/subscriptions/plan.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import { createSubscriptionOrderService } from "../src/modules/subscriptions/subscriptionPayment.service.js";

test("Brand and Creator checkout resume one matching, signed, payable order", async () => {
    const originals = {
        planFindById: SubscriptionPlan.findById,
        authFindById: Auth.findById,
        profileFindOne: BrandProfile.findOne,
        paymentFind: SubscriptionPayment.find,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET
    };
    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        for (const role of ["brand", "creator"]) {
            const subscriberId = new mongoose.Types.ObjectId();
            const planId = new mongoose.Types.ObjectId();
            const paymentId = new mongoose.Types.ObjectId();
            const payment = {
                _id: paymentId,
                subscriber: subscriberId,
                ...(role === "brand" ? { brand: subscriberId } : {}),
                subscriberRole: role,
                subscription: new mongoose.Types.ObjectId(),
                plan: { _id: planId },
                amount: 99,
                currency: "INR",
                billingCycle: "monthly",
                razorpayOrderId: `order_${role}_resume`,
                status: "pending",
                createdAt: new Date(),
                checkoutSnapshot: {
                    planId: planId.toString(),
                    planVersion: 4,
                    planName: `${role} Starter`,
                    planSlug: `${role}-starter`,
                    targetRole: role,
                    billingCycle: "monthly",
                    amount: 99,
                    currency: "INR",
                    monthlyCreditQuantity: 15,
                    creditQuantity: 15,
                    features: []
                }
            };
            payment.checkoutSnapshotSignature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
                .update(JSON.stringify(payment.checkoutSnapshot)).digest("hex");
            let newOrderCalls = 0;

            SubscriptionPlan.findById = async () => ({
                _id: planId,
                name: payment.checkoutSnapshot.planName,
                slug: payment.checkoutSnapshot.planSlug,
                version: 4,
                targetRole: role,
                isActive: true,
                priceMonthly: 99,
                priceYearly: 999,
                currency: "INR",
                monthlyCredits: role === "brand" ? 15 : 0,
                monthlyApplicationCredits: role === "creator" ? 15 : 0,
                features: []
            });
            Auth.findById = () => ({ select: async () => ({
                _id: subscriberId, role, name: `${role} User`, email: `${role}@example.test`
            }) });
            BrandProfile.findOne = () => ({ select: async () => ({ isOnboarded: true }) });
            SubscriptionPayment.find = () => ({ populate: async () => [payment] });
            SubscriptionPayment.updateOne = async () => ({ modifiedCount: 0 });
            Razorpay.prototype.addResources = function () {
                this.orders = {
                    fetch: async () => ({
                        id: payment.razorpayOrderId,
                        status: "created",
                        amount: 9900,
                        currency: "INR",
                        notes: {
                            subscriberId: subscriberId.toString(),
                            ...(role === "brand" ? { brandId: subscriberId.toString() } : { creatorId: subscriberId.toString() }),
                            subscriberRole: role,
                            planId: planId.toString(),
                            billingCycle: "monthly",
                            planVersion: "4",
                            creditQuantity: "15",
                            checkoutSnapshotSignature: payment.checkoutSnapshotSignature
                        }
                    }),
                    fetchPayments: async () => ({ items: [] }),
                    create: async () => { newOrderCalls += 1; throw new Error("must resume existing order"); }
                };
            };

            const selectedCycle = role === "brand" ? "yearly" : "monthly";
            const resumed = await createSubscriptionOrderService({ userId: subscriberId, planId, billingCycle: selectedCycle });
            assert.equal(resumed.orderId, payment.razorpayOrderId);
            assert.equal(resumed.paymentId.toString(), paymentId.toString());
            assert.equal(resumed.resumedExistingOrder, true);
            assert.equal(resumed.plan.targetRole, role);
            if (role === "brand") {
                assert.equal(resumed.requiresResumeConfirmation, true);
                assert.equal(resumed.plan.billingCycle, "monthly");
                assert.equal(resumed.plan.amount, 99);
                const confirmed = await createSubscriptionOrderService({
                    userId: subscriberId, planId, billingCycle: "yearly", resumeOrderId: payment.razorpayOrderId
                });
                assert.equal(confirmed.orderId, payment.razorpayOrderId);
                assert.equal(confirmed.requiresResumeConfirmation, false);
                assert.equal(confirmed.plan.billingCycle, "monthly");
                assert.equal(confirmed.plan.amount, 99);
            }
            assert.equal(newOrderCalls, 0);
        }
    } finally {
        SubscriptionPlan.findById = originals.planFindById;
        Auth.findById = originals.authFindById;
        BrandProfile.findOne = originals.profileFindOne;
        SubscriptionPayment.find = originals.paymentFind;
        SubscriptionPayment.updateOne = originals.paymentUpdateOne;
        Razorpay.prototype.addResources = originals.addResources;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});

test("a temporary gateway error produces a retryable 503 rather than an unverifiable-order 409", async () => {
    const originals = {
        planFindById: SubscriptionPlan.findById,
        authFindById: Auth.findById,
        paymentFind: SubscriptionPayment.find,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET
    };
    const subscriberId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    let gatewayError;
    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        SubscriptionPlan.findById = async () => ({ _id: planId, isActive: true, targetRole: "creator", priceMonthly: 99, monthlyApplicationCredits: 15 });
        Auth.findById = () => ({ select: async () => ({ _id: subscriberId, role: "creator" }) });
        SubscriptionPayment.find = () => ({ populate: async () => [{
            _id: new mongoose.Types.ObjectId(), subscriber: subscriberId, subscriberRole: "creator",
            plan: { _id: planId }, amount: 99, currency: "INR", billingCycle: "monthly",
            razorpayOrderId: "order_gateway_temporarily_unavailable", status: "pending"
        }] });
        Razorpay.prototype.addResources = function () {
            this.orders = {
                fetch: async () => { throw gatewayError; },
                fetchPayments: async () => ({ items: [] })
            };
        };

        gatewayError = new Error("temporary gateway outage");
        gatewayError.statusCode = 503;
        await assert.rejects(
            () => createSubscriptionOrderService({ userId: subscriberId, planId, billingCycle: "monthly" }),
            (error) => error.statusCode === 503 && /retry in a few minutes/.test(error.message)
        );

        gatewayError = new Error("Razorpay order was not found");
        gatewayError.statusCode = 400;
        gatewayError.error = { code: "BAD_REQUEST_ERROR", description: "The id provided does not exist" };
        await assert.rejects(
            () => createSubscriptionOrderService({ userId: subscriberId, planId, billingCycle: "monthly" }),
            (error) => error.statusCode === 409 && /manual reconciliation/.test(error.message)
        );
    } finally {
        SubscriptionPlan.findById = originals.planFindById;
        Auth.findById = originals.authFindById;
        SubscriptionPayment.find = originals.paymentFind;
        Razorpay.prototype.addResources = originals.addResources;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});

test("Creator legacy or invalid-HMAC orders show a reference and never create a second order", async () => {
    const originals = {
        planFindById: SubscriptionPlan.findById,
        authFindById: Auth.findById,
        paymentFind: SubscriptionPayment.find,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET
    };
    const subscriberId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    let newOrderCalls = 0;
    let currentPayment;
    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        SubscriptionPlan.findById = async () => ({
            _id: planId, name: "Starter", slug: "starter", version: 5, targetRole: "creator",
            isActive: true, priceMonthly: 99, priceYearly: 1, currency: "INR", monthlyApplicationCredits: 15
        });
        Auth.findById = () => ({ select: async () => ({ _id: subscriberId, role: "creator", name: "Creator", email: "creator@example.test" }) });
        SubscriptionPayment.updateOne = async () => ({ modifiedCount: 0 });
        Razorpay.prototype.addResources = function () {
            this.orders = {
                fetch: async (orderId) => ({
                    id: orderId, status: "created", amount: 9900, currency: "INR",
                    notes: {
                        subscriberId: subscriberId.toString(), creatorId: subscriberId.toString(),
                        subscriberRole: "creator", planId: planId.toString(), billingCycle: "monthly",
                        planVersion: "5", creditQuantity: "15", checkoutSnapshotSignature: currentPayment.checkoutSnapshotSignature
                    }
                }),
                fetchPayments: async () => ({ items: [] }),
                create: async () => { newOrderCalls += 1; return { id: "must_not_create" }; }
            };
        };

        for (const invalidMode of ["missing", "tampered"]) {
            currentPayment = {
                _id: new mongoose.Types.ObjectId(), subscriber: subscriberId, subscriberRole: "creator",
                subscription: new mongoose.Types.ObjectId(), plan: { _id: planId }, amount: 99, currency: "INR",
                billingCycle: "monthly", razorpayOrderId: `order_creator_${invalidMode}`, status: "pending"
            };
            if (invalidMode === "tampered") {
                currentPayment.checkoutSnapshot = {
                    planId: planId.toString(), planVersion: 5, planName: "Starter", planSlug: "starter",
                    targetRole: "creator", billingCycle: "monthly", amount: 99, currency: "INR",
                    monthlyCreditQuantity: 15, creditQuantity: 15, features: []
                };
                currentPayment.checkoutSnapshotSignature = "0".repeat(64);
            }
            SubscriptionPayment.find = () => ({ populate: async () => [currentPayment] });
            await assert.rejects(
                () => createSubscriptionOrderService({ userId: subscriberId, planId, billingCycle: "yearly" }),
                (error) => error.statusCode === 409 &&
                    error.message.includes(currentPayment.razorpayOrderId) &&
                    /manual reconciliation/.test(error.message)
            );
        }
        assert.equal(newOrderCalls, 0);
    } finally {
        SubscriptionPlan.findById = originals.planFindById;
        Auth.findById = originals.authFindById;
        SubscriptionPayment.find = originals.paymentFind;
        SubscriptionPayment.updateOne = originals.paymentUpdateOne;
        Razorpay.prototype.addResources = originals.addResources;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});

test("terminal Brand and Creator orders resolve before a fresh order is created", async () => {
    const originals = {
        planFindById: SubscriptionPlan.findById,
        authFindById: Auth.findById,
        profileFindOne: BrandProfile.findOne,
        subscriptionFindOne: Subscription.findOne,
        subscriptionFindOneAndUpdate: Subscription.findOneAndUpdate,
        subscriptionUpdateOne: Subscription.updateOne,
        paymentFind: SubscriptionPayment.find,
        paymentFindOne: SubscriptionPayment.findOne,
        paymentUpdateOne: SubscriptionPayment.updateOne,
        paymentCreate: SubscriptionPayment.create,
        addResources: Razorpay.prototype.addResources,
        keyId: process.env.RAZORPAY_KEY_ID,
        keySecret: process.env.RAZORPAY_KEY_SECRET
    };
    try {
        process.env.RAZORPAY_KEY_ID = "test_key";
        process.env.RAZORPAY_KEY_SECRET = "test_secret";
        for (const role of ["brand", "creator"]) {
            const subscriberId = new mongoose.Types.ObjectId();
            const planId = new mongoose.Types.ObjectId();
            const subscription = {
                _id: new mongoose.Types.ObjectId(),
                checkoutLockToken: "stale-lock-token",
                checkoutLockExpiresAt: new Date(Date.now() - 60_000)
            };
            const oldPayment = {
                _id: new mongoose.Types.ObjectId(),
                subscriber: subscriberId,
                ...(role === "brand" ? { brand: subscriberId } : {}),
                subscriberRole: role,
                subscription: subscription._id,
                plan: { _id: planId },
                amount: 99,
                currency: "INR",
                billingCycle: "monthly",
                razorpayOrderId: `order_${role}_terminal`,
                status: "pending"
            };
            let newOrderCalls = 0;
            let expiredLeaseMatched = false;
            let createdPayment = null;
            SubscriptionPlan.findById = async () => ({
                _id: planId, name: "Starter", slug: "starter", version: 1, targetRole: role,
                isActive: true, priceMonthly: 99, priceYearly: 999, currency: "INR",
                monthlyCredits: role === "brand" ? 10 : 0,
                monthlyApplicationCredits: role === "creator" ? 15 : 0,
                features: []
            });
            Auth.findById = () => ({ select: async () => ({ _id: subscriberId, role, name: "User", email: "user@example.test" }) });
            BrandProfile.findOne = () => ({ select: async () => ({ isOnboarded: true }) });
            Subscription.findOne = async () => subscription;
            Subscription.findOneAndUpdate = async (filter, update) => {
                if (filter._id) {
                    expiredLeaseMatched = filter.$or.some((condition) => condition.checkoutLockExpiresAt?.$lte instanceof Date);
                    subscription.checkoutLockToken = update.$set.checkoutLockToken;
                    subscription.checkoutLockExpiresAt = update.$set.checkoutLockExpiresAt;
                    return subscription;
                }
                return subscription;
            };
            Subscription.updateOne = async (filter) => {
                if (filter.checkoutLockToken === subscription.checkoutLockToken) {
                    subscription.checkoutLockToken = "";
                    subscription.checkoutLockExpiresAt = null;
                }
                return { modifiedCount: 1 };
            };
            SubscriptionPayment.find = () => ({ populate: async () => oldPayment.checkoutResolution === "gateway_terminal" ? [] : [oldPayment] });
            SubscriptionPayment.updateOne = async (_filter, changes) => {
                Object.assign(oldPayment, changes.$set);
                return { modifiedCount: 1 };
            };
            SubscriptionPayment.findOne = () => ({ lean: async () => null });
            SubscriptionPayment.create = async (document) => {
                createdPayment = { _id: new mongoose.Types.ObjectId(), ...document };
                return createdPayment;
            };
            Razorpay.prototype.addResources = function () {
                this.orders = {
                    fetch: async () => ({
                        id: oldPayment.razorpayOrderId, status: "failed", amount: 9900, currency: "INR",
                        notes: {
                            subscriberId: subscriberId.toString(),
                            ...(role === "brand" ? { brandId: subscriberId.toString() } : { creatorId: subscriberId.toString()}),
                            subscriberRole: role, planId: planId.toString(), billingCycle: "monthly"
                        }
                    }),
                    fetchPayments: async () => ({ items: [] }),
                    create: async (options) => {
                        newOrderCalls += 1;
                        return { id: `order_${role}_new`, status: "created", ...options };
                    }
                };
            };

            const result = await createSubscriptionOrderService({ userId: subscriberId, planId, billingCycle: "monthly" });
            assert.equal(oldPayment.checkoutResolution, "gateway_terminal");
            assert.equal(result.orderId, `order_${role}_new`);
            assert.equal(newOrderCalls, 1);
            assert.equal(expiredLeaseMatched, true);
            assert.equal(subscription.checkoutLockToken, "");
            assert.equal(createdPayment.checkoutSnapshot.billingCycle, "monthly");
            assert.equal(createdPayment.checkoutSnapshot.targetRole, role);
            const expectedSignature = crypto.createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
                .update(JSON.stringify(createdPayment.checkoutSnapshot)).digest("hex");
            assert.equal(createdPayment.checkoutSnapshotSignature, expectedSignature);
        }
    } finally {
        SubscriptionPlan.findById = originals.planFindById;
        Auth.findById = originals.authFindById;
        BrandProfile.findOne = originals.profileFindOne;
        Subscription.findOne = originals.subscriptionFindOne;
        Subscription.findOneAndUpdate = originals.subscriptionFindOneAndUpdate;
        Subscription.updateOne = originals.subscriptionUpdateOne;
        SubscriptionPayment.find = originals.paymentFind;
        SubscriptionPayment.findOne = originals.paymentFindOne;
        SubscriptionPayment.updateOne = originals.paymentUpdateOne;
        SubscriptionPayment.create = originals.paymentCreate;
        Razorpay.prototype.addResources = originals.addResources;
        if (originals.keyId === undefined) delete process.env.RAZORPAY_KEY_ID;
        else process.env.RAZORPAY_KEY_ID = originals.keyId;
        if (originals.keySecret === undefined) delete process.env.RAZORPAY_KEY_SECRET;
        else process.env.RAZORPAY_KEY_SECRET = originals.keySecret;
    }
});
