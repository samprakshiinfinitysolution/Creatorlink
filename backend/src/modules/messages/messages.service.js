import mongoose from "mongoose";

import Conversation from "./conversation.model.js";
import Message from "./message.model.js";
import Booking from "../booking/booking.model.js";
import Workspace from "../workspace/workspace.model.js";
import Auth from "../auth/auth.model.js";
import BrandProfile from "../brand/profile/profile.model.js";
import CreatorProfile from "../creator/profile/profile.model.js";
import Notification from "../notifications/notification.model.js";
import { createNotificationSafe } from "../notifications/notification.service.js";
import createApiError from "../../utils/ApiError.js";
import {
    getPagination,
    getPaginationData
} from "../../utils/pagination.js";

// Centralized messaging eligibility constants (verified against Booking & Workspace schemas).
const ELIGIBLE_BOOKING_STATUSES = ["accepted", "completed"];
const INELIGIBLE_WORKSPACE_STATUS = "cancelled";

// Deterministic pair key ensuring exactly one active unified conversation per Brand-Creator pair.
const buildPairKey = (userIdA, userIdB) => {
    const a = userIdA.toString();
    const b = userIdB.toString();
    return a < b ? `${a}:${b}` : `${b}:${a}`;
};

// Helper to enrich conversation participants with profile photo / brand logo
const attachConversationProfiles = async (conversations) => {
    if (!conversations) return conversations;
    const isSingle = !Array.isArray(conversations);
    const list = isSingle ? [conversations] : conversations;
    if (list.length === 0) return conversations;

    const participantIds = new Set();
    list.forEach((conv) => {
        const participants = conv.participants || [];
        participants.forEach((p) => {
            const pId = p?._id || (typeof p === "string" ? p : null);
            if (pId) participantIds.add(pId.toString());
        });
    });

    const idList = Array.from(participantIds).map((id) => new mongoose.Types.ObjectId(id));
    if (idList.length === 0) return conversations;

    const [brandProfiles, creatorProfiles] = await Promise.all([
        BrandProfile.find({ user: { $in: idList } }).select("user logo companyName").lean(),
        CreatorProfile.find({ user: { $in: idList } }).select("user name profileImage").lean()
    ]);

    const brandMap = new Map();
    brandProfiles.forEach((bp) => {
        if (bp.user) {
            brandMap.set(bp.user.toString(), {
                companyName: typeof bp.companyName === "string" ? bp.companyName.trim() : "",
                logo: bp.logo || ""
            });
        }
    });

    const creatorMap = new Map();
    creatorProfiles.forEach((cp) => {
        if (cp.user) {
            creatorMap.set(cp.user.toString(), {
                name: typeof cp.name === "string" ? cp.name.trim() : "",
                profileImage: cp.profileImage || ""
            });
        }
    });

    const enriched = list.map((conv) => {
        const convObj = conv.toObject ? conv.toObject() : { ...conv };
        if (Array.isArray(convObj.participants)) {
            convObj.participants = convObj.participants.map((p) => {
                if (!p || typeof p !== "object") return p;
                const pObj = p.toObject ? p.toObject() : { ...p };
                const pId = pObj._id?.toString();
                const bp = pId ? brandMap.get(pId) : null;
                const cp = pId ? creatorMap.get(pId) : null;
                const isBrandRole = (pObj.role || "").toLowerCase() === "brand";

                if (isBrandRole || (bp && !cp)) {
                    const resolvedName = bp?.companyName || pObj.name || "";
                    const resolvedLogo = bp?.logo || "";
                    return {
                        ...pObj,
                        name: resolvedName,
                        companyName: bp?.companyName || resolvedName,
                        profileImage: resolvedLogo,
                        avatar: resolvedLogo,
                        logo: resolvedLogo,
                        image: resolvedLogo
                    };
                }

                const resolvedCreatorName = cp?.name || pObj.name || "";
                const resolvedCreatorImage = cp?.profileImage || "";
                return {
                    ...pObj,
                    name: resolvedCreatorName,
                    profileImage: resolvedCreatorImage,
                    avatar: resolvedCreatorImage,
                    logo: "",
                    image: resolvedCreatorImage
                };
            });
        }
        return convObj;
    });

    return isSingle ? enriched[0] : enriched;
};

