import mongoose from "mongoose";

const creatorTrialConfigSchema = new mongoose.Schema(
    {
        key: {
            type: String,
            default: "creator_trial",
            unique: true,
            immutable: true
        },
        isEnabled: {
            type: Boolean,
            default: true
        },
        durationDays: {
            type: Number,
            default: 5,
            min: 1,
            max: 90
        },
        credits: {
            type: Number,
            default: 5,
            min: 1,
            max: 100
        },
        title: {
            type: String,
            trim: true,
            default: "Free Trial",
            maxlength: 100
        },
        description: {
            type: String,
            trim: true,
            default: "Try CreatorLink risk-free. Available once per lifetime.",
            maxlength: 300
        },
        feature1: {
            type: String,
            trim: true,
            default: "Campaign Application Credits",
            maxlength: 150
        },
        feature2: {
            type: String,
            trim: true,
            default: "Full access to apply",
            maxlength: 150
        },
        feature3: {
            type: String,
            trim: true,
            default: "One-time lifetime eligibility (non-renewable)",
            maxlength: 150
        }
    },
    { timestamps: true }
);

const CreatorTrialConfig = mongoose.model("CreatorTrialConfig", creatorTrialConfigSchema);

export const getOrCreateCreatorTrialConfig = async () => {
    let config = await CreatorTrialConfig.findOne({ key: "creator_trial" });
    if (!config) {
        config = await CreatorTrialConfig.create({
            key: "creator_trial",
            isEnabled: true,
            durationDays: 5,
            credits: 5
        });
    }
    return config;
};

export default CreatorTrialConfig;
