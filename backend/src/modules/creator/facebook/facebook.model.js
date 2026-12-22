import mongoose from "mongoose";

const encryptedTokenSchema = new mongoose.Schema(
    {
        iv: {
            type: String,
            required: true,
            trim: true
        },
        content: {
            type: String,
            required: true,
            trim: true
        },
        tag: {
            type: String,
            required: true,
            trim: true
        }
    },
    {
        _id: false
    }
);

const facebookAccountSchema = new mongoose.Schema(
    {
        // Links this Facebook Page with the authenticated CreatorLink creator.
        // References the Auth collection (Auth._id).
        creator: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Auth",
            required: true,
            index: true
        },

        // Unique Facebook Page ID assigned by Meta; scoped by the Creator + Page compound index.
        pageId: {
            type: String,
            required: true,
            trim: true,
            index: true
        },

        // Name of the Facebook Page.
        pageName: {
            type: String,
            required: true,
            trim: true
        },

        // Facebook Page username / vanity handle (if set).
        username: {
            type: String,
            trim: true,
            default: ""
        },

        // Category assigned to the Facebook Page.
        category: {
            type: String,
            trim: true,
            default: ""
        },

        // Canonical URL of the Facebook Page.
        pageUrl: {
            type: String,
            trim: true,
            default: ""
        },

        // Total verified followers count fetched from Meta API.
        followersCount: {
            type: Number,
            default: 0,
            min: 0
        },

        // Total page fans / page likes count fetched from Meta API.
        fanCount: {
            type: Number,
            default: 0,
            min: 0
        },

        // Average views across recent page videos/posts.
        averageViews: {
            type: Number,
            default: null,
            min: 0
        },

        // Latest (newest) page video/post views.
        latestViews: {
            type: Number,
            default: null,
            min: 0
        },

        // URL to the Facebook Page's profile / avatar picture.
        profilePictureUrl: {
            type: String,
            trim: true,
            default: ""
        },

        // Tasks / permissions the creator holds on this page (e.g. MANAGE, CREATE_CONTENT).
        tasks: {
            type: [String],
            default: []
        },

        // AES-256-GCM encrypted Page-scoped access token (never stored in plaintext).
        encryptedPageAccessToken: {
            type: encryptedTokenSchema,
            required: true
        },

        // AES-256-GCM encrypted User access token (optional, retained for multi-page management or refresh).
        encryptedUserAccessToken: {
            type: encryptedTokenSchema,
            default: null
        },

        // Timestamp when the access token expires (if applicable).
        tokenExpiresAt: {
            type: Date,
            default: null
        },

        // Flag indicating whether CreatorProfile sync needs reconciliation.
        needsProfileSync: {
            type: Boolean,
            default: false,
            index: true
        },

        // Monotonic version counter incremented on every fresh sync from Meta API.
        syncVersion: {
            type: Number,
            default: 0,
            index: true
        },

        // Timestamp of the most recent data sync from Meta Graph API.
        lastSyncedAt: {
            type: Date,
            default: null
        },

        // Connection status of the Facebook integration.
        status: {
            type: String,
            enum: ["CONNECTED", "DISCONNECTED", "EXPIRED"],
            default: "CONNECTED",
            index: true
        },

        // Reason or error message when the connection is disconnected or expired.
        disconnectionReason: {
            type: String,
            trim: true,
            default: ""
        },

        // Timestamp of the most recent automatic or manual sync attempt.
        lastSyncAttemptAt: {
            type: Date,
            default: null
        },

        // Earliest timestamp when a failed page is eligible for automatic retry.
        nextSyncRetryAt: {
            type: Date,
            default: null
        },

        // Count of consecutive failed sync attempts (reset to 0 upon successful sync).
        consecutiveSyncFailures: {
            type: Number,
            default: 0,
            min: 0
        },

        // Sanitized diagnostic summary of the most recent sync failure (never stores tokens).
        lastSyncError: {
            type: String,
            trim: true,
            default: ""
        }
    },
    {
        timestamps: true
    }
);

// Compound indexes for connected stale-page discovery, oldest-first sorting, and retry eligibility.
facebookAccountSchema.index({ status: 1, lastSyncedAt: 1, nextSyncRetryAt: 1 });
facebookAccountSchema.index({ status: 1, nextSyncRetryAt: 1 });
facebookAccountSchema.index({ creator: 1, pageId: 1 }, { unique: true });

const FacebookAccount = mongoose.model("FacebookAccount", facebookAccountSchema);

export default FacebookAccount;
