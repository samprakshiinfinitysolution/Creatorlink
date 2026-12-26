import crypto from "crypto";
import mongoose from "mongoose";
import Razorpay from "razorpay";
import SubscriptionPlan from "./plan.model.js";
import Subscription from "./subscription.model.js";
import SubscriptionPayment from "./subscriptionPayment.model.js";
import SubscriptionCheckoutAttempt from "./subscriptionCheckoutAttempt.model.js";
import SubscriptionPaymentReview from "./subscriptionPaymentReview.model.js";
import Auth from "../auth/auth.model.js";
import BrandProfile from "../brand/profile/profile.model.js";
import { createNotificationService } from "../notifications/notification.service.js";
import { calculateMonthlyAnniversaryDate, grantCreatorSubscriptionCreditsService } from "./creatorCredit.service.js";
import { grantBrandSubscriptionCreditsService } from "./brandCredit.service.js";
import createApiError from "../../utils/ApiError.js";

export const BRAND_CHECKOUT_LOCAL_EXPIRY_MS = 24 * 60 * 60 * 1000;
export const SUBSCRIPTION_CHECKOUT_LOCK_MS = 3 * 60 * 1000;

export const makeCheckoutSnapshotSignature = (snapshot) => {
    const secret = process.env.RAZORPAY_KEY_SECRET;
    if (!secret) throw createApiError(500, "Razorpay secret missing on backend");
    return crypto.createHmac("sha256", secret).update(JSON.stringify(snapshot)).digest("hex");
};

const hasValidCheckoutSnapshot = (payment) => {
    if (!payment.checkoutSnapshot || !payment.checkoutSnapshotSignature) return false;
    try {
        const expected = Buffer.from(makeCheckoutSnapshotSignature(payment.checkoutSnapshot), "hex");
        const actual = Buffer.from(payment.checkoutSnapshotSignature, "hex");
        return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
    } catch {
        return false;
    }
};

const acquireSubscriptionCheckoutLock = async (subscriptionId) => {
    const now = new Date();
    const token = crypto.randomUUID();
    const subscription = await Subscription.findOneAndUpdate(
        {
            _id: subscriptionId,
            $or: [
                { checkoutLockToken: { $exists: false } },
                { checkoutLockToken: "" },
                { checkoutLockExpiresAt: null },
                { checkoutLockExpiresAt: { $lte: now } }
            ]
        },
        { $set: { checkoutLockToken: token, checkoutLockExpiresAt: new Date(now.getTime() + SUBSCRIPTION_CHECKOUT_LOCK_MS) } },
        { new: true }
    );
    if (!subscription) throw createApiError(409, "Another subscription checkout is being created. Retry shortly.");
    const heartbeat = setInterval(() => {
        Subscription.updateOne(
            { _id: subscriptionId, checkoutLockToken: token },
            { $set: { checkoutLockExpiresAt: new Date(Date.now() + SUBSCRIPTION_CHECKOUT_LOCK_MS) } }
        ).catch((error) => console.error("Failed to renew subscription checkout lock:", error?.message || error));
    }, 30 * 1000);
    heartbeat.unref?.();
    return { token, heartbeat };
};

const releaseSubscriptionCheckoutLock = async (subscriptionId, lock) => {
    clearInterval(lock.heartbeat);
    await Subscription.updateOne(
        { _id: subscriptionId, checkoutLockToken: lock.token },
        { $set: { checkoutLockToken: "", checkoutLockExpiresAt: null } }
    );
};

/**
 * Returns an initialized Razorpay instance using environment credentials.
 */
const getRazorpayInstance = () => {
    const key_id = process.env.RAZORPAY_KEY_ID;
    const key_secret = process.env.RAZORPAY_KEY_SECRET;

    if (!key_id || !key_secret) {
        throw createApiError(
            500,
            "Razorpay configuration missing on backend server. Please set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment."
        );
    }

    return new Razorpay({
        key_id,
        key_secret
    });
};

const verifyGatewayPaymentAgainstOrder = async ({ payment, razorpayPaymentId }) => {
    const razorpay = getRazorpayInstance();
    let gatewayPayment;
    let gatewayOrder;
    try {
        [gatewayPayment, gatewayOrder] = await Promise.all([
            razorpay.payments.fetch(razorpayPaymentId),
            razorpay.orders.fetch(payment.razorpayOrderId)
        ]);
    } catch (error) {
        console.error("Razorpay payment reconciliation failed:", error);
        throw createApiError(502, "Unable to verify payment details with Razorpay. Please retry shortly.");
    }

    const expectedAmount = Math.round(Number(payment.amount) * 100);
    const expectedCurrency = String(payment.currency || "INR").toUpperCase();
    const expectedSubscriber = (payment.subscriber || payment.brand)?.toString();
    const expectedPlanId = payment.plan?._id?.toString?.() || payment.plan?.toString?.();
    const notes = gatewayOrder?.notes || {};
    const snapshot = payment.checkoutSnapshot;

    if (
        gatewayPayment?.id !== razorpayPaymentId ||
        gatewayPayment?.order_id !== payment.razorpayOrderId ||
        gatewayPayment?.status !== "captured" ||
        gatewayPayment?.captured !== true ||
        Number(gatewayPayment?.amount) !== expectedAmount ||
        String(gatewayPayment?.currency || "").toUpperCase() !== expectedCurrency ||
        gatewayOrder?.id !== payment.razorpayOrderId ||
        gatewayOrder?.status !== "paid" ||
        Number(gatewayOrder?.amount) !== expectedAmount ||
        String(gatewayOrder?.currency || "").toUpperCase() !== expectedCurrency ||
        notes.subscriberId !== expectedSubscriber ||
        (payment.subscriberRole === "creator" && notes.creatorId !== expectedSubscriber) ||
        (payment.subscriberRole === "brand" && notes.brandId !== expectedSubscriber) ||
        notes.subscriberRole !== payment.subscriberRole ||
        notes.planId !== expectedPlanId ||
        notes.billingCycle !== payment.billingCycle ||
        !hasValidCheckoutSnapshot(payment) ||
        notes.planVersion !== String(snapshot?.planVersion) ||
        notes.creditQuantity !== String(snapshot?.creditQuantity) ||
        notes.checkoutSnapshotSignature !== payment.checkoutSnapshotSignature ||
        snapshot?.planId !== expectedPlanId ||
        snapshot?.billingCycle !== payment.billingCycle ||
        Number(snapshot?.amount) !== Number(payment.amount) ||
        String(snapshot?.currency || "").toUpperCase() !== expectedCurrency
    ) {
        throw createApiError(409, "Razorpay payment details do not match the subscription order.");
    }

    return gatewayPayment;
};

const validateGatewayOrderOwnership = (payment, order) => {
    const isCreator = payment.subscriberRole === "creator";
    const subscriberId = (isCreator ? payment.subscriber : (payment.brand || payment.subscriber))?.toString();
    const planId = payment.plan?._id?.toString?.() || payment.plan?.toString?.();
    const notes = order?.notes || {};
    return Boolean(
        order?.id === payment.razorpayOrderId &&
        Number(order.amount) === Math.round(Number(payment.amount) * 100) &&
        String(order.currency || "").toUpperCase() === String(payment.currency || "INR").toUpperCase() &&
        notes.subscriberId === subscriberId &&
        (isCreator ? notes.creatorId === subscriberId : notes.brandId === subscriberId) &&
        ["brand", "creator"].includes(payment.subscriberRole) &&
        notes.subscriberRole === payment.subscriberRole &&
        notes.planId === planId &&
        notes.billingCycle === payment.billingCycle
    );
};

const getVerifiedCheckoutTerms = (payment, order) => {
    const snapshot = payment.checkoutSnapshot;
    const notes = order?.notes || {};
    const valid = Boolean(
        hasValidCheckoutSnapshot(payment) &&
        snapshot?.planId === (payment.plan?._id?.toString?.() || payment.plan?.toString?.()) &&
        snapshot?.targetRole === payment.subscriberRole &&
        snapshot?.billingCycle === payment.billingCycle &&
        Number(snapshot?.amount) === Number(payment.amount) &&
        String(snapshot?.currency || "").toUpperCase() === String(payment.currency || "INR").toUpperCase() &&
        notes.checkoutSnapshotSignature === payment.checkoutSnapshotSignature &&
        notes.planVersion === String(snapshot?.planVersion) &&
        notes.creditQuantity === String(snapshot?.creditQuantity)
    );
    if (!valid) return null;
    return {
        planId: snapshot.planId,
        planName: snapshot.planName,
        planSlug: snapshot.planSlug,
        planVersion: Number(snapshot.planVersion),
        targetRole: snapshot.targetRole,
        billingCycle: snapshot.billingCycle,
        amount: Number(snapshot.amount),
        currency: String(snapshot.currency).toUpperCase(),
        monthlyCreditQuantity: Number(snapshot.monthlyCreditQuantity),
        creditQuantity: Number(snapshot.creditQuantity)
    };
};

const makeCheckoutBlocker = ({ payment, reason, gatewayStatus = null, attempts = [], checkoutTerms = null, retryable = false }) => {
    const attemptStates = attempts.map((attempt) => String(attempt.status || "unknown").toLowerCase());
    const canRetrySameOrder = Boolean(
        checkoutTerms &&
        ["created", "attempted"].includes(String(gatewayStatus || "").toLowerCase()) &&
        (attemptStates.length === 0 || attemptStates.every((status) => ["failed", "cancelled", "canceled"].includes(status)))
    );
    return {
        paymentId: String(payment._id),
        orderId: payment.razorpayOrderId,
        subscriptionId: payment.subscription ? String(payment.subscription) : null,
        paymentStatus: payment.status,
        gatewayStatus,
        checkoutResolution: payment.checkoutResolution || "open",
        amount: Number(payment.amount),
        currency: String(payment.currency || "INR").toUpperCase(),
        billingCycle: payment.billingCycle,
        planId: payment.plan?._id?.toString?.() || payment.plan?.toString?.() || null,
        reason,
        retryable,
        canRetrySameOrder,
        checkoutTerms
    };
};

