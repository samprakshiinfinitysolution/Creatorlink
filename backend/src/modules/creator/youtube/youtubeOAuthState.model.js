import mongoose from "mongoose";

const encryptedTokenSchema = new mongoose.Schema(
    {
        iv: { type: String, required: true, trim: true },
        content: { type: String, required: true, trim: true },
        tag: { type: String, required: true, trim: true }
    },
    { _id: false }
);

const pendingChannelSchema = new mongoose.Schema(
    {
        channelId: { type: String, required: true, trim: true },
        channelTitle: { type: String, required: true, trim: true },
        customUrl: { type: String, trim: true, default: "" },
        description: { type: String, trim: true, default: "" },
        profilePictureUrl: { type: String, trim: true, default: "" },
        subscriberCount: { type: Number, min: 0, default: 0 },
        videoCount: { type: Number, min: 0, default: 0 },
        viewCount: { type: Number, min: 0, default: 0 },
        uploadsPlaylistId: { type: String, trim: true, default: "" }
    },
    { _id: false }
);

const youtubeOAuthStateSchema = new mongoose.Schema(
    {
        creator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            required: true,
            index: true
        },
        recordType: {
            type: String,
            enum: ["OAUTH_STATE", "SELECTION_TICKET"],
            default: "OAUTH_STATE",
            index: true
        },
        nonceHash: {
            type: String,
            trim: true,
            unique: true,
            sparse: true
        },
        ticketHash: {
            type: String,
            trim: true,
            unique: true,
            sparse: true
        },
        origin: {
            type: String,
            enum: ["onboarding", "profile", "settings"],
            default: "profile"
        },
        pendingChannels: {
            type: [pendingChannelSchema],
            default: []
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
        expiresAt: {
            type: Date,
            required: true
        },
        isConsumed: {
            type: Boolean,
            default: false
        },
        claimId: {
            type: String,
            default: null,
            trim: true
        },
        consumedAt: {
            type: Date,
            default: null
        },
        claimExpiresAt: {
            type: Date,
            default: null
        },
        isCompleted: {
            type: Boolean,
            default: false
        },
        completedAt: {
            type: Date,
            default: null
        }
    },
    { timestamps: true }
);

youtubeOAuthStateSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const YouTubeOAuthState = mongoose.model("YouTubeOAuthState", youtubeOAuthStateSchema);

export default YouTubeOAuthState;
