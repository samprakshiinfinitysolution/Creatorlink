import "dotenv/config";
import mongoose from "mongoose";
import { fileURLToPath } from "url";
import Conversation from "../modules/messages/conversation.model.js";
import Message from "../modules/messages/message.model.js";
import Notification from "../modules/notifications/notification.model.js";
import { buildPairKey } from "../modules/messages/messages.service.js";

/**
 * Idempotent, transaction-safe, non-destructive migration script to unify duplicate
 * Brand-Creator conversations.
 *
 * Usage:
 *   node src/scripts/migrateUnifiedConversations.js           (dry-run, default — NO writes)
 *   node src/scripts/migrateUnifiedConversations.js --dry-run (dry-run — NO writes)
 *   node src/scripts/migrateUnifiedConversations.js --apply   (applies inside MongoDB transactions)
 *
 * Safe Index & Deployment Sequence:
 *   1. Run --dry-run to inspect duplicate pairs and message counts.
 *   2. Run --apply on a replica-set MongoDB instance (aborts safely if transactions are unsupported).
 *   3. Sync indexes (`Conversation.syncIndexes()`) after all active pairs have unique `pairKey` and `isArchived: false`.
 */

export const checkTransactionSupport = async (conn = mongoose.connection) => {
    try {
        const admin = conn.db?.admin();
        if (!admin) return false;
        const hello = await admin.command({ hello: 1 });
        return Boolean(hello?.setName || hello?.msg === "isdbgrid");
    } catch {
        return false;
    }
};

export const migratePairWithSession = async ({ pairKey, convs, session }) => {
    const canonical = convs[0];
    const duplicates = convs.slice(1);
    const dupIds = duplicates.map((d) => d._id);
    const allIds = convs.map((c) => c._id);

    const bookingSet = new Set();
    const campaignSet = new Set();
    const legacyIdSet = new Set(
        (canonical.legacyConversationIds || []).map((id) => id.toString())
    );

    for (const c of convs) {
        if (c.booking) bookingSet.add(c.booking.toString());
        if (c.campaign) campaignSet.add(c.campaign.toString());
        (c.bookings || []).forEach((b) => bookingSet.add(b.toString()));
        (c.campaigns || []).forEach((cp) => campaignSet.add(cp.toString()));
        if (c._id.toString() !== canonical._id.toString()) {
            legacyIdSet.add(c._id.toString());
        }
    }

    const expectedTotalMessages = await Message.countDocuments(
        { conversation: { $in: allIds } },
        { session }
    );

    // 1. Backfill original booking/campaign onto historical messages before merging.
    for (const c of convs) {
        if (c.booking || c.campaign) {
            await Message.updateMany(
                {
                    conversation: c._id,
                    booking: null,
                    campaign: null
                },
                {
                    $set: {
                        ...(c.booking ? { booking: c.booking } : {}),
                        ...(c.campaign ? { campaign: c.campaign } : {})
                    }
                },
                { session }
            );
        }
    }

    // 2. Reassign duplicate conversation messages to canonical._id.
    if (dupIds.length > 0) {
        await Message.updateMany(
            { conversation: { $in: dupIds } },
            { $set: { conversation: canonical._id } },
            { session }
        );
    }

    // 3. Verify total message count on canonical before archiving duplicates.
    const verifiedCanonicalMessages = await Message.countDocuments(
        { conversation: canonical._id },
        { session }
    );

    if (verifiedCanonicalMessages < expectedTotalMessages) {
        throw new Error(
            `Message count verification failed for pairKey=${pairKey}: expected >= ${expectedTotalMessages}, got ${verifiedCanonicalMessages}`
        );
    }

    // 4. Recalculate chronological latestMessage / latestMessageAt.
    const latestMsg = await Message.findOne(
        { conversation: canonical._id },
        null,
        { session }
    )
        .sort({ createdAt: -1, _id: -1 })
        .select("message createdAt")
        .lean();

    const bookingIds = Array.from(bookingSet).map((id) => new mongoose.Types.ObjectId(id));
    const campaignIds = Array.from(campaignSet).map((id) => new mongoose.Types.ObjectId(id));
    const legacyIds = Array.from(legacyIdSet).map((id) => new mongoose.Types.ObjectId(id));

    await Conversation.updateOne(
        { _id: canonical._id },
        {
            $set: {
                pairKey,
                isArchived: false,
                mergedInto: null,
                ...(latestMsg
                    ? { lastMessage: latestMsg.message || "", lastMessageAt: latestMsg.createdAt }
                    : {})
            },
            $addToSet: {
                ...(bookingIds.length > 0 ? { bookings: { $each: bookingIds } } : {}),
                ...(campaignIds.length > 0 ? { campaigns: { $each: campaignIds } } : {}),
                ...(legacyIds.length > 0 ? { legacyConversationIds: { $each: legacyIds } } : {})
            }
        },
        { session }
    );

    // 5. Archive duplicates (never delete) and update notification references.
    if (dupIds.length > 0) {
        await Conversation.updateMany(
            { _id: { $in: dupIds } },
            {
                $set: {
                    isArchived: true,
                    mergedInto: canonical._id
                },
                $unset: { pairKey: "" }
            },
            { session }
        );

        await Notification.updateMany(
            {
                entityType: "message",
                $or: [
                    { entityId: { $in: dupIds } },
                    { "metadata.conversationId": { $in: dupIds } }
                ]
            },
            {
                $set: {
                    entityId: canonical._id,
                    "metadata.conversationId": canonical._id
                }
            },
            { session }
        );
    }

    return { expectedTotalMessages, verifiedCanonicalMessages, archivedCount: dupIds.length };
};