/**
 * Recover local signed checkout intents when Razorpay created an order but the
 * response/link write was interrupted. Receipt + intent note are correlation
 * only; all ownership, amount, role and signed snapshot checks are repeated.
 */
export const recoverOrphanSubscriptionOrdersService = async () => {
    const candidates = await SubscriptionPayment.find({
        razorpayOrderId: "",
        checkoutIntentStatus: { $in: ["creating", "recovery_required"] }
    }).populate("plan");
    const result = { checked: 0, linked: 0, unresolved: 0, unresolvedReferences: [], errors: [] };
    const intents = candidates.filter((payment) => payment.checkoutIntentId && payment.gatewayReceipt);
    if (!intents.length) return result;

    let razorpay;
    try {
        razorpay = getRazorpayInstance();
    } catch (error) {
        result.unresolved = intents.length;
        result.errors.push("gateway_configuration_unavailable");
        for (const payment of intents) {
            result.unresolvedReferences.push(payment.checkoutIntentId);
            console.error(`[Subscription Orphan Recovery] Gateway unavailable for internal reference ${payment.checkoutIntentId}.`);
        }
        return result;
    }

    for (const payment of intents) {
        result.checked += 1;
        try {
            const response = await razorpay.orders.fetchAll({ receipt: payment.gatewayReceipt, count: 100 });
            const receiptOrders = Array.isArray(response?.items) ? response.items : [];
            const matching = receiptOrders.filter((order) =>
                order.receipt === payment.gatewayReceipt && order.notes?.checkoutIntentId === payment.checkoutIntentId
            );
            if (matching.length !== 1) {
                result.unresolved += 1;
                result.unresolvedReferences.push(payment.checkoutIntentId);
                const newStatus = matching.length > 1 ? "manual_review" : "recovery_required";
                await SubscriptionPayment.updateOne(
                    { _id: payment._id, razorpayOrderId: "" },
                    { $set: { checkoutIntentStatus: newStatus } }
                );
                const cause = matching.length > 1 ? "multiple_gateway_orders" : "gateway_order_not_yet_visible";
                result.errors.push(cause);
                console.error(`[Subscription Orphan Recovery] ${cause} for internal reference ${payment.checkoutIntentId}; manual review remains required.`);
                continue;
            }

            const order = matching[0];
            const terms = getVerifiedCheckoutTerms(payment, order);
            if (!terms || !validateGatewayOrderOwnership(payment, order) || order.receipt !== payment.gatewayReceipt) {
                result.unresolved += 1;
                result.unresolvedReferences.push(payment.checkoutIntentId);
                result.errors.push("gateway_terms_or_ownership_mismatch");
                await SubscriptionPayment.updateOne(
                    { _id: payment._id, razorpayOrderId: "" },
                    { $set: { checkoutIntentStatus: "manual_review" } }
                );
                console.error(`[Subscription Orphan Recovery] Correlation validation failed for internal reference ${payment.checkoutIntentId}.`);
                continue;
            }

            const conflictingLocal = await SubscriptionPayment.findOne({ razorpayOrderId: order.id });
            if (conflictingLocal && String(conflictingLocal._id) !== String(payment._id)) {
                result.unresolved += 1;
                result.unresolvedReferences.push(payment.checkoutIntentId);
                result.errors.push("gateway_order_already_linked");
                await SubscriptionPayment.updateOne(
                    { _id: payment._id, razorpayOrderId: "" },
                    { $set: { checkoutIntentStatus: "manual_review" } }
                );
                console.error(`[Subscription Orphan Recovery] Gateway order ${order.id} is already linked to another local payment; internal reference ${payment.checkoutIntentId} requires review.`);
                continue;
            }

            const linkResult = await SubscriptionPayment.updateOne(
                { _id: payment._id, razorpayOrderId: "", checkoutIntentId: payment.checkoutIntentId },
                { $set: { razorpayOrderId: order.id, razorpayOrderStatus: order.status || "created", checkoutIntentStatus: "linked" } }
            );
            if (linkResult.modifiedCount) result.linked += 1;
        } catch (error) {
            result.unresolved += 1;
            result.unresolvedReferences.push(payment.checkoutIntentId);
            result.errors.push("gateway_verification_unavailable");
            console.error(`[Subscription Orphan Recovery] Verification failed for internal reference ${payment.checkoutIntentId}:`, error?.message || error);
        }
    }
    return result;
};

/** Read-only gateway inspection for the admin reconciliation queue. */
export const inspectSubscriptionPaymentGatewayService = async (payment) => {
    if (!payment?.razorpayOrderId) {
        let termsVerifiable = false;
        try { termsVerifiable = hasValidCheckoutSnapshot(payment || {}); } catch { /* configuration is unavailable */ }
        return { available: false, status: "order_not_linked", attempts: [], termsVerifiable };
    }
    try {
        const razorpay = getRazorpayInstance();
        const [order, paymentList] = await Promise.all([
            razorpay.orders.fetch(payment.razorpayOrderId),
            razorpay.orders.fetchPayments(payment.razorpayOrderId)
        ]);
        const attempts = Array.isArray(paymentList?.items) ? paymentList.items : [];
        const captured = attempts.filter((item) => item.status === "captured" || item.captured === true);
        return {
            available: true,
            orderId: order?.id || payment.razorpayOrderId,
            orderStatus: String(order?.status || "unknown").toLowerCase(),
            amount: Number(order?.amount),
            currency: String(order?.currency || "").toUpperCase(),
            amountPaid: Number(order?.amount_paid || 0),
            amountDue: Number(order?.amount_due || 0),
            attemptCount: Number(order?.attempts ?? attempts.length),
            captured: captured.length > 0,
            attempts: attempts.map((item) => ({
                id: item.id,
                status: item.status,
                captured: item.captured === true,
                amount: Number(item.amount || 0),
                currency: String(item.currency || "").toUpperCase(),
                createdAt: item.created_at ? new Date(Number(item.created_at) * 1000) : null
            })),
            ownershipVerifiable: validateGatewayOrderOwnership(payment, order),
            termsVerifiable: Boolean(getVerifiedCheckoutTerms(payment, order))
        };
    } catch (error) {
        return {
            available: false,
            orderId: payment.razorpayOrderId,
            errorCategory: [401, 403].includes(Number(error?.statusCode)) ? "gateway_authentication" : Number(error?.statusCode) === 400 ? "gateway_order_unavailable" : "gateway_unavailable",
            termsVerifiable: false,
            attempts: []
        };
    }
};

const recordUnverifiableCapturedPaymentReview = async ({ payment, gatewayOrder, attempts = [] }) => {
    const captured = attempts.find((attempt) => attempt.status === "captured" || attempt.captured === true);
    if (!captured?.id) return;
    const subscriber = payment.subscriberRole === "creator" ? payment.subscriber : (payment.brand || payment.subscriber);
    const review = {
        caseKey: String(payment._id),
        payment: payment._id,
        subscriber: subscriber || null,
        subscriberRole: payment.subscriberRole,
        razorpayOrderId: payment.razorpayOrderId,
        actorType: "system",
        actor: null,
        eventType: "case_detected",
        decision: "pending_review",
        reason: "Razorpay reports a captured payment, but the local signed purchase snapshot is missing or invalid. No activation or credits were issued.",
        evidenceReference: captured.id,
        termsVerifiable: false,
        gatewaySnapshot: {
            orderStatus: gatewayOrder?.status || "unknown",
            orderAmount: Number(gatewayOrder?.amount || 0),
            amountPaid: Number(gatewayOrder?.amount_paid || 0),
            currency: String(gatewayOrder?.currency || "").toUpperCase(),
            capturedPaymentId: captured.id,
            capturedPaymentAmount: Number(captured.amount || 0),
            capturedAt: captured.created_at ? new Date(Number(captured.created_at) * 1000) : null
        },
        idempotencyKey: `late_capture_${payment._id}_${captured.id}`
    };
    await SubscriptionPaymentReview.updateOne(
        { idempotencyKey: review.idempotencyKey },
        { $setOnInsert: review },
        { upsert: true }
    );
};

