import mongoose from "mongoose";

const pageContentSchema = new mongoose.Schema(
    {
        pageSlug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        },
        title: {
            type: String,
            required: true,
            trim: true,
            default: "Untitled Page",
        },
        status: {
            type: String,
            enum: ["draft", "published"],
            default: "draft",
        },
        sections: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
    },
    {
        timestamps: true,
        minimize: false,
    }
);

const PageContent =
    mongoose.models.PageContent ||
    mongoose.model("PageContent", pageContentSchema);

export default PageContent;
