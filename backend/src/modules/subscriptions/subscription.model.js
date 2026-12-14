import mongoose from "mongoose";

const planSnapshotSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true
        },
        slug: {
            type: String,
            required: true,
            trim: true
        },
        version: {
            type: Number,
            default: 1
        },
        price: {
            type: Number,
            required: true,
            min: 0
        },
        currency: {
            type: String,
            uppercase: true,
            trim: true,
            default: "INR"
        },
        billingCycle: {
            type: String,
            enum: ["trial", "monthly", "yearly"],
            required: true
        },
        targetRole: {
            type: String,
            enum: ["brand", "creator"],
            default: "brand"
        },
        monthlyContactQuota: {
            // Deprecated historical snapshot data. Runtime entitlement comes from credit wallets.
            type: Number,
            default: undefined,
            min: 0
        },
        monthlyCredits: {
            type: Number,
            default: 0,
            min: 0
        },
        monthlyApplicationCredits: {
            type: Number,
            default: 0,
            min: 0
        },
        features: [
            {
                type: String,
                trim: true
            }
        ],
        description: {
            type: String,
            trim: true
        },
        durationDays: {
            type: Number,
            min: 1
        },
        feature1: {
            type: String,
            trim: true
        },
        feature2: {
            type: String,
            trim: true
        },
        feature3: {
            type: String,
            trim: true
        }
    },
    { _id: false }
);

const quotaStateSchema = new mongoose.Schema(
    {
        // Deprecated Brand quota fields retained for historical document compatibility.
        trialQuotaLimit: {
            type: Number,
            default: undefined,
            min: 0
        },
        trialQuotaUsed: {
            type: Number,
            default: undefined,
            min: 0
        },

        // Deprecated Brand quota fields retained for historical document compatibility.
        currentCalendarMonthKey: {
            type: String,
            trim: true,
            default: undefined
        },
        monthlyQuotaLimit: {
            type: Number,
            default: undefined,
            min: 0
        },
        monthlyQuotaUsed: {
            type: Number,
            default: undefined,
            min: 0
        },

        // Creator application credits
        monthlyCreditsAllocated: {
            type: Number,
            default: 0,
            min: 0
        },
        creditsUsed: {
            type: Number,
            default: 0,
            min: 0
        }
    },
    { _id: false }
);

const subscriptionSchema = new mongoose.Schema(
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
        plan: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "SubscriptionPlan",
            default: null
        },
        planSnapshot: {
            type: planSnapshotSchema,
            required: true
        },
        status: {
            type: String,
            enum: [
                "trialing",
                "active",
                "past_due",
                "canceled",
                "expired",
                "suspended"
            ],
            required: true,
            index: true
        },
        billingCycle: {
            type: String,
            enum: ["trial", "monthly", "yearly"],
            required: true
        },
        isComplimentary: {
            type: Boolean,
            default: false
        },
        trialStartDate: {
            type: Date,
            default: null
        },
        trialEndDate: {
            type: Date,
            default: null
        },
        currentPeriodStart: {
            type: Date,
            required: true
        },
        currentPeriodEnd: {
            type: Date,
            required: true
        },
        quotaState: {
            type: quotaStateSchema,
            default: () => ({})
        },
        cancelAtPeriodEnd: {
            type: Boolean,
            default: false
        },
        canceledAt: {
            type: Date,
            default: null
        },
        gracePeriodEnd: {
            type: Date,
            default: null
        },
        checkoutLockToken: {
            type: String,
            default: ""
        },
        checkoutLockExpiresAt: {
            type: Date,
            default: null
        },
        razorpayPaymentId: {
            type: String,
            trim: true,
            default: ""
        },
        razorpayOrderId: {
            type: String,
            trim: true,
            default: ""
        },
        trialEligibility: {
            isFlagged: {
                type: Boolean,
                default: false
            },
            flagReasons: [
                {
                    type: String,
                    trim: true
                }
            ],
            evaluatedAt: {
                type: Date,
                default: null
            }
        },
        queuedSubscriptions: {
            type: [
                new mongoose.Schema(
                    {
                        plan: {
                            type: mongoose.Schema.Types.ObjectId,
                            ref: "SubscriptionPlan",
                            required: true
                        },
                        planSnapshot: {
                            type: mongoose.Schema.Types.Mixed,
                            required: true
                        },
                        billingCycle: {
                            type: String,
                            enum: ["monthly", "yearly"],
                            required: true
                        },
                        paymentId: {
                            type: mongoose.Schema.Types.ObjectId,
                            ref: "SubscriptionPayment",
                            required: true
                        },
                        razorpayOrderId: {
                            type: String,
                            required: true,
                            trim: true
                        },
                        razorpayPaymentId: {
                            type: String,
                            required: true,
                            trim: true
                        },
                        scheduledStartDate: {
                            type: Date,
                            required: true
                        },
                        scheduledEndDate: {
                            type: Date,
                            required: true
                        },
                        status: {
                            type: String,
                            enum: ["queued", "activated", "canceled"],
                            default: "queued"
                        },
                        creditsGranted: {
                            type: Boolean,
                            default: false
                        },
                        activatedAt: {
                            type: Date,
                            default: null
                        },
                        queuedAt: {
                            type: Date,
                            default: Date.now
                        }
                    },
                    { _id: true }
                )
            ],
            default: []
        }
    },
    {
        timestamps: true
    }
);

// Database-enforced invariant: A Brand can have at most ONE current subscription (trialing, active, or past_due)
subscriptionSchema.index(
    { brand: 1 },
    {
        name: "unique_active_brand_subscription",
        unique: true,
        partialFilterExpression: {
            status: { $in: ["trialing", "active", "past_due"] },
            brand: { $type: "objectId" }
        }
    }
);

// Database-enforced invariant: A Subscriber can have at most ONE current subscription (trialing, active, or past_due)
subscriptionSchema.index(
    { subscriber: 1, subscriberRole: 1 },
    {
        name: "unique_active_subscriber_subscription",
        unique: true,
        partialFilterExpression: {
            status: { $in: ["trialing", "active", "past_due"] },
            subscriber: { $type: "objectId" }
        }
    }
);

// Database-enforced invariant: A Creator can have at most ONE subscription document (all statuses including expired pre-activation)
subscriptionSchema.index(
    { subscriber: 1, subscriberRole: 1 },
    {
        name: "unique_creator_subscription",
        unique: true,
        partialFilterExpression: {
            subscriberRole: "creator",
            subscriber: { $type: "objectId" }
        }
    }
);

// Indexes for administrative monitoring and expiration checks
subscriptionSchema.index({ currentPeriodEnd: 1, status: 1 });
subscriptionSchema.index({ brand: 1, createdAt: -1 });
subscriptionSchema.index({ subscriber: 1, createdAt: -1 });

const Subscription = mongoose.model("Subscription", subscriptionSchema);

export default Subscription;
