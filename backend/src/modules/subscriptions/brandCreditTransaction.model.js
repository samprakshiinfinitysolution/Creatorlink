import mongoose from "mongoose";

const brandCreditTransactionSchema = new mongoose.Schema(
    {
        brand: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            required: true,
            index: true
        },
        type: {
            type: String,
            enum: [
                "subscription_grant",
                "trial_grant",
                "complimentary_grant",
                "campaign_deduction",
                "profile_unlock_deduction",
                "booking_proposal_deduction",
                "manual_adjustment",
                "subscription_expired",
                "legacy_migration"
            ],
            required: true
        },
        allocationType: {
            type: String,
            enum: ["trial", "monthly", "yearly", "complimentary", "manual_adjustment", "legacy_migration"],
            default: null
        },
        amount: {
            type: Number,
            required: true
        },
        balanceAfter: {
            type: Number,
            required: true,
            min: 0
        },
        referenceType: {
            type: String,
            enum: ["subscription", "campaign", "contact_unlock", "booking", "admin_audit", "system"],
            required: true
        },
        referenceId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true
        },
        reason: {
            type: String,
            trim: true,
            default: ""
        },
        requestPlanId: {
            type: mongoose.Schema.Types.ObjectId,
            default: null
        },
        requestDurationDays: {
            type: Number,
            default: null
        },
        idempotencyKey: {
            type: String,
            required: true,
            unique: true
        }
    },
    {
        timestamps: true
    }
);

brandCreditTransactionSchema.pre("validate", function () {
    const grantTypes = ["subscription_grant", "trial_grant", "complimentary_grant", "legacy_migration"];
    const debitTypes = ["campaign_deduction", "profile_unlock_deduction", "booking_proposal_deduction", "subscription_expired"];

    if (grantTypes.includes(this.type) && !(this.amount > 0)) {
        throw new Error(`${this.type} transaction amount must be positive`);
    }
    if (debitTypes.includes(this.type) && !(this.amount < 0)) {
        throw new Error(`${this.type} transaction amount must be negative`);
    }
    if (this.type === "manual_adjustment" && this.amount === 0) {
        throw new Error("manual_adjustment transaction amount cannot be zero");
    }
});

brandCreditTransactionSchema.index({ brand: 1, createdAt: -1 });

export default mongoose.model("BrandCreditTransaction", brandCreditTransactionSchema);
