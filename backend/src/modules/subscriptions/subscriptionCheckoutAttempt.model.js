import mongoose from "mongoose";

const subscriptionCheckoutAttemptSchema = new mongoose.Schema({
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionPayment", required: true, index: true },
    subscriber: { type: mongoose.Schema.Types.ObjectId, ref: "Auth", required: true, index: true },
    subscriberRole: { type: String, enum: ["brand", "creator"], required: true, index: true },
    razorpayOrderId: { type: String, required: true, trim: true },
    attemptId: { type: String, required: true, unique: true },
    attemptNumber: { type: Number, required: true, min: 1 },
    initiatedAt: { type: Date, required: true },
    openedAt: { type: Date, default: null },
    closedAt: { type: Date, default: null },
    outcome: {
        type: String,
        enum: ["initiated", "opened", "user_closed", "payment_failed", "payment_pending", "payment_succeeded", "verification_pending", "abandoned", "unknown"],
        default: "initiated",
        index: true
    },
    gatewayPaymentId: { type: String, default: "", trim: true },
    failureCode: { type: String, default: "", maxlength: 80 },
    failureDescription: { type: String, default: "", maxlength: 180 },
    verificationAt: { type: Date, default: null }
}, { timestamps: true });

subscriptionCheckoutAttemptSchema.index({ payment: 1, attemptNumber: 1 }, { unique: true });
subscriptionCheckoutAttemptSchema.index({ subscriber: 1, createdAt: -1 });

const SubscriptionCheckoutAttempt = mongoose.model("SubscriptionCheckoutAttempt", subscriptionCheckoutAttemptSchema);
export default SubscriptionCheckoutAttempt;
