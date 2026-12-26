import asyncHandler from "../../utils/asyncHandler.js";
import sendResponse from "../../utils/response.js";
import Payment from "./payment.model.js";
import CreatorProfile from "../creator/profile/profile.model.js";
import Auth from "../auth/auth.model.js";
import { createContact, createFundAccount, createPayout } from "./razorpayx.service.js";

import {
    createBrandPaymentOrderService,
    verifyBrandPaymentService,
    reportBrandPaymentFailureService,
    getBrandPaymentsService,
    getBrandPaymentByIdService,
    getCreatorPaymentsService,
    getCreatorPaymentByIdService
} from "./payment.service.js";

// =========================================================
// BRAND PAYMENT CONTROLLERS
// =========================================================

// Brand initiates Razorpay Order creation for a completed workspace
const createBrandPaymentOrder = asyncHandler(async (req, res) => {
    const result = await createBrandPaymentOrderService(
        req.user.userId,
        req.body
    );

    return sendResponse(
        res,
        201,
        "Razorpay order created successfully",
        result
    );
});

// Brand verifies Razorpay payment signature & server-side payment status
const verifyBrandPayment = asyncHandler(async (req, res) => {
    const result = await verifyBrandPaymentService(
        req.user.userId,
        req.body
    );

    let payoutMeta = {
        payoutStatus: "not_initiated",
        payoutMode: null,
        razorpayxPayoutId: "",
        payoutError: ""
    };

    try {
        const paymentId = result?.payment?._id || result?._id;
        const paymentDoc = paymentId
            ? await Payment.findById(paymentId)
            : await Payment.findOne({ razorpayOrderId: req.body?.razorpay_order_id });

        if (paymentDoc && paymentDoc.status === "paid" && paymentDoc.payoutStatus === "not_initiated") {
            const [creatorProfile, creatorAuth] = await Promise.all([
                CreatorProfile.findOne({
                    $or: [{ user: paymentDoc.creator }, { _id: paymentDoc.creator }]
                })
                    .select("payoutDetails name")
                    .lean(),
                Auth.findById(paymentDoc.creator).select("name email").lean()
            ]);

            const pd = creatorProfile?.payoutDetails || {};
            const hasUpi = Boolean(pd.upiId && pd.upiId.trim());
            const hasBank = Boolean(
                pd.bankAccount?.accountNumber?.trim() && pd.bankAccount?.ifscCode?.trim()
            );

            let method = req.body?.selectedPayoutMethod;
            if (method === "upi" && !hasUpi) method = hasBank ? "bank" : "";
            if (method === "bank" && !hasBank) method = hasUpi ? "upi" : "";
            if (!method) method = hasUpi ? "upi" : hasBank ? "bank" : "";

            if (!method) {
                paymentDoc.payoutStatus = "failed";
                paymentDoc.payoutError = "Creator has no saved UPI or Bank payout details";
                await paymentDoc.save();
            } else if (!process.env.RAZORPAYX_ACCOUNT_NUMBER?.trim()) {
                paymentDoc.payoutStatus = "pending_setup";
                paymentDoc.payoutMode = method === "upi" ? "UPI" : "IMPS";
                paymentDoc.payoutError = "RAZORPAYX_ACCOUNT_NUMBER not configured yet";
                await paymentDoc.save();
            } else {
                const mode = method === "upi" ? "UPI" : "IMPS";
                const contact = await createContact({
                    name: creatorAuth?.name || creatorProfile?.name || "CreatorLink Creator",
                    email: creatorAuth?.email,
                    referenceId: String(paymentDoc.creator)
                });
                const fundAccount = await createFundAccount({
                    contactId: contact.id,
                    method,
                    upiId: pd.upiId,
                    bankAccount: pd.bankAccount
                });
                const payout = await createPayout({
                    accountNumber: process.env.RAZORPAYX_ACCOUNT_NUMBER.trim(),
                    fundAccountId: fundAccount.id,
                    amountPaise: Math.round(Number(paymentDoc.amount) * 100),
                    mode,
                    referenceId: String(paymentDoc._id),
                    notes: {
                        type: "creator_payout",
                        workspaceId: String(paymentDoc.workspace)
                    }
                });

                paymentDoc.razorpayxContactId = contact.id || "";
                paymentDoc.razorpayxFundAccountId = fundAccount.id || "";
                paymentDoc.razorpayxPayoutId = payout.id || "";
                paymentDoc.payoutMode = mode;
                paymentDoc.payoutInitiatedAt = new Date();
                paymentDoc.payoutStatus = payout?.status === "processed" ? "processed" : "processing";
                paymentDoc.payoutError = "";
                await paymentDoc.save();
            }

            payoutMeta = {
                payoutStatus: paymentDoc.payoutStatus,
                payoutMode: paymentDoc.payoutMode,
                razorpayxPayoutId: paymentDoc.razorpayxPayoutId,
                payoutError: paymentDoc.payoutError
            };
        }
    } catch (payoutErr) {
        try {
            const paymentId = result?.payment?._id || result?._id;
            if (paymentId) {
                await Payment.updateOne(
                    { _id: paymentId },
                    {
                        $set: {
                            payoutStatus: "failed",
                            payoutError: payoutErr?.message || "RazorpayX payout failed"
                        }
                    }
                );
            }
        } catch {
            // Non-blocking
        }
        payoutMeta = {
            payoutStatus: "failed",
            payoutMode: null,
            razorpayxPayoutId: "",
            payoutError: payoutErr?.message || "RazorpayX payout failed"
        };
    }

    return sendResponse(
        res,
        200,
        result.message || "Payment verified successfully",
        {
            ...result,
            ...payoutMeta
        }
    );
});

// Brand reports a failed payment attempt verified server-side with gateway
const reportBrandPaymentFailure = asyncHandler(async (req, res) => {
    const result = await reportBrandPaymentFailureService(
        req.user.userId,
        req.body
    );

    return sendResponse(
        res,
        200,
        result.message || "Payment status updated to failed",
        result
    );
});

// Brand fetches their payment history list
const getBrandPayments = asyncHandler(async (req, res) => {
    const result = await getBrandPaymentsService(
        req.user.userId,
        req.query
    );

    return sendResponse(
        res,
        200,
        "Payments fetched successfully",
        result
    );
});

// Brand fetches single payment details by ID
const getBrandPaymentById = asyncHandler(async (req, res) => {
    const payment = await getBrandPaymentByIdService(
        req.user.userId,
        req.params.id
    );

    return sendResponse(
        res,
        200,
        "Payment fetched successfully",
        payment
    );
});

// =========================================================
// CREATOR PAYMENT CONTROLLERS
// =========================================================

// Creator fetches list of received payments
const getCreatorPayments = asyncHandler(async (req, res) => {
    const result = await getCreatorPaymentsService(
        req.user.userId,
        req.query
    );

    return sendResponse(
        res,
        200,
        "Received payments fetched successfully",
        result
    );
});

// Creator fetches single received payment details by ID
const getCreatorPaymentById = asyncHandler(async (req, res) => {
    const payment = await getCreatorPaymentByIdService(
        req.user.userId,
        req.params.id
    );

    return sendResponse(
        res,
        200,
        "Received payment fetched successfully",
        payment
    );
});

export {
    createBrandPaymentOrder,
    verifyBrandPayment,
    reportBrandPaymentFailure,
    getBrandPayments,
    getBrandPaymentById,
    getCreatorPayments,
    getCreatorPaymentById
};
