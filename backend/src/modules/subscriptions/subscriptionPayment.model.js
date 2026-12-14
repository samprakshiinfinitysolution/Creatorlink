import mongoose from "mongoose";

const subscriptionPaymentSchema = new mongoose.Schema(
    {
        brand: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            required: function () {
                return !this.subscriberRole || this.subscriberRole === "brand";
            }
        },
        subscriber: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            default: function () {
                return this.brand || null;
            },
            required: function () {
                return this.subscriberRole === "creator";
            },
            index: true
        },
        subscriberRole: {
            type: String,
            enum: ["brand", "creator"],
            default: "brand",
            required: true,
            index: true
        },
        subscription: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Subscription",
            required: true
        },
        plan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SubscriptionPlan",
            required: true
        },
        amount: {
            type: Number,
            required: true,
            min: 0
        },
        currency: {
            type: String,
            uppercase: true,
            trim: true,
            default: "INR",
            maxlength: 3
        },
        billingCycle: {
            type: String,
            enum: ["monthly", "yearly"],
            required: true
        },
        checkoutSnapshot: {
            type: mongoose.Schema.Types.Mixed,
            default: null
        },
        checkoutSnapshotSignature: {
            type: String,
            default: ""
        },
        status: {
            type: String,
            enum: [
                "pending",
                "captured",
                "failed",
                "refunded",
                "cancelled",
                "expired"
            ],
            default: "pending",
            index: true
        },
        razorpayOrderStatus: {
            type: String,
            enum: ["created", "attempted", "paid", "failed", "cancelled", "expired"],
            default: "created",
            index: true
        },
        // This is a local retry/trial policy marker, never a claim about Razorpay's order state.
        checkoutResolution: {
            type: String,
            enum: ["open", "local_timeout", "gateway_terminal", "creation_rejected"],
            default: "open",
            index: true
        },
        checkoutExpiresAt: {
            type: Date,
            default: null,
            index: true
        },
        razorpayOrderId: {
            type: String,
            default: "",
            trim: true
        },
        razorpayPaymentId: {
            type: String,
            trim: true,
            default: ""
        },
        paidAt: {
            type: Date,
            default: null
        },
        checkoutAttemptCounter: {
            type: Number,
            default: 0,
            min: 0
        },
        checkoutIntentId: {
            type: String,
            trim: true,
            default: ""
        },
        gatewayReceipt: {
            type: String,
            trim: true,
            default: ""
        },
        checkoutIntentStatus: {
            type: String,
            enum: ["legacy", "creating", "linked", "recovery_required", "creation_rejected", "manual_review"],
            default: "legacy",
            index: true
        }
    },
    {
        timestamps: true
    }
);

subscriptionPaymentSchema.index({ brand: 1, createdAt: -1 });
subscriptionPaymentSchema.index({ subscriber: 1, createdAt: -1 });
subscriptionPaymentSchema.index(
    { razorpayOrderId: 1 },
    { unique: true, partialFilterExpression: { razorpayOrderId: { $type: "string", $gt: "" } } }
);
subscriptionPaymentSchema.index(
    { checkoutIntentId: 1 },
    { unique: true, partialFilterExpression: { checkoutIntentId: { $type: "string", $gt: "" } } }
);
subscriptionPaymentSchema.index(
    { gatewayReceipt: 1 },
    { unique: true, partialFilterExpression: { gatewayReceipt: { $type: "string", $gt: "" } } }
);
subscriptionPaymentSchema.index(
    { razorpayPaymentId: 1 },
    {
        unique: true,
        partialFilterExpression: {
            razorpayPaymentId: { $type: "string", $gt: "" }
        }
    }
);

const SubscriptionPayment = mongoose.model("SubscriptionPayment", subscriptionPaymentSchema);

export default SubscriptionPayment;
