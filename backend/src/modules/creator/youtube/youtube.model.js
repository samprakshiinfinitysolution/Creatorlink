import mongoose from "mongoose";

const recentVideoSchema = new mongoose.Schema(
    {
        videoId: { type: String, required: true, trim: true },
        title: { type: String, trim: true, default: "" },
        thumbnailUrl: { type: String, trim: true, default: "" },
        publishedAt: { type: Date, default: null },
        viewCount: { type: Number, min: 0, default: null },
        likeCount: { type: Number, min: 0, default: null },
        commentCount: { type: Number, min: 0, default: null }
    },
    { _id: false }
);

const youtubeAccountSchema = new mongoose.Schema(
    {
        creator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            required: true,
            index: true
        },
        connection: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "YouTubeConnection",
            required: true,
            index: true
        },
        channelId: {
            type: String,
            required: true,
            unique: true,
            trim: true
        },
        channelTitle: {
            type: String,
            required: true,
            trim: true
        },
        customUrl: {
            type: String,
            trim: true,
            default: ""
        },
        description: {
            type: String,
            trim: true,
            default: ""
        },
        profilePictureUrl: {
            type: String,
            trim: true,
            default: ""
        },
        subscriberCount: {
            type: Number,
            min: 0,
            default: 0
        },
        videoCount: {
            type: Number,
            min: 0,
            default: 0
        },
        viewCount: {
            type: Number,
            min: 0,
            default: 0
        },
        averageViews: {
            type: Number,
            min: 0,
            default: null
        },
        latestViews: {
            type: Number,
            min: 0,
            default: null
        },
        uploadsPlaylistId: {
            type: String,
            trim: true,
            default: ""
        },
        recentVideos: {
            type: [recentVideoSchema],
            default: [],
            validate: {
                validator: (arr) => !Array.isArray(arr) || arr.length <= 10,
                message: "recentVideos cannot exceed 10 entries."
            }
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
        },
        lastSyncedAt: {
            type: Date,
            default: null
        },
        lastSyncAttemptAt: {
            type: Date,
            default: null
        },
        nextSyncRetryAt: {
            type: Date,
            default: null
        },
        consecutiveSyncFailures: {
            type: Number,
            min: 0,
            default: 0
        },
        lastSyncError: {
            type: String,
            trim: true,
            default: ""
        },
        syncVersion: {
            type: Number,
            min: 0,
            default: 0,
            index: true
        },
        needsProfileSync: {
            type: Boolean,
            default: false,
            index: true
        }
    },
    { timestamps: true }
);

youtubeAccountSchema.index({ status: 1, lastSyncedAt: 1, nextSyncRetryAt: 1 });
youtubeAccountSchema.index({ status: 1, nextSyncRetryAt: 1 });

const YouTubeAccount = mongoose.model("YouTubeAccount", youtubeAccountSchema);

export default YouTubeAccount;