/** Reconciles unresolved Brand and Creator orders using Razorpay's current API state. */
export const reconcileSubscriptionPaymentsService = async ({ subscriberRole = null, subscriberId = null } = {}) => {
    const orphanRecovery = await recoverOrphanSubscriptionOrdersService();
    const query = {
        $or: [
            { status: "pending" },
            { status: { $in: ["failed", "cancelled", "expired"] }, razorpayOrderStatus: { $in: ["created", "attempted", "paid"] } },
            { status: { $in: ["failed", "cancelled", "expired"] }, razorpayOrderStatus: { $exists: false } }
        ],
        razorpayOrderId: { $type: "string", $ne: "" }
    };
    if (subscriberRole && !["brand", "creator"].includes(subscriberRole)) {
        throw createApiError(400, "Invalid subscriber role for payment reconciliation");
    }
    if (subscriberId && !subscriberRole) throw createApiError(400, "subscriberRole is required with subscriberId");
    if (subscriberRole) query.subscriberRole = subscriberRole;
    if (subscriberId) query[subscriberRole === "creator" ? "subscriber" : "brand"] = subscriberId;

    const payments = await SubscriptionPayment.find(query).populate("plan");
    const result = { checked: 0, activated: 0, openOrders: 0, locallyExpired: 0, orphanOrdersChecked: orphanRecovery.checked, orphanOrdersLinked: orphanRecovery.linked, orphanOrdersUnresolved: orphanRecovery.unresolved, verificationUnavailable: false, blockers: [] };
    if (orphanRecovery.unresolved) {
        result.openOrders += orphanRecovery.unresolved;
        result.verificationUnavailable = true;
        result.blockers.push(...orphanRecovery.unresolvedReferences.map((reference) => ({
            orderId: reference,
            reason: "orphan_order_unresolved",
            retryable: false
        })));
    }
    if (!payments.length && !orphanRecovery.unresolved) return result;

    let razorpay;
    try {
        razorpay = getRazorpayInstance();
    } catch (error) {
        console.error("Unable to initialize Razorpay during subscription checkout reconciliation:", error?.message || error);
        result.checked = payments.length;
        result.openOrders = payments.length;
        result.verificationUnavailable = true;
        const configurationError = /configuration missing|credentials missing/i.test(error?.message || "");
        result.blockers = payments.map((payment) => makeCheckoutBlocker({
            payment,
            reason: configurationError ? "gateway_configuration_error" : "gateway_unavailable",
            retryable: !configurationError
        }));
        return result;
    }
    for (const payment of payments) {
        result.checked += 1;
        let gatewayOrder = null;
        let attempts = [];
        let checkoutTerms = null;
        try {
            const [order, gatewayPayments] = await Promise.all([
                razorpay.orders.fetch(payment.razorpayOrderId),
                razorpay.orders.fetchPayments(payment.razorpayOrderId)
            ]);
            gatewayOrder = order;
            if (!validateGatewayOrderOwnership(payment, order)) {
                result.openOrders += 1;
                result.verificationUnavailable = true;
                result.blockers.push(makeCheckoutBlocker({ payment, reason: "order_ownership_unverified", gatewayStatus: order?.status }));
                continue;
            }

            attempts = Array.isArray(gatewayPayments?.items) ? gatewayPayments.items : [];
            checkoutTerms = getVerifiedCheckoutTerms(payment, order);
            const capturedAttempt = attempts.find((attempt) => attempt.status === "captured" || attempt.captured === true);
            if (order.status === "paid" && capturedAttempt?.id) {
                await verifyGatewayPaymentAgainstOrder({ payment, razorpayPaymentId: capturedAttempt.id });
                const activation = await executeSubscriptionActivation({ payment, razorpayPaymentId: capturedAttempt.id });
                if (!activation.alreadyVerified) result.activated += 1;
                continue;
            }

            if (order.status === "paid" && attempts.length > 0 && attempts.every((attempt) => attempt.status === "refunded")) {
                await SubscriptionPayment.updateOne(
                    { _id: payment._id, status: { $in: ["pending", "failed", "cancelled", "expired"] } },
                    { $set: { status: "refunded", razorpayOrderStatus: "paid", checkoutResolution: "gateway_terminal" } }
                );
                continue;
            }

            const terminalAttempts = attempts.length > 0 && attempts.every((attempt) =>
                ["failed", "cancelled", "canceled", "refunded"].includes(attempt.status)
            );
            const gatewayOrderStatus = String(order.status || "").toLowerCase();
            const terminalOrder = ["failed", "cancelled", "canceled", "expired"].includes(gatewayOrderStatus);
            if (terminalOrder && (!attempts.length || terminalAttempts)) {
                const terminalStatus = gatewayOrderStatus === "canceled" ? "cancelled" : gatewayOrderStatus;
                await SubscriptionPayment.updateOne(
                    { _id: payment._id, status: { $in: ["pending", "failed", "cancelled", "expired"] } },
                    { $set: { status: terminalStatus, razorpayOrderStatus: gatewayOrderStatus, checkoutResolution: "gateway_terminal" } }
                );
                continue;
            }

            const attemptsFailed = terminalAttempts && attempts.every((attempt) => ["failed", "cancelled", "canceled"].includes(attempt.status));
            if (attemptsFailed) {
                await SubscriptionPayment.updateOne(
                    { _id: payment._id, status: { $in: ["pending", "failed", "cancelled"] } },
                    { $set: {
                        status: attempts.some((attempt) => ["cancelled", "canceled"].includes(attempt.status)) ? "cancelled" : "failed",
                        razorpayOrderStatus: gatewayOrderStatus
                    } }
                );
            } else {
                await SubscriptionPayment.updateOne(
                    { _id: payment._id, status: { $in: ["pending", "failed", "cancelled", "expired"] } },
                    { $set: { razorpayOrderStatus: gatewayOrderStatus } }
                );
            }

            // A local timeout expires the checkout UI, not the Razorpay order. A live
            // created/attempted order remains blocking because a late payment is possible.
            if (["created", "attempted", "paid"].includes(gatewayOrderStatus)) {
                const ageStart = payment.checkoutExpiresAt || (payment.createdAt ? new Date(new Date(payment.createdAt).getTime() + BRAND_CHECKOUT_LOCAL_EXPIRY_MS) : null);
                const pastLocalExpiry = ageStart && new Date(ageStart) <= new Date();
                if (pastLocalExpiry && ["created", "attempted"].includes(gatewayOrderStatus)) {
                    const timeoutUpdate = await SubscriptionPayment.updateOne(
                        { _id: payment._id, status: { $in: ["pending", "failed", "cancelled", "expired"] }, checkoutResolution: { $ne: "gateway_terminal" } },
                        { $set: { checkoutResolution: "gateway_terminal", status: payment.status === "pending" ? "expired" : payment.status, razorpayOrderStatus: gatewayOrderStatus } }
                    );
                    if (timeoutUpdate.modifiedCount) result.locallyExpired += 1;
                    continue;
                }
                if (["failed", "cancelled", "expired"].includes(payment.status) && ["created", "attempted"].includes(gatewayOrderStatus)) {
                    continue;
                }
                result.openOrders += 1;
                const reason = gatewayOrderStatus === "paid"
                    ? "payment_processing_or_snapshot_unverifiable"
                    : checkoutTerms ? "payable_order" : "legacy_order_terms_unverifiable";
                if (gatewayOrderStatus === "paid") result.verificationUnavailable = true;
                result.blockers.push(makeCheckoutBlocker({
                    payment,
                    reason,
                    gatewayStatus: gatewayOrderStatus,
                    attempts,
                    checkoutTerms
                }));
            } else {
                result.openOrders += 1;
                result.verificationUnavailable = true;
                result.blockers.push(makeCheckoutBlocker({ payment, reason: "gateway_status_unrecognized", gatewayStatus: gatewayOrderStatus }));
            }
        } catch (error) {
            console.error(`Subscription payment reconciliation failed for order ${payment.razorpayOrderId}:`, error?.message || error);
            result.openOrders += 1;
            result.verificationUnavailable = true;
            const gatewayOrderNotFound = Number(error?.statusCode) === 400 &&
                error?.error?.code === "BAD_REQUEST_ERROR" &&
                /id provided does not exist/i.test(error?.error?.description || "");
            const gatewayConfigurationError = [401, 403].includes(Number(error?.statusCode)) ||
                /authentication failed|invalid credentials|unauthorized/i.test(error?.error?.description || error?.message || "");
            const capturedLegacyOrder = String(gatewayOrder?.status || "").toLowerCase() === "paid" && !checkoutTerms;
            if (capturedLegacyOrder) {
                try {
                    await recordUnverifiableCapturedPaymentReview({ payment, gatewayOrder, attempts });
                } catch (reviewError) {
                    console.error(`[Subscription Payment Review] Could not persist late-capture case for order ${payment.razorpayOrderId}:`, reviewError?.message || reviewError);
                }
            }
            result.blockers.push(makeCheckoutBlocker({
                payment,
                reason: capturedLegacyOrder
                    ? "captured_order_terms_unverifiable"
                    : gatewayOrderNotFound ? "gateway_order_not_found" : gatewayConfigurationError ? "gateway_configuration_error" : "gateway_unavailable",
                gatewayStatus: gatewayOrder?.status || null,
                attempts,
                retryable: !gatewayOrderNotFound && !capturedLegacyOrder && !gatewayConfigurationError
            }));
        }
    }
    return result;
};

export const reconcileBrandSubscriptionPaymentsService = async (brandId = null) =>
    reconcileSubscriptionPaymentsService({ subscriberRole: "brand", subscriberId: brandId });

/**
 * Verifies Razorpay HMAC SHA-256 signature for checkout verification.
 */
export const verifyRazorpaySignature = ({ razorpay_order_id, razorpay_payment_id, razorpay_signature }) => {
    const key_secret = process.env.RAZORPAY_KEY_SECRET;
    if (!key_secret) {
        throw createApiError(500, "Razorpay secret missing on backend");
    }

    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
        .createHmac("sha256", key_secret)
        .update(payload)
        .digest("hex");

    const expectedBuf = Buffer.from(expectedSignature, "utf-8");
    const actualBuf = Buffer.from(razorpay_signature, "utf-8");

    if (expectedBuf.length !== actualBuf.length) {
        return false;
    }
    return crypto.timingSafeEqual(expectedBuf, actualBuf);
};

/**
 * Creates a Razorpay payment order for a Brand or Creator subscription plan.
 * 
 * @param {Object} params
 * @param {string|ObjectId} [params.userId] - Authenticated user ID (polymorphic)
 * @param {string|ObjectId} [params.brandId] - Authenticated user ID (backward compatibility)
 * @param {string|ObjectId} params.planId - Target SubscriptionPlan ID
 * @param {string} params.billingCycle - "monthly" | "yearly"
 * @returns {Promise<Object>}
 */
