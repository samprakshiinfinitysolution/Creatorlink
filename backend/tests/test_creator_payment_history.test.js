import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import {
    getCreatorSubscriptionPayments,
    getCreatorCreditTransactions
} from "../src/modules/subscriptions/subscription.controller.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import SubscriptionCheckoutAttempt from "../src/modules/subscriptions/subscriptionCheckoutAttempt.model.js";
import CreditTransaction from "../src/modules/subscriptions/creditTransaction.model.js";

test("getCreatorSubscriptionPayments scopes strictly to creatorId and subscriberRole='creator' with pagination", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const origFind = SubscriptionPayment.find;
    const origCount = SubscriptionPayment.countDocuments;
    const origAttemptFind = SubscriptionCheckoutAttempt.find;

    let capturedFilter = null;
    let capturedSkip = null;
    let capturedLimit = null;

    SubscriptionPayment.find = (filter) => {
        capturedFilter = filter;
        return {
            populate: () => ({
                sort: () => ({
                    skip: (s) => {
                        capturedSkip = s;
                        return {
                            limit: (l) => {
                                capturedLimit = l;
                                return {
                                    lean: async () => [
                                        {
                                            _id: new mongoose.Types.ObjectId(),
                                            amount: 99,
                                            currency: "INR",
                                            billingCycle: "monthly",
                                            status: "captured",
                                            razorpayPaymentId: "pay_123",
                                            plan: { name: "Starter Membership" }
                                        }
                                    ]
                                };
                            }
                        };
                    }
                })
            })
        };
    };
    SubscriptionPayment.countDocuments = async (filter) => {
        assert.deepEqual(filter, { subscriber: creatorId, subscriberRole: "creator" });
        return 6;
    };
    SubscriptionCheckoutAttempt.find = (filter) => ({
        sort: () => ({ lean: async () => [{ payment: filter.payment.$in[0], attemptId: "attempt_1", attemptNumber: 1, outcome: "user_closed" }] })
    });

    try {
        const req = { user: { userId: creatorId }, query: { page: "2", limit: "5" } };
        let statusCode = null;
        let body = null;
        await new Promise((resolve, reject) => {
            const res = {
                status(code) { statusCode = code; return this; },
                json(payload) { body = payload; resolve(); return this; }
            };
            getCreatorSubscriptionPayments(req, res, (err) => { if (err) reject(err); });
        });
        assert.equal(statusCode, 200);
        assert.deepEqual(capturedFilter, { subscriber: creatorId, subscriberRole: "creator" });
        assert.equal(capturedSkip, 5);
        assert.equal(capturedLimit, 5);
        assert.equal(body.data.payments.length, 1);
        assert.equal(body.data.pagination.total, 6);
        assert.equal(body.data.pagination.totalPages, 2);
        assert.equal(body.data.payments[0].checkoutAttempts[0].outcome, "user_closed");
    } finally {
        SubscriptionPayment.find = origFind;
        SubscriptionPayment.countDocuments = origCount;
        SubscriptionCheckoutAttempt.find = origAttemptFind;
    }
});

test("getCreatorCreditTransactions scopes strictly to creatorId with capped pagination", async () => {
    const creatorId = new mongoose.Types.ObjectId();
    const origFind = CreditTransaction.find;
    const origCount = CreditTransaction.countDocuments;
    let capturedFilter = null;
    let capturedCountFilter = null;
    let capturedLimit = null;

    CreditTransaction.find = (filter) => {
        capturedFilter = filter;
        return {
            sort: () => ({
                skip: () => ({
                    limit: (l) => {
                        capturedLimit = l;
                        return {
                            lean: async () => [
                                {
                                    _id: new mongoose.Types.ObjectId(),
                                    type: "subscription_grant",
                                    amount: 15,
                                    balanceAfter: 15,
                                    reason: "Starter",
                                    createdAt: new Date()
                                }
                            ]
                        };
                    }
                })
            })
        };
    };
    CreditTransaction.countDocuments = async (filter) => {
        capturedCountFilter = filter;
        return 1;
    };

    try {
        const req = { user: { userId: creatorId }, query: { page: "1", limit: "100" } };
        let statusCode = null;
        let body = null;
        await new Promise((resolve, reject) => {
            const res = {
                status(c) { statusCode = c; return this; },
                json(b) { body = b; resolve(); return this; }
            };
            getCreatorCreditTransactions(req, res, (err) => { if (err) reject(err); });
        });
        assert.equal(statusCode, 200);
        assert.deepEqual(capturedFilter, { creator: creatorId });
        assert.deepEqual(capturedCountFilter, { creator: creatorId });
        assert.equal(capturedLimit, 50);
        assert.equal(body.data.transactions.length, 1);
    } finally {
        CreditTransaction.find = origFind;
        CreditTransaction.countDocuments = origCount;
    }
});