// Strict booking verification when an explicit bookingId is supplied.
const verifyBookingAccess = async (userId, bookingId, recipientId, campaignId) => {
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
        throw createApiError(400, "Invalid booking ID");
    }

    if (!mongoose.Types.ObjectId.isValid(recipientId)) {
        throw createApiError(400, "Invalid recipient ID");
    }

    const booking = await Booking.findById(bookingId);
    if (!booking) {
        throw createApiError(404, "Booking not found");
    }

    const brandIdStr = booking.brand.toString();
    const creatorIdStr = booking.creator.toString();
    const userIdStr = userId.toString();
    const recipientIdStr = recipientId.toString();

    if (userIdStr !== brandIdStr && userIdStr !== creatorIdStr) {
        throw createApiError(403, "Access denied. You are not a participant in this booking.");
    }

    const expectedRecipientId = userIdStr === brandIdStr ? creatorIdStr : brandIdStr;
    if (recipientIdStr !== expectedRecipientId) {
        throw createApiError(400, "Recipient does not match the other participant of this booking.");
    }

    if (!ELIGIBLE_BOOKING_STATUSES.includes(booking.status)) {
        throw createApiError(
            403,
            "Messaging requires an accepted or completed booking."
        );
    }

    if (campaignId) {
        if (!booking.campaign) {
            throw createApiError(400, "Booking is not linked to a campaign.");
        }

        if (
            !mongoose.Types.ObjectId.isValid(campaignId) ||
            campaignId.toString() !== booking.campaign.toString()
        ) {
            throw createApiError(400, "Campaign does not match the booking.");
        }
    }

    const workspace = await Workspace.findOne({
        booking: bookingId,
        status: { $ne: INELIGIBLE_WORKSPACE_STATUS }
    }).select("_id");
    if (!workspace) {
        throw createApiError(
            403,
            "Messaging requires a valid workspace for this collaboration."
        );
    }

    return booking;
};

// Pair-level messaging eligibility check:
// Messaging is allowed if and only if at least one accepted booking with an existing workspace
// exists between the authenticated user and recipient.
const verifyMessagingEligibility = async (senderId, recipientId, bookingId = null, campaignId = null) => {
    if (!mongoose.Types.ObjectId.isValid(recipientId)) {
        throw createApiError(400, "Invalid recipient ID");
    }

    const senderIdStr = senderId.toString();
    const recipientIdStr = recipientId.toString();
    if (senderIdStr === recipientIdStr) {
        throw createApiError(400, "You cannot send a message to yourself.");
    }

    // Verify both sender and recipient Auth accounts actually exist.
    const existingUsersCount = await Auth.countDocuments({
        _id: { $in: [senderId, recipientId] }
    });
    if (existingUsersCount < 2) {
        throw createApiError(404, "Recipient account is no longer available.");
    }

    const hasExplicitBooking = Boolean(bookingId);
    const hasExplicitCampaign = Boolean(campaignId);

    if (hasExplicitBooking) {
        const booking = await verifyBookingAccess(senderId, bookingId, recipientId, campaignId);
        return {
            eligibleBooking: booking,
            explicitBookingId: booking._id,
            explicitCampaignId: hasExplicitCampaign ? booking.campaign : null
        };
    }

    const acceptedBookings = await Booking.find({
        status: { $in: ELIGIBLE_BOOKING_STATUSES },
        $or: [
            { brand: senderId, creator: recipientId },
            { brand: recipientId, creator: senderId }
        ]
    })
        .select("_id brand creator campaign status updatedAt")
        .sort({ updatedAt: -1 });

    if (!acceptedBookings || acceptedBookings.length === 0) {
        throw createApiError(
            403,
            "Messaging requires an accepted or completed booking."
        );
    }

    const acceptedIds = acceptedBookings.map((b) => b._id);
    const eligibleWorkspaces = await Workspace.find({
        booking: { $in: acceptedIds },
        status: { $ne: INELIGIBLE_WORKSPACE_STATUS }
    })
        .select("booking")
        .lean();

    if (!eligibleWorkspaces || eligibleWorkspaces.length === 0) {
        throw createApiError(
            403,
            "Messaging is available only after the workspace is created."
        );
    }

    const workspaceBookingSet = new Set(
        eligibleWorkspaces.map((w) => w.booking.toString())
    );
    const eligibleBookings = acceptedBookings.filter((b) =>
        workspaceBookingSet.has(b._id.toString())
    );

    if (eligibleBookings.length === 0) {
        throw createApiError(
            403,
            "Messaging is available only after the workspace is created."
        );
    }

    let matchedBooking = eligibleBookings[0];
    if (hasExplicitCampaign) {
        if (!mongoose.Types.ObjectId.isValid(campaignId)) {
            throw createApiError(400, "Invalid campaignId format");
        }
        const campaignMatch = eligibleBookings.find(
            (b) => b.campaign && b.campaign.toString() === campaignId.toString()
        );
        if (!campaignMatch) {
            throw createApiError(
                403,
                "No eligible accepted booking found for this campaign."
            );
        }
        matchedBooking = campaignMatch;
    }

    return {
        eligibleBooking: matchedBooking,
        explicitBookingId: null,
        explicitCampaignId: hasExplicitCampaign ? matchedBooking.campaign : null
    };
};