export const createSubscriptionOrderService = async ({
    userId,
    brandId,
    planId,
    billingCycle,
    resumeOrderId = null
}) => {
    const subscriberId = userId || brandId;
    if (!subscriberId) {
        throw createApiError(400, "Authenticated user ID is required to create subscription order");
    }

    if (!["monthly", "yearly"].includes(billingCycle)) {
        throw createApiError(400, "Billing cycle must be either 'monthly' or 'yearly'");
    }

    const plan = await SubscriptionPlan.findById(planId);
    if (!plan || !plan.isActive) {
        throw createApiError(404, "Subscription plan not found or is currently inactive");
    }

    const user = await Auth.findById(subscriberId).select("name email role");
    if (!user) {
        throw createApiError(404, "Authenticated user account not found");
    }

    const userRole = user.role;
    if (!["brand", "creator"].includes(userRole)) {
        throw createApiError(403, `Only brand and creator accounts can purchase subscriptions (role: ${userRole})`);
    }

    if (!plan.targetRole) {
        throw createApiError(409, "Subscription plan has no target role and cannot be purchased until an administrator classifies it.");
    }
    const planTargetRole = plan.targetRole.toLowerCase();
    if (userRole !== planTargetRole) {
        throw createApiError(
            400,
            `Role mismatch: User with role '${userRole}' cannot purchase a plan with target role '${planTargetRole}'`
        );
    }

    const isBrand = userRole === "brand";
    const isCreator = userRole === "creator";

    {
        // Reconcile every prior order. A local timeout does not prove a Razorpay order
        // is terminal, so a created/attempted order continues to block another checkout.
        const priorReconciliation = await reconcileSubscriptionPaymentsService({
            subscriberRole: userRole,
            subscriberId
        });
        if (priorReconciliation.activated > 0) {
            throw createApiError(409, "Your previous payment was verified and your subscription is now active. Refresh subscription status before starting another purchase; no new order was created.");
        }
        if (priorReconciliation.openOrders > 0 || priorReconciliation.verificationUnavailable) {
            const blockers = priorReconciliation.blockers || [];
            const resumable = blockers.length === 1 && blockers[0].canRetrySameOrder ? blockers[0] : null;
            if (resumable) {
                if (resumeOrderId && resumeOrderId !== resumable.orderId) {
                    throw createApiError(409, "The pending order changed before confirmation. Review the current payment reference and try again.");
                }
                if (isBrand) {
                    const brandProfile = await BrandProfile.findOne({ user: subscriberId }).select("isOnboarded");
                    if (!brandProfile?.isOnboarded) {
                        throw createApiError(403, "Complete Brand onboarding before continuing the pending subscription payment.");
                    }
                }
                const terms = resumable.checkoutTerms;
                const requestedMonthlyCredits = Number(isCreator ? plan.monthlyApplicationCredits : plan.monthlyCredits);
                const requestedAmount = Number(billingCycle === "yearly" ? plan.priceYearly : plan.priceMonthly);
                const matchesSelection = resumable.planId === plan._id.toString() &&
                    terms.billingCycle === billingCycle &&
                    terms.planVersion === Number(plan.version || 1) &&
                    terms.amount === requestedAmount &&
                    terms.monthlyCreditQuantity === requestedMonthlyCredits;
                const responseData = {
                    orderId: resumable.orderId,
                    amount: Math.round(terms.amount * 100),
                    currency: terms.currency,
                    keyId: process.env.RAZORPAY_KEY_ID,
                    paymentId: resumable.paymentId,
                    resumedExistingOrder: true,
                    plan: {
                        id: terms.planId,
                        name: terms.planName,
                        slug: terms.planSlug,
                        version: terms.planVersion,
                        billingCycle: terms.billingCycle,
                        targetRole: terms.targetRole,
                        amount: terms.amount,
                        currency: terms.currency,
                        monthlyCredits: isBrand ? terms.monthlyCreditQuantity : 0,
                        monthlyApplicationCredits: isCreator ? terms.monthlyCreditQuantity : 0,
                        creditQuantity: terms.creditQuantity
                    },
                    requiresResumeConfirmation: Boolean(!resumeOrderId && !matchesSelection),
                    subscriber: { id: user._id, name: user.name, email: user.email, role: userRole }
                };
                if (!resumeOrderId && !matchesSelection) {
                    await SubscriptionPayment.updateOne(
                        {
                            _id: resumable.paymentId,
                            status: "pending",
                            razorpayOrderStatus: { $in: ["created", "attempted"] }
                        },
                        {
                            $set: {
                                status: "cancelled",
                                checkoutResolution: "gateway_terminal"
                            }
                        }
                    );
                } else {
                    if (isBrand) responseData.brand = { name: user.name, email: user.email };
                    return responseData;
                }
            }

            if (resumeOrderId) {
                throw createApiError(409, "That payment is no longer open. Refresh the plans page before starting a new checkout.");
            }

            const priority = [
                "gateway_configuration_error",
                "orphan_order_unresolved",
                "captured_order_terms_unverifiable",
                "payable_order",
                "legacy_order_terms_unverifiable",
                "payment_processing_or_snapshot_unverifiable",
                "order_ownership_unverified",
                "gateway_order_not_found",
                "gateway_unavailable"
            ];
            const blocker = [...blockers].sort((left, right) => priority.indexOf(left.reason) - priority.indexOf(right.reason))[0];
            const orderReference = blocker?.orderId ? ` (reference ${blocker.orderId})` : "";
            if (blocker?.reason === "gateway_unavailable") {
                throw createApiError(503, `We couldn't verify your previous payment${orderReference}. Please retry in a few minutes. No new order was created.`);
            }
            if (blocker?.reason === "gateway_configuration_error") {
                throw createApiError(503, `Payment verification is unavailable because the gateway configuration needs attention${orderReference}. Please contact support. No new order was created.`);
            }
            if (blocker?.reason === "orphan_order_unresolved") {
                throw createApiError(503, `A checkout order is still being recovered (reference ${blocker.orderId}). Do not submit another payment; retry after reconciliation or contact support.`);
            }
            if ([
                "gateway_order_not_found",
                "order_ownership_unverified",
                "captured_order_terms_unverifiable",
                "legacy_order_terms_unverifiable"
            ].includes(blocker?.reason)) {
                throw createApiError(409, `A previous payment${orderReference} needs manual reconciliation because its current gateway status or original purchase terms cannot be verified. Do not pay again; contact support with this reference.`);
            }
            if (blocker?.reason === "payable_order") {
                await SubscriptionPayment.updateOne(
                    {
                        _id: blocker.paymentId,
                        status: "pending",
                        razorpayOrderStatus: { $in: ["created", "attempted"] }
                    },
                    {
                        $set: {
                            status: "cancelled",
                            checkoutResolution: "gateway_terminal"
                        }
                    }
                );
            } else {
                throw createApiError(409, `A previous payment${orderReference} is still processing. Please retry verification shortly; no new order was created.`);
            }
        }
        const unresolved = await SubscriptionPayment.findOne({
            subscriberRole: userRole,
            [isCreator ? "subscriber" : "brand"]: subscriberId,
            status: "pending",
            checkoutResolution: { $nin: ["gateway_terminal", "creation_rejected"] }
        }).lean();
        if (unresolved) throw createApiError(409, `A ${userRole === "creator" ? "Creator" : "Brand"} checkout is already unresolved.`);
    }

    if (isBrand) {
        const brandProfile = await BrandProfile.findOne({ user: subscriberId }).select("isOnboarded");
        if (!brandProfile?.isOnboarded) {
            throw createApiError(403, "Complete Brand onboarding before selecting a paid subscription plan");
        }
    }

    // Validate Creator plan credit configuration
    if (isCreator) {
        const credits = plan.monthlyApplicationCredits;
        if (!credits || !Number.isInteger(Number(credits)) || Number(credits) <= 0) {
            throw createApiError(
                400,
                `Creator plan '${plan.name}' must have a positive integer monthlyApplicationCredits configured (found: ${credits})`
            );
        }
    }

    // Validate Brand plan credit configuration before creating Razorpay order
    if (isBrand) {
        const monthlyCredits = Number(plan.monthlyCredits || 0);
        if (!Number.isInteger(monthlyCredits) || monthlyCredits <= 0) {
            throw createApiError(
                400,
                `Brand plan '${plan.name}' must have a positive integer monthlyCredits configured`
            );
        }
        if (billingCycle === "yearly" && !Number.isSafeInteger(monthlyCredits * 12)) {
            throw createApiError(400, "Calculated Brand yearly credit allocation exceeds safe integer range");
        }
    }

    // Resolve subscription document to link
    let subscription;
    if (isBrand) {
        subscription = await Subscription.findOne({ brand: subscriberId });
        if (!subscription) {
            const now = new Date();
            const planSnapshot = {
                name: plan.name,
                slug: plan.slug,
                version: plan.version || 1,
                price: billingCycle === "yearly" ? plan.priceYearly : plan.priceMonthly,
                currency: plan.currency || "INR",
                billingCycle,
                targetRole: "brand",
                monthlyCredits: Number(plan.monthlyCredits || 0),
                monthlyApplicationCredits: 0,
                features: plan.features || []
            };
            subscription = await Subscription.findOneAndUpdate(
                { brand: subscriberId, subscriberRole: "brand" },
                {
                    $setOnInsert: {
                        brand: subscriberId,
                        subscriber: subscriberId,
                        subscriberRole: "brand",
                        plan: plan._id,
                        planSnapshot,
                        status: "expired",
                        billingCycle,
                        isComplimentary: false,
                        currentPeriodStart: now,
                        currentPeriodEnd: now,
                        quotaState: {}
                    }
                },
                { new: true, upsert: true, setDefaultsOnInsert: true }
            );
        }
    } else if (isCreator) {
        // For Creator: find existing subscription or create a non-trial subscription record safely
        subscription = await Subscription.findOne({
            subscriber: subscriberId,
            subscriberRole: "creator"
        });

        if (!subscription) {
            const now = new Date();
            try {
                subscription = await Subscription.findOneAndUpdate(
                    {
                        subscriber: subscriberId,
                        subscriberRole: "creator"
                    },
                    {
                        $setOnInsert: {
                            subscriber: subscriberId,
                            subscriberRole: "creator",
                            plan: plan._id,
                            planSnapshot: {
                                name: plan.name,
                                slug: plan.slug,
                                version: plan.version || 1,
                                price: billingCycle === "yearly" ? plan.priceYearly : plan.priceMonthly,
                                currency: plan.currency || "INR",
                                billingCycle,
                                targetRole: "creator",
                                monthlyApplicationCredits: plan.monthlyApplicationCredits,
                                features: plan.features || []
                            },
                            status: "expired", // Safe pre-activation non-trial status; grants zero trial privileges
                            billingCycle,
                            isComplimentary: false,
                            currentPeriodStart: now,
                            currentPeriodEnd: now,
                            quotaState: {
                                monthlyCreditsAllocated: 0,
                                creditsUsed: 0
                            }
                        }
                    },
                    {
                        new: true,
                        upsert: true,
                        setDefaultsOnInsert: true
                    }
                );
            } catch (upsertErr) {
                // If a race condition occurred between concurrent requests, fetch the created record
                subscription = await Subscription.findOne({
                    subscriber: subscriberId,
                    subscriberRole: "creator"
                });
                if (!subscription) {
                    throw upsertErr;
                }
            }
        }
    }

    if (!subscription) {
        throw createApiError(500, "Failed to resolve or initialize subscription record");
    }

    const amount = billingCycle === "yearly" ? plan.priceYearly : plan.priceMonthly;
    if (!Number.isFinite(Number(amount)) || Number(amount) <= 0) {
        throw createApiError(400, "Zero-price plans cannot be purchased through payment checkout; a free-plan activation path is not configured.");
    }
    const amountInPaise = Math.round(amount * 100);
    if (!Number.isSafeInteger(amountInPaise) || amountInPaise <= 0) {
        throw createApiError(400, "Plan price must convert to a valid positive Razorpay amount.");
    }

    const monthlyCreditQuantity = isCreator ? Number(plan.monthlyApplicationCredits) : Number(plan.monthlyCredits);
    const checkoutSnapshot = {
        planId: plan._id.toString(),
        planVersion: Number(plan.version || 1),
        planName: plan.name,
        planSlug: plan.slug,
        targetRole: userRole,
        billingCycle,
        amount: Number(amount),
        currency: String(plan.currency || "INR").toUpperCase(),
        monthlyCreditQuantity,
        creditQuantity: monthlyCreditQuantity * (billingCycle === "yearly" ? 12 : 1),
        features: [...(plan.features || [])]
    };
    const checkoutSnapshotSignature = makeCheckoutSnapshotSignature(checkoutSnapshot);

    const checkoutLock = await acquireSubscriptionCheckoutLock(subscription._id);
    try {
        const razorpay = getRazorpayInstance();
        const checkoutIntentId = crypto.randomUUID();
        const gatewayReceipt = `clsub_${checkoutIntentId.replaceAll("-", "")}`;
        const notes = {
            checkoutIntentId,
            subscriberId: subscriberId.toString(),
            subscriberRole: userRole,
            planId: plan._id.toString(),
            billingCycle,
            planSlug: plan.slug,
            planVersion: String(checkoutSnapshot.planVersion),
            creditQuantity: String(checkoutSnapshot.creditQuantity),
            checkoutSnapshotSignature
        };
        if (isBrand) notes.brandId = subscriberId.toString();
        else notes.creatorId = subscriberId.toString();

        // Persist signed terms and a unique receipt before calling Razorpay. If the
        // process dies after order creation, the scheduler can recover by receipt
        // and checkoutIntentId without opening a second payable order.
        const paymentData = {
            subscriber: subscriberId,
            subscriberRole: userRole,
            subscription: subscription._id,
            plan: plan._id,
            amount,
            currency: plan.currency || "INR",
            billingCycle,
            checkoutSnapshot,
            checkoutSnapshotSignature,
            status: "pending",
            razorpayOrderStatus: "created",
            checkoutResolution: "open",
            checkoutExpiresAt: new Date(Date.now() + BRAND_CHECKOUT_LOCAL_EXPIRY_MS),
            razorpayOrderId: "",
            razorpayPaymentId: "",
            checkoutIntentId,
            gatewayReceipt,
            checkoutIntentStatus: "creating"
        };
        if (isBrand) paymentData.brand = subscriberId;
        const payment = await SubscriptionPayment.create(paymentData);

        let razorpayOrder;
        try {
            razorpayOrder = await razorpay.orders.create({
                amount: amountInPaise,
                currency: plan.currency || "INR",
                receipt: gatewayReceipt,
                notes
            });
        } catch (rzpErr) {
            const definitiveRejection = Number(rzpErr?.statusCode) >= 400 && Number(rzpErr?.statusCode) < 500;
            await SubscriptionPayment.updateOne(
                { _id: payment._id, razorpayOrderId: "" },
                { $set: definitiveRejection
                    ? { checkoutIntentStatus: "creation_rejected", checkoutResolution: "creation_rejected" }
                    : { checkoutIntentStatus: "recovery_required" } }
            );
            console.error(`Razorpay subscription order creation ${definitiveRejection ? "rejected" : "unconfirmed"} for internal reference ${checkoutIntentId}:`, rzpErr?.message || "gateway error");
            throw createApiError(
                definitiveRejection ? 502 : 503,
                definitiveRejection
                    ? `Razorpay rejected checkout creation. Reference ${checkoutIntentId}; no payment order was confirmed.`
                    : `We could not confirm whether Razorpay created your order. Do not retry with another plan yet. Reference ${checkoutIntentId}; checkout recovery will check the gateway.`
            );
        }

        const linkResult = await SubscriptionPayment.updateOne(
            { _id: payment._id, checkoutIntentId, razorpayOrderId: "" },
            { $set: { razorpayOrderId: razorpayOrder.id, razorpayOrderStatus: razorpayOrder.status || "created", checkoutIntentStatus: "linked" } }
        );
        if (!linkResult.modifiedCount) {
            throw createApiError(503, `Razorpay created an order that still needs local reconciliation. Internal reference ${checkoutIntentId}.`);
        }
        const responseData = {
            orderId: razorpayOrder.id,
            amount: razorpayOrder.amount,
            currency: razorpayOrder.currency,
            keyId: process.env.RAZORPAY_KEY_ID,
            paymentId: payment._id,
            plan: {
                id: plan._id,
                name: plan.name,
                slug: plan.slug,
                billingCycle,
                targetRole: plan.targetRole,
                monthlyCredits: Number(plan.monthlyCredits || 0),
                monthlyApplicationCredits: plan.monthlyApplicationCredits || 0
            },
            subscriber: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: userRole
            }
        };
        if (isBrand) responseData.brand = { name: user.name, email: user.email };
        return responseData;
    } finally {
        try {
            await releaseSubscriptionCheckoutLock(subscription._id, checkoutLock);
        } catch (releaseError) {
            console.error("Failed to release subscription checkout lock:", releaseError?.message || releaseError);
        }
    }
};

