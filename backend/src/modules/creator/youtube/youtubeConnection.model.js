import mongoose from "mongoose";

const encryptedTokenSchema = new mongoose.Schema(
    {
        iv: { type: String, required: true, trim: true },
        content: { type: String, required: true, trim: true },
        tag: { type: String, required: true, trim: true }
    },
    { _id: false }
);

const youtubeConnectionSchema = new mongoose.Schema(
    {
        creator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            required: true,
            unique: true
        },
        encryptedAccessToken: {
            type: encryptedTokenSchema,
            default: null,
            select: false
        },
        encryptedRefreshToken: {
            type: encryptedTokenSchema,
            default: null,
            select: false
        },
        tokenExpiresAt: {
            type: Date,
            default: null
        },
        grantedScopes: {
            type: [String],
            default: []
        },
        status: {
            type: String,
            enum: ["CONNECTED", "DISCONNECTED", "EXPIRED"],
            default: "CONNECTED",
            index: true
        },
        disconnectionReason: {
            type: String,
            trim: true,
            default: ""
        }
    },
    { timestamps: true }
);

const YouTubeConnection = mongoose.model("YouTubeConnection", youtubeConnectionSchema);

export default YouTubeConnection;