export const runMigration = async ({ apply = false } = {}) => {
    const isDryRun = !apply;
    const uri = process.env.MONGO_URI || process.env.MONGODB_URI;
    if (!uri) {
        throw new Error("Missing MONGO_URI / MONGODB_URI in environment.");
    }

    await mongoose.connect(uri);
    console.log(`[UnifiedMessagesMigration] Mode: ${isDryRun ? "DRY-RUN (no writes)" : "APPLY (transactional)"}`);

    if (!isDryRun) {
        const txSupported = await checkTransactionSupport(mongoose.connection);
        if (!txSupported) {
            await mongoose.disconnect();
            throw new Error(
                "MongoDB multi-document transactions are unavailable (standalone instance). Aborting --apply safely to prevent non-atomic writes."
            );
        }
    }

    const activeConversations = await Conversation.find({
        isArchived: { $ne: true }
    })
        .sort({ lastMessageAt: -1, updatedAt: -1 })
        .lean();

    const groups = new Map();
    let skippedCount = 0;

    for (const conv of activeConversations) {
        const participantIds = (conv.participants || []).map((p) => p.toString());
        if (participantIds.length !== 2) {
            skippedCount += 1;
            continue;
        }
        const pairKey = buildPairKey(participantIds[0], participantIds[1]);
        if (!groups.has(pairKey)) groups.set(pairKey, []);
        groups.get(pairKey).push(conv);
    }

    console.log(`[UnifiedMessagesMigration] Total active conversations: ${activeConversations.length}`);
    console.log(`[UnifiedMessagesMigration] Unique Brand-Creator pairs: ${groups.size}`);
    console.log(`[UnifiedMessagesMigration] Skipped (non-pair): ${skippedCount}`);

    let duplicatePairs = 0;
    let duplicatesToArchive = 0;
    let messagesToRepoint = 0;

    for (const [pairKey, convs] of groups.entries()) {
        const canonical = convs[0];
        const duplicates = convs.slice(1);

        if (duplicates.length > 0) {
            duplicatePairs += 1;
            duplicatesToArchive += duplicates.length;
        }

        const dupIds = duplicates.map((d) => d._id);
        const dupMessageCount = dupIds.length > 0
            ? await Message.countDocuments({ conversation: { $in: dupIds } })
            : 0;
        messagesToRepoint += dupMessageCount;

        if (isDryRun) {
            if (duplicates.length > 0 || !canonical.pairKey || canonical.isArchived !== false) {
                console.log(
                    `  [DRY-RUN] pairKey=${pairKey} canonical=${canonical._id} duplicates=${duplicates.length} messagesToRepoint=${dupMessageCount}`
                );
            }
            continue;
        }

        const session = await mongoose.startSession();
        try {
            await session.withTransaction(async () => {
                await migratePairWithSession({ pairKey, convs, session });
            });
        } finally {
            await session.endSession();
        }
    }

    console.log(
        `[UnifiedMessagesMigration] Summary: duplicatePairs=${duplicatePairs}, duplicatesToArchive=${duplicatesToArchive}, messagesToRepoint=${messagesToRepoint}`
    );

    await mongoose.disconnect();
};

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
    const isApply = process.argv.includes("--apply") && !process.argv.includes("--dry-run");
    runMigration({ apply: isApply }).catch((err) => {
        console.error("[UnifiedMessagesMigration] Aborted:", err?.message || err);
        process.exit(1);
    });
}