/** Persist client-observed checkout events without treating them as gateway payment state. */
export const recordSubscriptionCheckoutAttemptService = async ({
    userId,
    subscriberRole,
    orderId,
    attemptId = null,
    event,
    failureCode = "",
    gatewayPaymentId = ""
}) => {
    const allowedEvents = ["initiated", "opened", "user_closed", "payment_failed", "payment_pending", "verification_pending"];
    if (!userId || !["brand", "creator"].includes(subscriberRole)) throw createApiError(400, "Invalid subscriber for checkout attempt");
    if (!orderId || typeof orderId !== "string" || !allowedEvents.includes(event)) throw createApiError(400, "Invalid checkout attempt event");

    const ownerQuery = subscriberRole === "creator"
        ? { subscriber: userId, subscriberRole }
        : { $or: [{ brand: userId }, { subscriber: userId }], subscriberRole };
    const payment = await SubscriptionPayment.findOne({ razorpayOrderId: orderId, ...ownerQuery });
    if (!payment) throw createApiError(404, "Subscription payment order not found for this account");
    if (!hasValidCheckoutSnapshot(payment)) {
        throw createApiError(409, `Order ${orderId} has no verifiable checkout terms and is restricted to manual reconciliation.`);
    }
    if (["captured", "refunded"].includes(payment.status)) {
        throw createApiError(409, "This payment is already resolved and cannot start another checkout attempt.");
    }
    if (payment.checkoutIntentStatus === "creation_rejected" || payment.checkoutResolution === "creation_rejected") {
        throw createApiError(409, "Razorpay rejected this checkout intent. Start a new checkout from the plans page.");
    }
    if (payment.checkoutResolution === "gateway_terminal") {
        throw createApiError(409, "This payment order is terminal. Start a new checkout from the plans page.");
    }

    const now = new Date();
    if (event === "initiated") {
        const incremented = await SubscriptionPayment.findOneAndUpdate(
            { _id: payment._id, status: "pending", checkoutResolution: { $ne: "gateway_terminal" } },
            { $inc: { checkoutAttemptCounter: 1 } },
            { new: true, select: "checkoutAttemptCounter" }
        );
        if (!incremented) throw createApiError(409, "This payment order is no longer open for checkout attempts.");
        const nextAttemptNumber = incremented.checkoutAttemptCounter;
        const newAttemptId = crypto.randomUUID();
        await SubscriptionCheckoutAttempt.create({
            payment: payment._id,
            subscriber: userId,
            subscriberRole,
            razorpayOrderId: orderId,
            attemptId: newAttemptId,
            attemptNumber: nextAttemptNumber,
            initiatedAt: now,
            outcome: "initiated"
        });
        return { attemptId: newAttemptId, attemptNumber: nextAttemptNumber, outcome: "initiated" };
    }

    if (!attemptId) throw createApiError(400, "Checkout attempt ID is required for this event");
    const attempt = await SubscriptionCheckoutAttempt.findOne({
        payment: payment._id,
        subscriber: userId,
        subscriberRole,
        attemptId
    });
    if (!attempt) throw createApiError(404, "Checkout attempt not found");
    const eventSet = {
        "opened": { outcome: "opened", openedAt: now },
        "user_closed": { outcome: "user_closed", closedAt: now },
        "payment_failed": { outcome: "payment_failed", closedAt: now },
        "payment_pending": { outcome: "payment_pending" },
        "verification_pending": { outcome: "verification_pending" }
    }[event];
    const allowedPreviousOutcomes = {
        opened: ["initiated", "opened"],
        user_closed: ["initiated", "opened"],
        payment_failed: ["initiated", "opened", "payment_failed"],
        payment_pending: ["opened", "payment_pending", "verification_pending"],
        verification_pending: ["opened", "payment_pending", "verification_pending"]
    }[event];
    if (event === "payment_failed" || event === "verification_pending") {
        eventSet.failureCode = /^[A-Z0-9_\-]{1,80}$/i.test(String(failureCode || "")) ? String(failureCode).slice(0, 80) : "";
        eventSet.failureDescription = event === "payment_failed"
            ? "Payment attempt was not completed."
            : "Payment verification is pending.";
        if (event === "payment_failed" && /^pay_[A-Za-z0-9]+$/.test(String(gatewayPaymentId || ""))) {
            eventSet.gatewayPaymentId = String(gatewayPaymentId);
        }
    }
    const updateResult = await SubscriptionCheckoutAttempt.updateOne(
        { _id: attempt._id, outcome: { $in: allowedPreviousOutcomes } },
        { $set: eventSet }
    );
    if (!updateResult.modifiedCount && attempt.outcome !== event) {
        throw createApiError(409, "This checkout attempt has already advanced to another state.");
    }
    return { attemptId, attemptNumber: attempt.attemptNumber, outcome: event };
};