// Returns eligible bookings and Set of pairKeys that have at least one accepted booking + workspace.
const getEligiblePairKeysForUser = async (userId) => {
    const acceptedBookings = await Booking.find({
        $or: [{ brand: userId }, { creator: userId }],
        status: { $in: ELIGIBLE_BOOKING_STATUSES }
    })
        .select("_id brand creator campaign updatedAt")
        .lean();

    if (!acceptedBookings || acceptedBookings.length === 0) {
        return { eligibleBookings: [], eligiblePairKeys: new Set() };
    }

    const bookingIds = acceptedBookings.map((b) => b._id);
    const workspaces = await Workspace.find({
        booking: { $in: bookingIds },
        status: { $ne: INELIGIBLE_WORKSPACE_STATUS }
    })
        .select("booking")
        .lean();

    const workspaceBookingSet = new Set(
        workspaces.map((w) => w.booking.toString())
    );

    const eligiblePairKeys = new Set();
    const eligibleBookings = [];
    const candidateParticipantIds = new Set();
    acceptedBookings.forEach((b) => {
        if (workspaceBookingSet.has(b._id.toString())) {
            eligibleBookings.push(b);
            candidateParticipantIds.add(b.brand.toString());
            candidateParticipantIds.add(b.creator.toString());
        }
    });

    // Only treat pairs as eligible for backfill/messaging if BOTH Auth accounts still exist.
    const existingAuths = candidateParticipantIds.size > 0
        ? await Auth.find({
            _id: { $in: Array.from(candidateParticipantIds).map((id) => new mongoose.Types.ObjectId(id)) }
        })
            .select("_id")
            .lean()
        : [];
    const existingAuthSet = new Set(existingAuths.map((a) => a._id.toString()));

    const activeEligibleBookings = [];
    eligibleBookings.forEach((b) => {
        if (existingAuthSet.has(b.brand.toString()) && existingAuthSet.has(b.creator.toString())) {
            activeEligibleBookings.push(b);
            eligiblePairKeys.add(buildPairKey(b.brand, b.creator));
        }
    });

    return { eligibleBookings: activeEligibleBookings, eligiblePairKeys };
};

