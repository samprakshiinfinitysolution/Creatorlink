import mongoose from "mongoose";

const creditBucketSchema = new mongoose.Schema(
    {
        subscriptionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Subscription",
            default: null
        },
        paymentId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
        },
        allocationType: {
            type: String,
            enum: ["initial_purchase", "renewal", "monthly_anniversary", "trial", "manual_adjustment"],
            default: "initial_purchase"
        },
        grantedCredits: {
            type: Number,
            required: true,
            min: 1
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
            trim: true,
            default: ""
        }
    },
    { _id: true }
);

const creatorCreditBalanceSchema = new mongoose.Schema(
    {
        creator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            required: true,
            unique: true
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
        lastAllocatedAt: {
            type: Date,
            default: null
        },
        buckets: {
            type: [creditBucketSchema],
            default: []
        }
    },
    {
        timestamps: true
    }
);

const CreatorCreditBalance = mongoose.model("CreatorCreditBalance", creatorCreditBalanceSchema);

export default CreatorCreditBalance;
