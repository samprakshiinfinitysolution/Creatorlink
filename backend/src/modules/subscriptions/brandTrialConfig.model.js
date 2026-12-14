import mongoose from "mongoose";

const brandTrialConfigSchema = new mongoose.Schema(
    {
        key: { type: String, default: "brand_trial", unique: true, immutable: true },
        isEnabled: { type: Boolean, default: true },
        durationDays: { type: Number, default: 5, min: 1, max: 90 },
        credits: { type: Number, default: 5, min: 1, max: 100 },
        title: { type: String, trim: true, default: "Free Trial", maxlength: 100 },
        description: { type: String, trim: true, default: "Try CreatorLink with Brand credits and campaign tools. Available once per lifetime.", maxlength: 300 },
        feature1: { type: String, trim: true, default: "Brand credit allocation", maxlength: 150 },
        feature2: { type: String, trim: true, default: "Campaign creation and publishing", maxlength: 150 },
        feature3: { type: String, trim: true, default: "One-time lifetime eligibility", maxlength: 150 }
    },
    { timestamps: true }
);

const BrandTrialConfig = mongoose.model("BrandTrialConfig", brandTrialConfigSchema);

export const getOrCreateBrandTrialConfig = async () => {
    let config = await BrandTrialConfig.findOne({ key: "brand_trial" });
    if (!config) {
        config = await BrandTrialConfig.create({ key: "brand_trial", isEnabled: true, durationDays: 5, credits: 5 });
    }
    return config;
};

export default BrandTrialConfig;