/**
 * Reusable internal activation engine for Brand and Creator subscriptions.
 * Invoked by both verified client checkout verification and verified webhook events.
 * 
 * Rules:
 * 1. Executes payment status update, subscription activation, and creator credit allocation atomically.
 * 2. Uses MongoDB transactions where supported; aborts cleanly on error.
 * 3. Idempotent: If payment is already captured, returns existing state without re-granting credits.
 * 
 * @param {Object} params
 * @param {Object} params.payment - SubscriptionPayment mongoose document (or loaded document)
 * @param {string} params.razorpayPaymentId - Confirmed Razorpay payment ID
 * @param {mongoose.ClientSession} [params.session] - Optional parent transaction session
 * @returns {Promise<Object>}
 */
export const executeSubscriptionActivation = async ({
    payment,
    razorpayPaymentId,
    session: externalSession = null
}) => {
    if (!payment) {
        throw createApiError(404, "Subscription payment record required for activation");
    }

    if (!razorpayPaymentId || typeof razorpayPaymentId !== "string" || !razorpayPaymentId.trim()) {
        throw createApiError(400, "Genuine Razorpay payment ID is required for activation");
    }

    const cleanPaymentId = razorpayPaymentId.trim();

    const doActivation = async (activeSession) => {
        // Fetch fresh payment state within session to guard against concurrent activation
        const currentPayment = await SubscriptionPayment.findById(payment._id)
            .populate("plan")
            .session(activeSession);

        if (!currentPayment) {
            throw createApiError(404, "Subscription payment record not found during activation");
        }

        const plan = currentPayment.plan;
        if (!plan) {
            throw createApiError(404, "Subscription plan associated with order not found");
        }
        if (!hasValidCheckoutSnapshot(currentPayment)) {
            throw createApiError(409, "Checkout terms are missing or invalid. This payment requires reconciliation before activation.");
        }
        const snapshot = currentPayment.checkoutSnapshot;

        // Strict role validation: payment subscriberRole and plan targetRole must be present, valid, and matching
        const ALLOWED_ROLES = ["brand", "creator"];
        const paymentRole = currentPayment.subscriberRole;
        const planRole = plan.targetRole;

        if (!paymentRole || typeof paymentRole !== "string" || !ALLOWED_ROLES.includes(paymentRole.toLowerCase())) {
            throw createApiError(
                400,
                `Invalid or missing subscriber role '${paymentRole}' on payment. Allowed roles are: ${ALLOWED_ROLES.join(", ")}.`
            );
        }

        if (!planRole || typeof planRole !== "string" || !ALLOWED_ROLES.includes(planRole.toLowerCase())) {
            throw createApiError(
                400,
                `Invalid or missing target role '${planRole}' on plan. Allowed roles are: ${ALLOWED_ROLES.join(", ")}.`
            );
        }

        const normalizedPaymentRole = paymentRole.toLowerCase();
        const normalizedPlanRole = planRole.toLowerCase();

        if (normalizedPaymentRole !== normalizedPlanRole || snapshot.targetRole !== normalizedPaymentRole || snapshot.planId !== plan._id.toString() || snapshot.billingCycle !== currentPayment.billingCycle || Number(snapshot.amount) !== Number(currentPayment.amount) || String(snapshot.currency).toUpperCase() !== String(currentPayment.currency).toUpperCase()) {
            throw createApiError(
                400,
                `Role mismatch: payment subscriber role '${normalizedPaymentRole}' does not match plan target role '${normalizedPlanRole}'.`
            );
        }

        const isCreator = normalizedPaymentRole === "creator";
        const isBrand = normalizedPaymentRole === "brand";

        let subscriberId;
        let creditsToGrant = 0;
        if (isCreator) {
            if (!currentPayment.subscriber) {
                throw createApiError(400, "Creator payment record is missing required subscriber ID");
            }
            subscriberId = currentPayment.subscriber;

            // Validate Creator plan credits before status mutation
            const monthlyCredits = Number(snapshot.monthlyCreditQuantity);
            creditsToGrant = Number(snapshot.creditQuantity);
            if (!Number.isInteger(monthlyCredits) || monthlyCredits <= 0 || !Number.isSafeInteger(creditsToGrant)) {
                throw createApiError(
                    400,
                    `Cannot activate Creator subscription: Checkout snapshot has invalid monthly credit quantity (${snapshot.monthlyCreditQuantity}). A positive integer and safe yearly total are required.`
                );
            }
        } else {
            subscriberId = currentPayment.brand || currentPayment.subscriber;
            if (!subscriberId) {
                throw createApiError(400, "Brand payment record is missing required brand subscriber ID");
            }
            const brandProfile = await BrandProfile.findOne({ user: subscriberId }).session(activeSession);
            if (!brandProfile?.isOnboarded) {
                throw createApiError(403, "Brand onboarding must be complete before paid subscription activation");
            }
        }

        // Idempotency check: if payment already captured, verify payment ID consistency
        if (currentPayment.status === "captured") {
            const storedPaymentId = (currentPayment.razorpayPaymentId || "").trim();
            if (!storedPaymentId) {
                console.error(
                    `[Activation Reconciliation Conflict] Payment record ${currentPayment._id} for order ${currentPayment.razorpayOrderId} is marked captured but has a missing or empty stored payment ID. Incoming payment ID '${cleanPaymentId}' requires reconciliation.`
                );
                throw createApiError(
                    409,
                    `Payment conflict: Order ${currentPayment.razorpayOrderId} is marked captured but is missing its original payment ID. Processing payment ID '${cleanPaymentId}' requires reconciliation.`
                );
            }

            if (storedPaymentId !== cleanPaymentId) {
                console.error(
                    `[Activation Reconciliation Conflict] Payment record ${currentPayment._id} for order ${currentPayment.razorpayOrderId} is already captured with payment ID '${storedPaymentId}', but activation was requested with different payment ID '${cleanPaymentId}'.`
                );
                throw createApiError(
                    409,
                    `Payment conflict: Order ${currentPayment.razorpayOrderId} was already captured with payment ID '${storedPaymentId}'. Activation with different payment ID '${cleanPaymentId}' requires reconciliation.`
                );
            }

            const currentSub = await Subscription.findById(currentPayment.subscription).session(activeSession);
            return {
                isSuccess: true,
                alreadyVerified: true,
                subscription: currentSub,
                payment: currentPayment,
                isCreator,
                subscriberId,
                plan
            };
        }

        const now = new Date();
        const isYearly = currentPayment.billingCycle === "yearly";

        // 1. Update payment status to "captured"
        currentPayment.status = "captured";
        currentPayment.razorpayOrderStatus = "paid";
        currentPayment.razorpayPaymentId = cleanPaymentId;
        currentPayment.paidAt = now;
        await currentPayment.save({ session: activeSession });
        if (Number(currentPayment.checkoutAttemptCounter) > 0) {
            const latestCheckoutAttempt = await SubscriptionCheckoutAttempt.findOne({ payment: currentPayment._id })
                .sort({ attemptNumber: -1 }).session(activeSession);
            if (latestCheckoutAttempt) {
                latestCheckoutAttempt.outcome = "payment_succeeded";
                latestCheckoutAttempt.gatewayPaymentId = cleanPaymentId;
                latestCheckoutAttempt.verificationAt = now;
                await latestCheckoutAttempt.save({ session: activeSession });
            }
        }

        // 2. Fetch subscription document to activate
        const subscription = await Subscription.findById(currentPayment.subscription).session(activeSession);
        if (!subscription) {
            throw createApiError(404, "Subscription record to activate not found");
        }
        const linkedSubscriber = isCreator ? subscription.subscriber : (subscription.brand || subscription.subscriber);
        if (
            subscription.subscriberRole !== normalizedPaymentRole ||
            !linkedSubscriber ||
            linkedSubscriber.toString() !== subscriberId.toString() ||
            (isBrand && subscription.brand && subscription.brand.toString() !== subscriberId.toString())
        ) {
            throw createApiError(409, "Subscription payment is not linked to the expected subscriber.");
        }

        // Safe period extension: if subscription is currently active, extend from existing currentPeriodEnd
        // and grant the newly purchased credits immediately so users with 0 credits can use them right away.
        const isCurrentlyActive = subscription.status === "active" &&
            subscription.currentPeriodEnd &&
            new Date(subscription.currentPeriodEnd) > now;

        const currentPeriodStart = isCurrentlyActive && subscription.currentPeriodStart
            ? subscription.currentPeriodStart
            : now;

        const periodBaseDate = isCurrentlyActive
            ? new Date(subscription.currentPeriodEnd)
            : now;

        // Both roles use the same UTC calendar period rules: one month or twelve months.
        // `13` means twelve months after the base date in calculateMonthlyAnniversaryDate.
        const currentPeriodEnd = calculateMonthlyAnniversaryDate(periodBaseDate, isYearly ? 13 : 2);

        subscription.plan = plan._id;
        subscription.planSnapshot = {
            name: snapshot.planName,
            slug: snapshot.planSlug,
            version: snapshot.planVersion,
            price: currentPayment.amount,
            currency: currentPayment.currency,
            billingCycle: currentPayment.billingCycle,
            targetRole: normalizedPlanRole,
            monthlyCredits: isBrand ? snapshot.monthlyCreditQuantity : 0,
            monthlyApplicationCredits: isCreator ? snapshot.monthlyCreditQuantity : 0,
            features: snapshot.features
        };
        subscription.status = "active";
        subscription.billingCycle = currentPayment.billingCycle;
        subscription.isComplimentary = false;
        subscription.currentPeriodStart = currentPeriodStart;
        subscription.currentPeriodEnd = currentPeriodEnd;
        subscription.cancelAtPeriodEnd = false;
        subscription.canceledAt = null;
        subscription.gracePeriodEnd = null;
        subscription.razorpayOrderId = currentPayment.razorpayOrderId;
        subscription.razorpayPaymentId = cleanPaymentId;

        if (isBrand) {
            subscription.subscriberRole = "brand";
            subscription.brand = subscriberId;
            subscription.subscriber = subscriberId;
            subscription.quotaState = {};
        } else {
            subscription.subscriber = subscriberId;
            subscription.subscriberRole = "creator";
            subscription.brand = undefined; // Never populate or depend on brand for Creator
            subscription.quotaState = {
                monthlyCreditsAllocated: snapshot.monthlyCreditQuantity,
                creditsUsed: 0
            };
        }

        await subscription.save({ session: activeSession });

        if (isBrand) {
            const monthlyCredits = Number(snapshot.monthlyCreditQuantity);
            if (!Number.isInteger(monthlyCredits) || monthlyCredits <= 0) {
                throw createApiError(400, "Brand subscription plan must have a positive integer monthlyCredits configuration");
            }
            const totalCredits = Number(snapshot.creditQuantity);
            if (!Number.isSafeInteger(totalCredits) || totalCredits <= 0) {
                throw createApiError(400, "Calculated Brand credit allocation is invalid");
            }
            await grantBrandSubscriptionCreditsService({
                brandId: subscriberId,
                subscriptionId: subscription._id,
                paymentId: currentPayment._id,
                allocationType: isYearly ? "yearly" : "monthly",
                credits: totalCredits,
                expiresAt: currentPeriodEnd,
                idempotencyKey: `brand_sub_grant_${currentPayment._id}`,
                session: activeSession
            });
        }

        // 3. Grant the complete purchased Creator plan allocation idempotently.
        // Yearly purchases grant twelve monthly allowances immediately.
        if (isCreator) {
            await grantCreatorSubscriptionCreditsService({
                creatorId: subscriberId,
                subscriptionId: subscription._id,
                paymentId: currentPayment._id,
                credits: creditsToGrant,
                expiresAt: currentPeriodEnd,
                allocationType: isCurrentlyActive ? "renewal" : "initial_purchase",
                reason: `Subscription activation: ${plan.name} (${currentPayment.billingCycle})`,
                session: activeSession
            });
        }

        return {
            isSuccess: true,
            alreadyVerified: false,
            subscription,
            payment: currentPayment,
            isCreator,
            subscriberId,
            plan
        };
    };

    let result;
    if (externalSession) {
        result = await doActivation(externalSession);
    } else {
        const session = await mongoose.startSession();
        try {
            session.startTransaction();
            result = await doActivation(session);
            await session.commitTransaction();
        } catch (err) {
            if (session.inTransaction()) {
                await session.abortTransaction();
            }

            // Fail safely if MongoDB standalone environment cannot run transactions
            if (
                err.message &&
                (err.message.includes("Transaction numbers are only allowed") ||
                    err.message.includes("replica set") ||
                    err.message.includes("standalone"))
            ) {
                throw createApiError(
                    500,
                    "MongoDB transactions are required for subscription activation and payment processing. Please ensure MongoDB is running as a replica set."
                );
            }

            throw err;
        } finally {
            await session.endSession();
        }
    }

    // 4. Dispatch notification to Subscriber (outside transaction to prevent rollback on notification failure)
    if (result && !result.alreadyVerified && result.subscriberId) {
        try {
            const isCreatorSub = result.isCreator;
            const notificationCredits = Number(result.payment.checkoutSnapshot?.creditQuantity || 0);
            const notificationPlanName = result.payment.checkoutSnapshot?.planName || result.plan.name;
            const notifMsg = isCreatorSub
                ? `Your ${notificationPlanName} (${result.payment.billingCycle}) subscription is now active! You have ${notificationCredits} application credits available.`
                : `Your ${notificationPlanName} (${result.payment.billingCycle}) subscription is now active! You have ${notificationCredits} Brand credits available.`;

            await createNotificationService({
                recipient: result.subscriberId,
                sender: null,
                type: "subscription_activated",
                title: "Subscription Activated",
                message: notifMsg,
                entityType: "subscription",
                entityId: result.subscription._id,
                destination: isCreatorSub ? "/creator/subscription" : "/brand/subscription",
                metadata: {
                    planName: notificationPlanName,
                    billingCycle: result.payment.billingCycle,
                    amount: result.payment.amount,
                    currency: result.payment.currency
                },
                idempotencyKey: `sub_act_${result.payment._id}`
            });
        } catch (notifErr) {
            console.error("Failed to send subscription activation notification:", notifErr);
        }
    }

    return {
        isSuccess: true,
        alreadyVerified: result.alreadyVerified,
        subscription: result.subscription,
        payment: result.payment
    };
};