// Concurrency-safe atomic upsert for a single unified conversation per Brand-Creator pair.
// Uses an atomic conditional update for lastMessage/lastMessageAt so older concurrent
// requests never overwrite newer messages.
const upsertUnifiedConversation = async ({
    brandId,
    creatorId,
    bookingId = null,
    campaignId = null,
    lastMessage = null,
    lastMessageAt = null
}) => {
    const pairKey = buildPairKey(brandId, creatorId);
    const addToSetFields = {};
    const setOnInsertFields = {
        pairKey,
        participants: [brandId, creatorId],
        isArchived: false,
        mergedInto: null
    };

    if (lastMessage === null) {
        setOnInsertFields.lastMessage = "";
    }
    if (lastMessageAt === null) {
        setOnInsertFields.lastMessageAt = new Date();
    }

    if (bookingId) {
        setOnInsertFields.booking = bookingId;
        addToSetFields.bookings = bookingId;
    }

    if (campaignId) {
        setOnInsertFields.campaign = campaignId;
        addToSetFields.campaigns = campaignId;
    }

    const updateDoc = { $setOnInsert: setOnInsertFields };
    if (Object.keys(addToSetFields).length > 0) updateDoc.$addToSet = addToSetFields;

    let conv = await Conversation.findOne({
        $or: [
            { pairKey, isArchived: false },
            { participants: { $all: [brandId, creatorId], $size: 2 }, isArchived: { $ne: true } }
        ]
    }).sort({ pairKey: -1, lastMessageAt: -1, updatedAt: -1 });

    if (conv) {
        const updateExisting = {
            $set: {
                ...(conv.pairKey ? {} : { pairKey }),
                ...(conv.isArchived !== false ? { isArchived: false } : {})
            },
            ...(Object.keys(addToSetFields).length > 0 ? { $addToSet: addToSetFields } : {})
        };
        if (Object.keys(updateExisting.$set).length === 0) {
            delete updateExisting.$set;
        }
        if (Object.keys(updateExisting).length > 0) {
            try {
                conv = await Conversation.findOneAndUpdate(
                    { _id: conv._id },
                    updateExisting,
                    { new: true }
                ) || conv;
            } catch (err) {
                if (err?.code === 11000) {
                    conv = await Conversation.findOne({ pairKey, isArchived: false }) || conv;
                } else {
                    throw err;
                }
            }
        }
    } else {
        try {
            conv = await Conversation.findOneAndUpdate(
                { pairKey, isArchived: false },
                updateDoc,
                { upsert: true, new: true }
            );
        } catch (err) {
            // Handle simultaneous creation race cleanly (E11000 duplicate key on unique pairKey).
            if (err?.code === 11000) {
                conv = await Conversation.findOneAndUpdate(
                    { pairKey, isArchived: false },
                    Object.keys(addToSetFields).length > 0 ? { $addToSet: addToSetFields } : { $set: { isArchived: false } },
                    { new: true }
                );
            } else {
                throw err;
            }
        }
    }

    // Atomic conditional update: only update lastMessage/lastMessageAt if no newer message exists.
    if (conv && lastMessage !== null && lastMessageAt !== null) {
        const updated = await Conversation.findOneAndUpdate(
            {
                _id: conv._id,
                $or: [
                    { lastMessageAt: null },
                    { lastMessageAt: { $lte: lastMessageAt } }
                ]
            },
            {
                $set: {
                    lastMessage,
                    lastMessageAt
                }
            },
            { new: true }
        );
        if (updated) conv = updated;
    }

    return conv;
};

// Resolves a conversation ID (including legacy/merged IDs) ensuring user is a participant.
const resolveAccessibleConversation = async (userId, conversationId) => {
    if (!mongoose.Types.ObjectId.isValid(conversationId)) {
        throw createApiError(400, "Invalid conversation ID");
    }

    let conversation = await Conversation.findOne({
        $or: [
            { _id: conversationId },
            { legacyConversationIds: conversationId }
        ],
        participants: userId
    })
        .populate("participants", "name email role")
        .populate("booking", "brand creator agreedPrice status deliverables startDate deadline")
        .populate("campaign", "title category platform budget");

    if (conversation && conversation.isArchived && conversation.mergedInto) {
        conversation = await Conversation.findOne({
            _id: conversation.mergedInto,
            participants: userId,
            isArchived: { $ne: true }
        })
            .populate("participants", "name email role")
            .populate("booking", "brand creator agreedPrice status deliverables startDate deadline")
            .populate("campaign", "title category platform budget");
    }

    if (!conversation) {
        throw createApiError(404, "Conversation not found or access denied");
    }

    const validParticipantCount = (conversation.participants || []).filter(
        (p) => p && (p._id || typeof p === "string")
    ).length;
    if (validParticipantCount < 2) {
        throw createApiError(404, "Conversation not found or participant account is no longer available");
    }

    return conversation;
};

// Finds all conversation IDs belonging to the exact same 2-participant pair (canonical + legacy/unmigrated)
// so historical messages remain 100% accessible before, during, and after migration.
const getAllPairConversationIds = async (conversation) => {
    const canonicalId = conversation._id;
    const legacyIds = Array.isArray(conversation.legacyConversationIds)
        ? conversation.legacyConversationIds
        : [];
    const pIds = (conversation.participants || [])
        .map((p) => p?._id || p)
        .filter(Boolean);

    if (pIds.length !== 2) {
        return [canonicalId, ...legacyIds];
    }

    const pairConvs = await Conversation.find({
        participants: { $all: pIds, $size: 2 }
    })
        .select("_id")
        .lean();

    const idSet = new Set([
        canonicalId.toString(),
        ...legacyIds.map((id) => id.toString()),
        ...pairConvs.map((c) => c._id.toString())
    ]);

    return Array.from(idSet).map((id) => new mongoose.Types.ObjectId(id));
};

