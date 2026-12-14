import mongoose from "mongoose";

const brandCreditBucketSchema = new mongoose.Schema(
    {
        subscriptionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Subscription",
            default: null
        },
        paymentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SubscriptionPayment",
            default: null
        },
        allocationType: {
            type: String,
            enum: ["trial", "monthly", "yearly", "complimentary", "manual_adjustment", "legacy_migration"],
            required: true
        },
        grantedCredits: {
            type: Number,
            required: true,
            min: 0
        },
        usedCredits: {
            type: Number,
            default: 0,
            min: 0
        },
        remainingCredits: {
            type: Number,
            required: true,
            min: 0
        },
        grantedAt: {
            type: Date,
            default: Date.now
        },
        expiresAt: {
            type: Date,
            default: null
        },
        status: {
            type: String,
            enum: ["active", "exhausted", "expired"],
            default: "active"
        },
        idempotencyKey: {
            type: String,
            required: true
        }
    },
    { _id: true }
);

brandCreditBucketSchema.pre("validate", function () {
    if (this.usedCredits > this.grantedCredits) {
        throw new Error("usedCredits cannot exceed grantedCredits");
    }
    if (this.usedCredits + this.remainingCredits !== this.grantedCredits) {
        throw new Error("usedCredits + remainingCredits must equal grantedCredits");
    }
});

const brandCreditBalanceSchema = new mongoose.Schema(
    {
        brand: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            required: true,
            unique: true,
            index: true
        },
        currentBalance: {
            type: Number,
            default: 0,
            min: 0
        },
        lifetimeIssued: {
            type: Number,
            default: 0,
            min: 0
        },
        lifetimeConsumed: {
            type: Number,
            default: 0,
            min: 0
        },
        lifetimeExpired: {
            type: Number,
            default: 0,
            min: 0
        },
        buckets: {
            type: [brandCreditBucketSchema],
            default: []
        }
    },
    {
        timestamps: true
    }
);

export default mongoose.model("BrandCreditBalance", brandCreditBalanceSchema);