/**
 * Verifies Razorpay payment signature and activates/renews Brand or Creator subscription.
 * 
 * @param {Object} params
 * @param {string|ObjectId} [params.userId] - Authenticated user ID (polymorphic)
 * @param {string|ObjectId} [params.brandId] - Authenticated Brand user ID (backward compatibility)
 * @param {string} params.razorpay_order_id
 * @param {string} params.razorpay_payment_id
 * @param {string} params.razorpay_signature
 * @returns {Promise<Object>}
 */
export const verifySubscriptionPaymentService = async ({
    userId,
    brandId,
    razorpay_order_id,
    razorpay_payment_id,
    razorpay_signature
}) => {
    const authUserId = userId || brandId;
    if (!authUserId) {
        throw createApiError(401, "Authentication is required to verify subscription payment");
    }

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        throw createApiError(400, "Missing required Razorpay payment confirmation parameters");
    }

    // 1. Verify HMAC SHA-256 checkout signature
    const isValid = verifyRazorpaySignature({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature
    });

    if (!isValid) {
        throw createApiError(400, "Invalid Razorpay payment signature. Payment verification failed.");
    }

    // 2. Fetch pending payment record
    const payment = await SubscriptionPayment.findOne({
        razorpayOrderId: razorpay_order_id
    }).populate("plan");

    if (!payment) {
        throw createApiError(404, "Subscription payment order record not found");
    }

    // Strict subscriber ownership resolution
    let expectedSubscriberId;
    if (payment.subscriberRole === "creator") {
        if (!payment.subscriber) {
            throw createApiError(400, "Creator payment order is missing required subscriber ID");
        }
        expectedSubscriberId = payment.subscriber;
    } else if (payment.subscriberRole === "brand") {
        expectedSubscriberId = payment.brand || payment.subscriber;
        if (!expectedSubscriberId) {
            throw createApiError(400, "Brand payment order is missing required subscriber ID");
        }
    } else {
        throw createApiError(400, `Invalid subscriber role '${payment.subscriberRole}' on payment order`);
    }

    if (expectedSubscriberId.toString() !== authUserId.toString()) {
        throw createApiError(403, "Payment order does not belong to the authenticated user");
    }

    // Validate payment role and plan target role consistency before proceeding or fast-pathing
    const plan = payment.plan;
    if (!plan) {
        throw createApiError(404, "Subscription plan associated with payment record not found");
    }

    const ALLOWED_ROLES = ["brand", "creator"];
    const paymentRole = payment.subscriberRole;
    const planRole = plan.targetRole;

    if (!paymentRole || typeof paymentRole !== "string" || !ALLOWED_ROLES.includes(paymentRole.toLowerCase())) {
        throw createApiError(400, `Invalid or missing subscriber role '${paymentRole}' on payment record.`);
    }

    if (!planRole || typeof planRole !== "string" || !ALLOWED_ROLES.includes(planRole.toLowerCase())) {
        throw createApiError(400, `Invalid or missing target role '${planRole}' on plan.`);
    }

    if (paymentRole.toLowerCase() !== planRole.toLowerCase()) {
        throw createApiError(
            400,
            `Role mismatch: payment subscriber role '${paymentRole}' does not match plan target role '${planRole}'.`
        );
    }

    // Fast-path Idempotency check: if payment is already captured, verify payment ID consistency
    if (payment.status === "captured") {
        const storedPaymentId = (payment.razorpayPaymentId || "").trim();
        const incomingPaymentId = (razorpay_payment_id || "").trim();

        if (!storedPaymentId) {
            console.error(
                `[Payment Reconciliation Conflict] Order ${razorpay_order_id} is marked captured but has a missing or empty stored payment ID. Incoming payment ID '${incomingPaymentId}' requires reconciliation.`
            );
            throw createApiError(
                409,
                `Payment conflict: Order ${razorpay_order_id} is marked captured but is missing its original payment ID. Processing payment ID '${incomingPaymentId}' requires reconciliation.`
            );
        }

        if (storedPaymentId !== incomingPaymentId) {
            console.error(
                `[Payment Reconciliation Conflict] Order ${razorpay_order_id} is already captured with payment ${storedPaymentId}, but incoming verification passed different payment ${incomingPaymentId}. Requires reconciliation.`
            );
            throw createApiError(
                409,
                `Payment conflict: Order ${razorpay_order_id} was already captured with payment ID '${storedPaymentId}'. Incoming payment ID '${incomingPaymentId}' requires reconciliation.`
            );
        }

        const currentSub = await Subscription.findById(payment.subscription);
        return {
            isSuccess: true,
            alreadyVerified: true,
            subscription: currentSub,
            payment
        };
    }

    try {
        await verifyGatewayPaymentAgainstOrder({ payment, razorpayPaymentId: razorpay_payment_id });
    } catch (error) {
        // A valid browser HMAC proves the callback's order/payment pairing, but it
        // does not reconstruct purchase terms for a legacy local record.
        if (!hasValidCheckoutSnapshot(payment)) {
            const gateway = await inspectSubscriptionPaymentGatewayService(payment);
            const capturedAttempt = gateway.attempts?.find((attempt) => attempt.id === razorpay_payment_id && attempt.captured);
            if (gateway.available && gateway.ownershipVerifiable && capturedAttempt) {
                const gatewayOrder = await getRazorpayInstance().orders.fetch(razorpay_order_id);
                await recordUnverifiableCapturedPaymentReview({ payment, gatewayOrder, attempts: gateway.attempts });
                return { isSuccess: true, manualReviewRequired: true, activated: false, creditsGranted: false, payment };
            }
        }
        throw error;
    }

    // 3. Delegate to shared activation engine
    return await executeSubscriptionActivation({
        payment,
        razorpayPaymentId: razorpay_payment_id
    });
};