// Common service to send a message
const sendMessageService = async (senderId, payload) => {
    const { recipientId, bookingId, campaignId, message, attachments } = payload;

    const {
        eligibleBooking,
        explicitBookingId,
        explicitCampaignId
    } = await verifyMessagingEligibility(
        senderId,
        recipientId,
        bookingId || null,
        campaignId || null
    );

    const trimmedMessage = typeof message === "string" ? message.trim() : "";
    const safeAttachments = Array.isArray(attachments) ? attachments : [];
    const previewText = trimmedMessage || (safeAttachments.length > 0 ? "Sent an attachment" : "");
    const now = new Date();

    const brandIdStr = eligibleBooking.brand.toString();
    const creatorIdStr = eligibleBooking.creator.toString();

    const conversation = await upsertUnifiedConversation({
        brandId: eligibleBooking.brand,
        creatorId: eligibleBooking.creator,
        bookingId: explicitBookingId || eligibleBooking._id,
        campaignId: explicitCampaignId || eligibleBooking.campaign || null,
        lastMessage: previewText,
        lastMessageAt: now
    });

    if (!conversation) {
        throw createApiError(500, "Unable to resolve conversation.");
    }

    const participantStrs = (conversation.participants || []).map((p) => p.toString());
    if (
        participantStrs.length !== 2 ||
        !participantStrs.includes(brandIdStr) ||
        !participantStrs.includes(creatorIdStr) ||
        !participantStrs.includes(senderId.toString()) ||
        !participantStrs.includes(recipientId.toString())
    ) {
        throw createApiError(
            403,
            "Access denied. Conversation participants do not match the authorized Brand and Creator."
        );
    }

    const newMessage = await Message.create({
        conversation: conversation._id,
        sender: senderId,
        receiver: recipientId,
        message: previewText,
        attachments: safeAttachments,
        booking: explicitBookingId || null,
        campaign: explicitCampaignId || null,
        isRead: false
    });

    const isSenderBrand = senderId.toString() === brandIdStr;
    const verifiedRecipientId = isSenderBrand ? eligibleBooking.creator : eligibleBooking.brand;
    const destination = isSenderBrand
        ? `/creator/messages?conversationId=${conversation._id}`
        : `/brand/messages?conversationId=${conversation._id}`;

    let senderDisplayName = isSenderBrand ? "Brand" : "Creator";
    try {
        const senderUser = await Auth.findById(senderId).select("name");
        if (senderUser?.name && senderUser.name.trim()) {
            senderDisplayName = senderUser.name.trim();
        }
    } catch (lookupError) {
        console.error("Non-fatal sender name lookup error:", lookupError?.message || lookupError);
    }

    await createNotificationSafe({
        recipient: verifiedRecipientId,
        sender: senderId,
        type: "message:received",
        title: `New Message from ${senderDisplayName}`,
        message: previewText.slice(0, 150),
        entityType: "message",
        entityId: conversation._id,
        destination,
        metadata: {
            conversationId: conversation._id,
            messageId: newMessage._id,
            ...(explicitBookingId ? { bookingId: explicitBookingId } : {})
        },
        idempotencyKey: `message:${newMessage._id}`
    });

    return {
        message: newMessage,
        conversationId: conversation._id
    };
};

