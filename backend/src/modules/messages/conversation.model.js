import mongoose from "mongoose";

const conversationSchema = new mongoose.Schema(
    {
        // Deterministic sorted participant pair key ("<idA>:<idB>") ensuring one active
        // unified conversation per Brand-Creator pair.
        pairKey: {
            type: String,
            trim: true
        },

        // Users participating in the conversation (Brand and Creator).
        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Auth",
                required: true
            }
        ],

        // Primary/initial booking context reference (kept for backward compatibility).
        booking: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Booking"
        },

        // Primary/initial campaign context reference (kept for backward compatibility).
        campaign: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Campaign"
        },

        // All bookings associated with this Brand-Creator pair (updated via $addToSet).
        bookings: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Booking"
            }
        ],

        // All campaigns associated with this Brand-Creator pair (updated via $addToSet).
        campaigns: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Campaign"
            }
        ],

        // Previous duplicate conversation IDs merged into this canonical conversation
        // so legacy notification links and deep links continue to resolve cleanly.
        legacyConversationIds: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "Conversation"
            }
        ],

        // Non-destructive archival fields for migrated duplicate conversations.
        isArchived: {
            type: Boolean,
            default: false
        },
        mergedInto: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Conversation",
            default: null
        },

        // Preview snippet of the last message sent.
        lastMessage: {
            type: String,
            trim: true,
            default: ""
        },

        // Timestamp of the last message sent.
        lastMessageAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

// Indexes for unified conversation uniqueness & listing.
// MongoDB-supported partial unique index (no sparse + partialFilterExpression conflict, no $ne).
conversationSchema.index(
    { pairKey: 1 },
    {
        unique: true,
        partialFilterExpression: {
            isArchived: false,
            pairKey: { $type: "string" }
        }
    }
);
conversationSchema.index({ participants: 1, updatedAt: -1 });
conversationSchema.index({ booking: 1 });
conversationSchema.index({ bookings: 1 });
conversationSchema.index({ campaign: 1 });
conversationSchema.index({ campaigns: 1 });
conversationSchema.index({ legacyConversationIds: 1 });

const Conversation = mongoose.model("Conversation", conversationSchema);

export default Conversation;
