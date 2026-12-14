import asyncHandler from "../../utils/asyncHandler.js";
import sendResponse from "../../utils/response.js";
import createApiError from "../../utils/ApiError.js";
import {
    createSubscriptionOrderService,
    recordSubscriptionCheckoutAttemptService,
    verifySubscriptionPaymentService,
    handleSubscriptionWebhookService
} from "./subscriptionPayment.service.js";

/**
 * Creates a Razorpay payment order for the selected subscription plan and billing cycle.
 * POST /api/subscriptions/payment/order
 */
export const createSubscriptionOrder = asyncHandler(async (req, res) => {
    const userId = req.user.userId || req.user._id;
    const { planId, billingCycle, resumeOrderId } = req.body;

    if (!planId) {
        throw createApiError(400, "Plan ID is required");
    }
    if (!billingCycle || !["monthly", "yearly"].includes(billingCycle)) {
        throw createApiError(400, "Valid billing cycle ('monthly' or 'yearly') is required");
    }

    const orderData = await createSubscriptionOrderService({
        userId,
        brandId: userId, // Preserve backward compatibility for callers/tests passing brandId
        planId,
        billingCycle,
        resumeOrderId
    });

    return sendResponse(
        res,
        200,
        "Subscription payment order created successfully",
        orderData
    );
});

/**
 * Verifies Razorpay payment signature and activates the purchased subscription.
 * POST /api/subscriptions/payment/verify
 */
export const verifySubscriptionPayment = asyncHandler(async (req, res) => {
    const userId = req.user.userId || req.user._id;
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        throw createApiError(400, "razorpay_order_id, razorpay_payment_id, and razorpay_signature are required");
    }

    const result = await verifySubscriptionPaymentService({
        userId,
        brandId: userId,
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    });

    return sendResponse(
        res,
        200,
        result.alreadyVerified
            ? "Payment already verified and subscription is active"
            : result.manualReviewRequired
                ? "Payment is captured, but purchase terms require manual review. No subscription or credits were activated."
                : "Subscription payment verified and plan activated successfully",
        result
    );
});

/** Records a browser-observed checkout lifecycle event; never marks a payment successful. */
export const recordSubscriptionCheckoutAttempt = asyncHandler(async (req, res) => {
    const userId = req.user.userId || req.user._id;
    const result = await recordSubscriptionCheckoutAttemptService({
        userId,
        subscriberRole: req.user.role,
        orderId: req.body.orderId,
        attemptId: req.body.attemptId,
        event: req.body.event,
        failureCode: req.body.failureCode,
        gatewayPaymentId: req.body.gatewayPaymentId
    });
    return sendResponse(res, 200, "Checkout attempt event recorded", result);
});

/**
 * Webhook handler for asynchronous Razorpay payment events.
 * POST /api/subscriptions/payment/webhook
 */
export const handleSubscriptionWebhook = asyncHandler(async (req, res) => {
    const signature = req.headers["x-razorpay-signature"] || "";
    if (!req.rawBody || !Buffer.isBuffer(req.rawBody)) {
        throw createApiError(
            400,
            "Raw request body is missing or invalid. Webhook signature verification requires original unparsed Buffer."
        );
    }

    const result = await handleSubscriptionWebhookService(req.rawBody, signature);

    return res.status(200).json({
        status: "ok",
        ...result
    });
});

export default {
    createSubscriptionOrder,
    recordSubscriptionCheckoutAttempt,
    verifySubscriptionPayment,
    handleSubscriptionWebhook
};