// Common service to get unified conversations list for user.
// Deduplicates by pairKey BEFORE pagination so totalItems & totalPages reflect unique pairs,
// and avoids unnecessary DB writes on normal GET requests.
const getConversationsService = async (userId, query = {}) => {
    const { page, limit } = query;
    const { page: currentPage, limit: itemsPerPage, skip } = getPagination(page, limit);

    const [{ eligibleBookings, eligiblePairKeys }, existingConvs] = await Promise.all([
        getEligiblePairKeysForUser(userId),
        Conversation.find({
            participants: userId,
            isArchived: { $ne: true }
        })
            .populate("participants", "name email role")
            .sort({ lastMessageAt: -1, updatedAt: -1 })
    ]);

    // Group existing unarchived conversations by pairKey BEFORE pagination.
    const pairGroups = new Map();
    for (const conv of existingConvs || []) {
        const validParticipants = (conv.participants || []).filter((p) => p && (p._id || typeof p === "string"));
        const validPIds = validParticipants.map((p) => (p?._id || p)?.toString()).filter(Boolean);

        // Exclude conversations belonging to genuinely deleted/nonexistent participant accounts
        // before pagination, counts, and unread calculations (preserving DB records intact).
        if (validPIds.length < 2) {
            continue;
        }

        const pk = conv.pairKey || buildPairKey(validPIds[0], validPIds[1]);
        if (!pairGroups.has(pk)) {
            pairGroups.set(pk, { canonical: conv, allConvIds: [conv._id] });
        } else {
            pairGroups.get(pk).allConvIds.push(conv._id);
        }
    }

    // Only create missing conversations if an eligible accepted booking + workspace has no conversation yet.
    const missingPairs = [];
    for (const b of eligibleBookings) {
        const pk = buildPairKey(b.brand, b.creator);
        if (!pairGroups.has(pk)) {
            missingPairs.push({ pk, booking: b });
        }
    }

    if (missingPairs.length > 0) {
        const created = await Promise.all(
            missingPairs.map(({ booking }) =>
                upsertUnifiedConversation({
                    brandId: booking.brand,
                    creatorId: booking.creator,
                    bookingId: booking._id,
                    campaignId: booking.campaign || null
                }).catch(() => null)
            )
        );
        const createdIds = created.filter(Boolean).map((c) => c._id);
        if (createdIds.length > 0) {
            const populatedCreated = await Conversation.find({ _id: { $in: createdIds } })
                .populate("participants", "name email role");
            for (const conv of populatedCreated) {
                const pIds = (conv.participants || []).map((p) => (p?._id || p)?.toString()).filter(Boolean);
                const pk = conv.pairKey || (pIds.length === 2 ? buildPairKey(pIds[0], pIds[1]) : conv._id.toString());
                if (!pairGroups.has(pk)) {
                    pairGroups.set(pk, { canonical: conv, allConvIds: [conv._id] });
                }
            }
        }
    }

    const uniqueEntries = Array.from(pairGroups.entries()).sort(([, a], [, b]) => {
        const dateA = new Date(a.canonical.lastMessageAt || a.canonical.updatedAt || 0).getTime();
        const dateB = new Date(b.canonical.lastMessageAt || b.canonical.updatedAt || 0).getTime();
        return dateB - dateA;
    });

    const totalItems = uniqueEntries.length;
    const pagedEntries = uniqueEntries.slice(skip, skip + itemsPerPage);
    const pagedConvs = pagedEntries.map(([, entry]) => entry.canonical);

    const enrichedConversations = await attachConversationProfiles(pagedConvs);

    // Aggregate unread counts across ALL conversation IDs belonging to each paged pair.
    const convIdToPairMap = new Map();
    const allPagedConvIds = [];
    for (const [pk, entry] of pagedEntries) {
        for (const id of entry.allConvIds) {
            convIdToPairMap.set(id.toString(), pk);
            allPagedConvIds.push(id);
        }
    }

    const pairUnreadMap = new Map();
    if (allPagedConvIds.length > 0) {
        const userObjId = mongoose.Types.ObjectId.isValid(userId)
            ? new mongoose.Types.ObjectId(userId)
            : userId;

        const unreadCounts = await Message.aggregate([
            {
                $match: {
                    conversation: { $in: allPagedConvIds },
                    receiver: userObjId,
                    isRead: false
                }
            },
            {
                $group: {
                    _id: "$conversation",
                    count: { $sum: 1 }
                }
            }
        ]);

        unreadCounts.forEach((item) => {
            if (item._id) {
                const pk = convIdToPairMap.get(item._id.toString());
                if (pk) {
                    pairUnreadMap.set(pk, (pairUnreadMap.get(pk) || 0) + item.count);
                }
            }
        });
    }

    const conversationsWithMeta = enrichedConversations.map((conv, idx) => {
        const entry = pagedEntries[idx];
        const pk = entry?.[0] || "";
        const isUnavailableAccount = Boolean(entry?.[1]?.isUnavailableAccount);
        const canSendMessage = !isUnavailableAccount && pk ? eligiblePairKeys.has(pk) : false;

        return {
            ...conv,
            pairKey: pk || conv.pairKey,
            isUnavailableAccount,
            canSendMessage,
            unreadCount: pk ? (pairUnreadMap.get(pk) || 0) : 0
        };
    });

    return {
        conversations: conversationsWithMeta,
        pagination: getPaginationData(currentPage, itemsPerPage, totalItems)
    };
};

