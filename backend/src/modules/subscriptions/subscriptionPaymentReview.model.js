import mongoose from "mongoose";

const subscriptionPaymentReviewSchema = new mongoose.Schema({
    caseKey: { type: String, required: true, index: true },
    payment: { type: mongoose.Schema.Types.ObjectId, ref: "SubscriptionPayment", required: true, index: true },
    subscriber: { type: mongoose.Schema.Types.ObjectId, ref: "Auth", default: null },
    subscriberRole: { type: String, enum: ["brand", "creator"], required: true, index: true },
    razorpayOrderId: { type: String, default: "", trim: true },
    actorType: { type: String, enum: ["system", "admin"], required: true },
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "Auth", default: null },
    eventType: { type: String, enum: ["case_detected", "admin_decision"], required: true },
    decision: {
        type: String,
        enum: ["pending_review", "request_evidence", "fulfillment_review", "refund_review", "no_financial_action"],
        required: true,
        index: true
    },
    reason: { type: String, required: true, trim: true, maxlength: 1000 },
    evidenceReference: { type: String, default: "", trim: true, maxlength: 300 },
    termsVerifiable: { type: Boolean, required: true },
    gatewaySnapshot: { type: mongoose.Schema.Types.Mixed, default: {} },
    confirmed: { type: Boolean, default: false },
    idempotencyKey: { type: String, required: true, unique: true, trim: true }
}, { timestamps: true });

subscriptionPaymentReviewSchema.index({ payment: 1, createdAt: -1 });
subscriptionPaymentReviewSchema.index({ subscriberRole: 1, decision: 1, createdAt: -1 });

const SubscriptionPaymentReview = mongoose.model("SubscriptionPaymentReview", subscriptionPaymentReviewSchema);
export default SubscriptionPaymentReview;
