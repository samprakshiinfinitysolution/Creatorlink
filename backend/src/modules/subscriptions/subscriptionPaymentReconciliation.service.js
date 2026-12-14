import mongoose from "mongoose";
import SubscriptionPayment from "./subscriptionPayment.model.js";
import SubscriptionPaymentReview from "./subscriptionPaymentReview.model.js";
import { inspectSubscriptionPaymentGatewayService } from "./subscriptionPayment.service.js";
import createApiError from "../../utils/ApiError.js";

export const listSubscriptionPaymentReconciliationCasesService = async ({ subscriberRole = null, page = 1, limit = 20 } = {}) => {
    if (subscriberRole && !["brand", "creator"].includes(subscriberRole)) throw createApiError(400, "subscriberRole must be brand or creator");
    const safePage = Math.max(1, Number.parseInt(page, 10) || 1);
    const safeLimit = Math.min(50, Math.max(1, Number.parseInt(limit, 10) || 20));
    const filter = {
        ...(subscriberRole ? { subscriberRole } : {}),
        $or: [
            { checkoutSnapshot: null },
            { checkoutSnapshotSignature: { $in: ["", null] } },
            { checkoutIntentStatus: { $in: ["recovery_required", "manual_review"] } }
        ]
    };
    const [payments, total] = await Promise.all([
        SubscriptionPayment.find(filter)
            .populate("subscriber", "name email role")
            .populate("brand", "name email role")
            .populate("plan", "name slug targetRole version")
            .sort({ updatedAt: -1 })
            .skip((safePage - 1) * safeLimit)
            .limit(safeLimit)
            .lean(),
        SubscriptionPayment.countDocuments(filter)
    ]);
    const paymentIds = payments.map((payment) => payment._id);
    const reviews = paymentIds.length
        ? await SubscriptionPaymentReview.find({ payment: { $in: paymentIds } }).sort({ createdAt: 1 }).lean()
        : [];
    const byPayment = new Map();
    for (const review of reviews) {
        const key = String(review.payment);
        if (!byPayment.has(key)) byPayment.set(key, []);
        byPayment.get(key).push(review);
    }
    const cases = await Promise.all(payments.map(async (payment) => {
        const gateway = await inspectSubscriptionPaymentGatewayService(payment);
        const history = byPayment.get(String(payment._id)) || [];
        const identity = payment.subscriberRole === "creator" ? payment.subscriber : (payment.brand || payment.subscriber);
        return {
            paymentId: payment._id,
            subscriberRole: payment.subscriberRole || "brand",
            subscriber: identity ? {
                id: identity._id || identity,
                name: identity.name || "Unavailable",
                email: identity.email || ""
            } : null,
            plan: payment.plan ? { id: payment.plan._id, name: payment.plan.name, targetRole: payment.plan.targetRole } : null,
            order: {
                id: payment.razorpayOrderId || "",
                intentReference: payment.checkoutIntentId || "",
                amount: payment.amount,
                currency: payment.currency,
                billingCycle: payment.billingCycle,
                localStatus: payment.status,
                checkoutResolution: payment.checkoutResolution,
                createdAt: payment.createdAt,
                paidAt: payment.paidAt,
                paymentId: payment.razorpayPaymentId || ""
            },
            termsVerifiable: Boolean(gateway.termsVerifiable),
            gateway,
            reviewStatus: history.at(-1)?.decision || "pending_review",
            reviewHistory: history
        };
    }));
    return { cases, pagination: { page: safePage, limit: safeLimit, total, totalPages: Math.max(1, Math.ceil(total / safeLimit)) } };
};

export const recordSubscriptionPaymentAdminReviewService = async (adminId, paymentId, {
    decision,
    reason,
    evidenceReference = "",
    confirmation,
    idempotencyKey
} = {}) => {
    const allowedDecisions = ["request_evidence", "fulfillment_review", "refund_review", "no_financial_action"];
    if (!mongoose.isValidObjectId(paymentId)) throw createApiError(400, "Valid payment record ID is required");
    if (!allowedDecisions.includes(decision)) throw createApiError(400, "Unsupported payment reconciliation decision");
    if (typeof reason !== "string" || reason.trim().length < 10) throw createApiError(400, "A review reason of at least 10 characters is required");
    if (confirmation !== "CONFIRM REVIEW ONLY") throw createApiError(400, "Explicit confirmation 'CONFIRM REVIEW ONLY' is required");
    if (typeof idempotencyKey !== "string" || idempotencyKey.length < 12 || idempotencyKey.length > 120) {
        throw createApiError(400, "A unique idempotencyKey is required for this review action");
    }
    if (["fulfillment_review", "refund_review"].includes(decision) && String(evidenceReference).trim().length < 4) {
        throw createApiError(400, "An evidence or finance ticket reference is required for fulfillment/refund review");
    }
    const payment = await SubscriptionPayment.findById(paymentId).populate("plan");
    if (!payment) throw createApiError(404, "Subscription payment record not found");
    const subscriber = payment.subscriberRole === "creator" ? payment.subscriber : (payment.brand || payment.subscriber);
    const gateway = await inspectSubscriptionPaymentGatewayService(payment);
    const review = await SubscriptionPaymentReview.findOneAndUpdate(
        { idempotencyKey },
        { $setOnInsert: {
            caseKey: String(payment._id),
            payment: payment._id,
            subscriber: subscriber || null,
            subscriberRole: payment.subscriberRole || "brand",
            razorpayOrderId: payment.razorpayOrderId || "",
            actorType: "admin",
            actor: adminId,
            eventType: "admin_decision",
            decision,
            reason: reason.trim().slice(0, 1000),
            evidenceReference: String(evidenceReference || "").trim().slice(0, 300),
            termsVerifiable: Boolean(gateway.termsVerifiable),
            gatewaySnapshot: gateway,
            confirmed: true,
            idempotencyKey
        } },
        { upsert: true, new: true, runValidators: true }
    );
    return {
        review,
        financialActionPerformed: false,
        paymentStatusChanged: false,
        creditsGranted: false,
        note: "This records an administrative review decision only. It does not activate, fulfill, refund, or alter the payment."
    };
};

export const getSubscriptionPaymentReviewHistoryService = async (paymentId) => {
    if (!mongoose.isValidObjectId(paymentId)) throw createApiError(400, "Valid payment record ID is required");
    const history = await SubscriptionPaymentReview.find({ payment: paymentId })
        .populate("actor", "name email role")
        .sort({ createdAt: 1 })
        .lean();
    return history;
};