// Common service to get single conversation and COMPLETE historical message thread
const getConversationByIdService = async (userId, conversationId) => {
    const conversation = await resolveAccessibleConversation(userId, conversationId);
    const [enrichedConversation, allPairConvIds, { eligiblePairKeys }] = await Promise.all([
        attachConversationProfiles(conversation),
        getAllPairConversationIds(conversation),
        getEligiblePairKeysForUser(userId)
    ]);

    const pIds = (conversation.participants || []).map((p) => (p?._id || p)?.toString()).filter(Boolean);
    const isUnavailableAccount = pIds.length < 2;
    const pk = conversation.pairKey || (pIds.length === 2 ? buildPairKey(pIds[0], pIds[1]) : "");
    enrichedConversation.pairKey = pk || enrichedConversation.pairKey;
    enrichedConversation.isUnavailableAccount = isUnavailableAccount;
    enrichedConversation.canSendMessage = !isUnavailableAccount && pk ? eligiblePairKeys.has(pk) : false;

    const messages = await Message.find({
        conversation: { $in: allPairConvIds }
    })
        .populate("sender", "name email role")
        .populate("receiver", "name email role")
        .sort({ createdAt: 1, _id: 1 });

    return {
        conversation: enrichedConversation,
        messages
    };
};

// Common service to mark unread messages in conversation (including historical pair IDs) as read
const markConversationReadService = async (userId, conversationId) => {
    const conversation = await resolveAccessibleConversation(userId, conversationId);
    const canonicalId = conversation._id;
    const allPairConvIds = await getAllPairConversationIds(conversation);

    const result = await Message.updateMany(
        {
            conversation: { $in: allPairConvIds },
            receiver: userId,
            isRead: false
        },
        {
            $set: { isRead: true }
        }
    );

    const allIdStrs = allPairConvIds.map((id) => id.toString());

    const unreadMessageNotifications = await Notification.find({
        recipient: userId,
        entityType: "message",
        $or: [
            { entityId: { $in: [...allPairConvIds, ...allIdStrs] } },
            { "metadata.conversationId": { $in: [...allPairConvIds, ...allIdStrs] } }
        ],
        isRead: false
    }).select("_id");

    const markedNotificationIds = unreadMessageNotifications.map((n) => n._id);

    if (markedNotificationIds.length > 0) {
        await Notification.updateMany(
            { _id: { $in: markedNotificationIds } },
            {
                $set: {
                    isRead: true,
                    readAt: new Date()
                }
            }
        );
    }

    return {
        conversationId: canonicalId,
        modifiedCount: result.modifiedCount,
        markedNotificationIds
    };
};

// =========================================================
// CREATOR SERVICES
// =========================================================
const getCreatorConversationsService = (creatorId, query) =>
    getConversationsService(creatorId, query);

const getCreatorConversationByIdService = (creatorId, conversationId) =>
    getConversationByIdService(creatorId, conversationId);

const sendCreatorMessageService = (creatorId, payload) =>
    sendMessageService(creatorId, payload);

const markCreatorConversationReadService = (creatorId, conversationId) =>
    markConversationReadService(creatorId, conversationId);

// =========================================================
// BRAND SERVICES
// =========================================================
const getBrandConversationsService = (brandId, query) =>
    getConversationsService(brandId, query);

const getBrandConversationByIdService = (brandId, conversationId) =>
    getConversationByIdService(brandId, conversationId);

const sendBrandMessageService = (brandId, payload) =>
    sendMessageService(brandId, payload);

const markBrandConversationReadService = (brandId, conversationId) =>
    markConversationReadService(brandId, conversationId);

export {
    buildPairKey,
    verifyBookingAccess,
    verifyMessagingEligibility,
    upsertUnifiedConversation,
    getAllPairConversationIds,
    getConversationsService,
    getConversationByIdService,
    markConversationReadService,
    getCreatorConversationsService,
    getCreatorConversationByIdService,
    sendCreatorMessageService,
    markCreatorConversationReadService,
    getBrandConversationsService,
    getBrandConversationByIdService,
    sendBrandMessageService,
    markBrandConversationReadService
};
