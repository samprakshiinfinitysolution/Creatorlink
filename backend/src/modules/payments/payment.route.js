import express from "express";

import authenticateUser from "../../middleware/auth.middleware.js";
import authorizeRoles from "../../middleware/role.middleware.js";

import {
    createBrandPaymentOrder,
    verifyBrandPayment,
    reportBrandPaymentFailure,
    getBrandPayments,
    getBrandPaymentById,
    getCreatorPayments,
    getCreatorPaymentById
} from "./payment.controller.js";

// =========================================================
// BRAND PAYMENT ROUTER
// =========================================================
const brandPaymentRouter = express.Router();

brandPaymentRouter.use(
    authenticateUser,
    authorizeRoles("brand")
);

// Brand initiates Razorpay order creation for a completed workspace
brandPaymentRouter.post(
    "/create-order",
    createBrandPaymentOrder
);

// Brand verifies Razorpay payment signature & payment status after Checkout
brandPaymentRouter.post(
    "/verify",
    verifyBrandPayment
);

// Brand reports Razorpay failed payment attempt verified server-side with gateway
brandPaymentRouter.post(
    "/report-failed",
    reportBrandPaymentFailure
);

// Brand fetches their payments list
brandPaymentRouter.get(
    "/",
    getBrandPayments
);

// Brand checks creator's saved payout methods (UPI / Bank) for a workspace
brandPaymentRouter.get(
    "/creator-payout-methods/:workspaceId",
    async (req, res, next) => {
        try {
            const { workspaceId } = req.params;
            const Workspace = (await import("../workspace/workspace.model.js")).default;
            const CreatorProfile = (await import("../creator/profile/profile.model.js")).default;
            const ws = await Workspace.findById(workspaceId).select("creator").lean();
            if (!ws) {
                return res.status(404).json({ success: false, message: "Workspace not found" });
            }
            const profile = await CreatorProfile.findOne({
                $or: [{ user: ws.creator }, { _id: ws.creator }]
            }).select("payoutDetails").lean();
            const pd = profile?.payoutDetails || {};
            const hasUpi = Boolean(pd.upiId && pd.upiId.trim());
            const hasBank = Boolean(
                pd.bankAccount?.accountNumber?.trim() && pd.bankAccount?.ifscCode?.trim()
            );
            return res.status(200).json({
                success: true,
                data: {
                    hasUpi,
                    hasBank,
                    upiId: hasUpi ? pd.upiId.trim() : "",
                    bankName: pd.bankAccount?.bankName || "",
                    accountNumberLast4: hasBank ? pd.bankAccount.accountNumber.trim().slice(-4) : "",
                },
            });
        } catch (err) {
            return next(err);
        }
    }
);

// Brand fetches single payment by ID
brandPaymentRouter.get(
    "/:id",
    getBrandPaymentById
);

// =========================================================
// CREATOR PAYMENT ROUTER
// =========================================================
const creatorPaymentRouter = express.Router();

creatorPaymentRouter.use(
    authenticateUser,
    authorizeRoles("creator")
);

// Creator fetches received payments list
creatorPaymentRouter.get(
    "/",
    getCreatorPayments
);

// Creator fetches single received payment by ID
creatorPaymentRouter.get(
    "/:id",
    getCreatorPaymentById
);

// =========================================================
// RAZORPAYX PAYOUT WEBHOOK ROUTER
// =========================================================
const paymentWebhookRouter = express.Router();

paymentWebhookRouter.post("/razorpayx/webhook", async (req, res) => {
    try {
        const webhookSecret = process.env.RAZORPAYX_WEBHOOK_SECRET?.trim();
        if (webhookSecret) {
            const signature = req.headers["x-razorpay-signature"];
            if (!signature) {
                return res.status(400).json({ success: false, message: "Missing webhook signature" });
            }
            const crypto = await import("crypto");
            const payloadToVerify = req.rawBody || Buffer.from(JSON.stringify(req.body || {}));
            const expected = crypto
                .createHmac("sha256", webhookSecret)
                .update(payloadToVerify)
                .digest("hex");
            if (expected !== signature) {
                return res.status(400).json({ success: false, message: "Invalid webhook signature" });
            }
        }

        const event = req.body?.event;
        const payoutEntity = req.body?.payload?.payout?.entity;
        const payoutId = payoutEntity?.id;

        if (payoutId && ["payout.processed", "payout.failed", "payout.reversed"].includes(event)) {
            const Payment = (await import("./payment.model.js")).default;
            const isProcessed = event === "payout.processed";
            await Payment.updateOne(
                { razorpayxPayoutId: payoutId },
                {
                    $set: {
                        payoutStatus: isProcessed ? "processed" : "failed",
                        payoutError: isProcessed
                            ? ""
                            : payoutEntity?.failure_reason || `Payout ${event.replace("payout.", "")}`
                    }
                }
            );
        }

        return res.status(200).json({ success: true, received: true });
    } catch {
        return res.status(200).json({ success: true, received: true });
    }
});

export {
    brandPaymentRouter,
    creatorPaymentRouter,
    paymentWebhookRouter
};