/**
 * Handles incoming Razorpay Webhook events for subscriptions idempotently.
 * Uses the exact rawBuffer for cryptographic HMAC-SHA256 signature verification.
 * 
 * @param {Buffer} rawBody
 * @param {string} signature
 * @returns {Promise<Object>}
 */
export const handleSubscriptionWebhookService = async (rawBody, signature) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

    // 1. Webhook Secret must be mandatory - never skip signature verification
    if (!webhookSecret || !webhookSecret.trim()) {
        throw createApiError(
            500,
            "Razorpay webhook secret is not configured on the backend server. Set RAZORPAY_WEBHOOK_SECRET in environment."
        );
    }

    if (!signature) {
        throw createApiError(400, "Missing Razorpay webhook signature header");
    }

    if (!rawBody || !Buffer.isBuffer(rawBody)) {
        throw createApiError(
            400,
            "Raw request body Buffer is required for Razorpay webhook verification."
        );
    }

    // 2. Cryptographically verify webhook signature using raw body Buffer
    const expectedSignature = crypto
        .createHmac("sha256", webhookSecret.trim())
        .update(rawBody)
        .digest("hex");

    const expectedBuf = Buffer.from(expectedSignature, "utf8");
    const actualBuf = Buffer.from(signature, "utf8");

    if (expectedBuf.length !== actualBuf.length || !crypto.timingSafeEqual(expectedBuf, actualBuf)) {
        throw createApiError(400, "Invalid Razorpay webhook signature");
    }

    // 3. Parse event payload directly from verified raw Buffer
    let event;
    try {
        event = JSON.parse(rawBody.toString("utf8"));
    } catch {
        throw createApiError(400, "Invalid JSON payload in webhook");
    }

    const eventType = event.event;
    const paymentEntity = event.payload?.payment?.entity;
    const orderEntity = event.payload?.order?.entity;

    const razorpayOrderId = paymentEntity?.order_id || orderEntity?.id;
    if (!razorpayOrderId) {
        return { handled: false, reason: "No order ID found in webhook payload" };
    }

    const payment = await SubscriptionPayment.findOne({ razorpayOrderId }).populate("plan");
    if (!payment) {
        return { handled: false, reason: "Not a subscription payment order" };
    }

    // 3. Process supported payment events
    if (eventType === "payment.captured" || eventType === "order.paid") {
        const candidateFromPayload = (typeof paymentEntity?.id === "string" && paymentEntity.id.trim()) ? paymentEntity.id.trim() : null;
        const genuinePaymentId = candidateFromPayload;

        if (!hasValidCheckoutSnapshot(payment)) {
            const gateway = await inspectSubscriptionPaymentGatewayService(payment);
            const matchingCapturedAttempt = gateway.attempts?.find((attempt) =>
                attempt.id === genuinePaymentId && attempt.captured
            );
            if (gateway.available && gateway.ownershipVerifiable && matchingCapturedAttempt) {
                await recordUnverifiableCapturedPaymentReview({
                    payment,
                    gatewayOrder: {
                        id: gateway.orderId,
                        status: gateway.orderStatus,
                        amount: gateway.amount,
                        amount_paid: gateway.amountPaid,
                        currency: gateway.currency
                    },
                    attempts: [{
                        id: matchingCapturedAttempt.id,
                        status: "captured",
                        captured: true,
                        amount: matchingCapturedAttempt.amount,
                        created_at: matchingCapturedAttempt.createdAt ? matchingCapturedAttempt.createdAt.getTime() / 1000 : null
                    }]
                });
                return {
                    handled: true,
                    event: eventType,
                    status: "manual_review_required",
                    activated: false,
                    creditsGranted: false
                };
            }
            return {
                handled: false,
                deferred: true,
                manualReviewRequired: true,
                reason: "Legacy captured payment could not be fully verified; no activation or credit allocation was performed.",
                orderId: razorpayOrderId
            };
        }

        // If payment is already captured, verify payment ID consistency
        if (payment.status === "captured") {
            const storedPaymentId = (payment.razorpayPaymentId || "").trim();
            if (!storedPaymentId) {
                console.error(
                    `[Webhook Payment Conflict] Order ${razorpayOrderId} is marked captured but is missing a stored payment ID. Webhook received ${candidateFromPayload ? `payment '${candidateFromPayload}'` : "no payment ID"}. Requires reconciliation.`
                );
                return {
                    handled: false,
                    conflict: true,
                    statusCode: 409,
                    reason: `Payment conflict: Order ${razorpayOrderId} is marked captured but is missing its original payment ID. ${candidateFromPayload ? `Received payment '${candidateFromPayload}'` : "Payload missing payment ID"} requires reconciliation.`,
                    event: eventType,
                    orderId: razorpayOrderId,
                    storedPaymentId: "",
                    incomingPaymentId: candidateFromPayload || ""
                };
            }

            if (candidateFromPayload && storedPaymentId !== candidateFromPayload) {
                console.error(
                    `[Webhook Payment Conflict] Order ${razorpayOrderId} already captured with payment '${storedPaymentId}'. Webhook received different payment '${candidateFromPayload}'. Requires reconciliation.`
                );
                return {
                    handled: false,
                    conflict: true,
                    statusCode: 409,
                    reason: `Payment conflict: Order ${razorpayOrderId} already captured with payment '${storedPaymentId}', received '${candidateFromPayload}'`,
                    event: eventType,
                    orderId: razorpayOrderId,
                    storedPaymentId,
                    incomingPaymentId: candidateFromPayload
                };
            }
            return {
                handled: true,
                event: eventType,
                status: "captured",
                alreadyCaptured: true
            };
        }

        // For pending/non-captured payments, genuine payment ID is required to proceed with activation
        if (!genuinePaymentId) {
            console.warn(
                `[Webhook] Activation deferred: No genuine Razorpay payment ID found in payload or payment record. Event: '${eventType}', Order: '${razorpayOrderId}'`
            );
            return {
                handled: false,
                deferred: true,
                reason: "Missing genuine Razorpay payment ID for activation",
                event: eventType,
                orderId: razorpayOrderId
            };
        }

        await verifyGatewayPaymentAgainstOrder({ payment, razorpayPaymentId: genuinePaymentId });

        // Directly invoke shared activation engine with genuine payment ID
        await executeSubscriptionActivation({
            payment,
            razorpayPaymentId: genuinePaymentId
        });

        return { handled: true, event: eventType, status: "captured" };
    }

    if (eventType === "payment.failed") {
        const subscriberId = payment.subscriberRole === "creator" ? payment.subscriber : (payment.brand || payment.subscriber);
        const reconciliation = await reconcileSubscriptionPaymentsService({
            subscriberRole: payment.subscriberRole,
            subscriberId
        });
        return {
            handled: true,
            event: eventType,
            status: reconciliation.openOrders ? "pending" : "failed",
            verificationUnavailable: reconciliation.verificationUnavailable
        };
    }

    return { handled: true, event: eventType, status: "ignored" };
};

export default {
    verifyRazorpaySignature,
    createSubscriptionOrderService,
    recordSubscriptionCheckoutAttemptService,
    verifySubscriptionPaymentService,
    handleSubscriptionWebhookService,
    reconcileSubscriptionPaymentsService,
    reconcileBrandSubscriptionPaymentsService,
    recoverOrphanSubscriptionOrdersService,
    inspectSubscriptionPaymentGatewayService,
    executeSubscriptionActivation
};

