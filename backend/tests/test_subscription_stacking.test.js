import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import Subscription from "../src/modules/subscriptions/subscription.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import BrandProfile from "../src/modules/brand/profile/profile.model.js";
import Notification from "../src/modules/notifications/notification.model.js";
import {
    executeSubscriptionActivation,
    makeCheckoutSnapshotSignature
} from "../src/modules/subscriptions/subscriptionPayment.service.js";
import { promoteNextQueuedSubscription } from "../src/modules/subscriptions/expiry.service.js";

test("Subscription model supports queuedSubscriptions array with required stacking fields", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const planId = new mongoose.Types.ObjectId();
    const paymentId = new mongoose.Types.ObjectId();
    const start = new Date("2027-01-01T00:00:00.000Z");
    const end = new Date("2027-12-31T00:00:00.000Z");
    const qStart = new Date("2027-12-31T00:00:00.000Z");
    const qEnd = new Date("2028-01-30T00:00:00.000Z");

    const sub = new Subscription({
        brand: brandId,
        subscriber: brandId,
        subscriberRole: "brand",
        plan: planId,
        planSnapshot: { name: "Pro", slug: "pro", price: 9999, billingCycle: "yearly" },
        status: "active",
        billingCycle: "yearly",
        currentPeriodStart: start,
        currentPeriodEnd: end,
        queuedSubscriptions: [
            {
                plan: planId,
                planSnapshot: { name: "Starter", slug: "starter", monthlyCredits: 10 },
                billingCycle: "monthly",
                paymentId,
                razorpayOrderId: "order_1",
                razorpayPaymentId: "pay_1",
                scheduledStartDate: qStart,
                scheduledEndDate: qEnd,
                status: "queued",
                creditsGranted: false
            }
        ]
    });

    await sub.validate();
    assert.equal(sub.queuedSubscriptions.length, 1);
    assert.equal(sub.queuedSubscriptions[0].status, "queued");
    assert.equal(sub.queuedSubscriptions[0].creditsGranted, false);
});

process.env.RAZORPAY_KEY_SECRET = process.env.RAZORPAY_KEY_SECRET || "test_rzp_secret";

test("executeSubscriptionActivation queues sequential periods for active Brand and Creator subscriptions", async () => {
    const origPayFindById = SubscriptionPayment.findById;
    const origSubFindById = Subscription.findById;
    const origBrandProfileFindOne = BrandProfile.findOne;
    const origNotifFindOne = Notification.findOne;
    const origNotifCreate = Notification.create;

    try {
        const brandId = new mongoose.Types.ObjectId();
        BrandProfile.findOne = () => ({
            select() {
                return this;
            },
            session: async () => ({ _id: new mongoose.Types.ObjectId(), user: brandId, isOnboarded: true })
        });
        Notification.findOne = async () => null;
        Notification.create = async (docs) => docs;
        const planId = new mongoose.Types.ObjectId();
        const payId1 = new mongoose.Types.ObjectId();
        const payId2 = new mongoose.Types.ObjectId();
        const subId = new mongoose.Types.ObjectId();

        const activeEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        const subDoc = {
            _id: subId,
            brand: brandId,
            subscriber: brandId,
            subscriberRole: "brand",
            status: "active",
            billingCycle: "monthly",
            currentPeriodStart: new Date(),
            currentPeriodEnd: activeEnd,
            queuedSubscriptions: [],
            save: async () => subDoc
        };

        const makePayment = (id, cycle) => {
            const checkoutSnapshot = {
                planId: String(planId),
                planName: "Pro",
                planSlug: "pro",
                planVersion: 1,
                targetRole: "brand",
                billingCycle: cycle,
                amount: cycle === "yearly" ? 9999 : 999,
                currency: "INR",
                monthlyCredits: 20,
                monthlyContactQuota: 20,
                monthlyApplicationCredits: 0,
                features: []
            };
            return {
                _id: id,
                brand: brandId,
                subscriber: brandId,
                subscriberRole: "brand",
                subscription: subId,
                plan: {
                    _id: planId,
                    name: "Pro",
                    slug: "pro",
                    targetRole: "brand",
                    monthlyCredits: 20,
                    monthlyContactQuota: 20,
                    features: []
                },
                amount: cycle === "yearly" ? 9999 : 999,
                currency: "INR",
                billingCycle: cycle,
                checkoutSnapshot,
                checkoutSnapshotSignature: makeCheckoutSnapshotSignature(checkoutSnapshot),
                status: "pending",
                razorpayOrderId: `order_${id}`,
                razorpayPaymentId: "",
                save: async () => {}
            };
        };

        let currentPayment = makePayment(payId1, "yearly");
        SubscriptionPayment.findById = () => ({
            populate: () => ({ session: async () => currentPayment })
        });
        Subscription.findById = () => ({ session: async () => subDoc });

        const mockSession = { inTransaction: () => true };
        const res1 = await executeSubscriptionActivation({
            payment: currentPayment,
            plan: currentPayment.plan,
            razorpayPaymentId: "rzp_pay_1",
            session: mockSession
        });

        assert.equal(res1.isSuccess, true);
        assert.equal(subDoc.queuedSubscriptions.length, 1);
        assert.equal(
            new Date(subDoc.queuedSubscriptions[0].scheduledStartDate).getTime(),
            activeEnd.getTime()
        );

        // Second queued purchase (monthly) starts after the first queued yearly ends
        currentPayment = makePayment(payId2, "monthly");
        const res2 = await executeSubscriptionActivation({
            payment: currentPayment,
            plan: currentPayment.plan,
            razorpayPaymentId: "rzp_pay_2",
            session: mockSession
        });
        assert.equal(res2.isSuccess, true);
        assert.equal(subDoc.queuedSubscriptions.length, 2);
        assert.equal(
            new Date(subDoc.queuedSubscriptions[1].scheduledStartDate).getTime(),
            new Date(subDoc.queuedSubscriptions[0].scheduledEndDate).getTime()
        );

        // Duplicate webhook/paymentId does not create a 3rd entry
        currentPayment.status = "captured";
        currentPayment.razorpayPaymentId = "rzp_pay_2";
        const dup = await executeSubscriptionActivation({
            payment: currentPayment,
            plan: currentPayment.plan,
            razorpayPaymentId: "rzp_pay_2",
            session: mockSession
        });
        assert.equal(dup.alreadyVerified, true);
        assert.equal(subDoc.queuedSubscriptions.length, 2);
    } finally {
        SubscriptionPayment.findById = origPayFindById;
        Subscription.findById = origSubFindById;
        BrandProfile.findOne = origBrandProfileFindOne;
        Notification.findOne = origNotifFindOne;
        Notification.create = origNotifCreate;
    }
});

test("promoteNextQueuedSubscription returns false when no queued plans exist", async () => {
    const result = await promoteNextQueuedSubscription({ queuedSubscriptions: [] });
    assert.equal(result, false);
});
