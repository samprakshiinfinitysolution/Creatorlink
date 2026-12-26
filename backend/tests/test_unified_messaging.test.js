import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import Conversation from "../src/modules/messages/conversation.model.js";
import Message from "../src/modules/messages/message.model.js";
import Booking from "../src/modules/booking/booking.model.js";
import Auth from "../src/modules/auth/auth.model.js";
import Workspace from "../src/modules/workspace/workspace.model.js";
import BrandProfile from "../src/modules/brand/profile/profile.model.js";
import CreatorProfile from "../src/modules/creator/profile/profile.model.js";
import Notification from "../src/modules/notifications/notification.model.js";
import {
    buildPairKey,
    verifyMessagingEligibility,
    upsertUnifiedConversation,
    getConversationsService,
    getConversationByIdService,
    markConversationReadService
} from "../src/modules/messages/messages.service.js";
import {
    checkTransactionSupport,
    migratePairWithSession
} from "../src/scripts/migrateUnifiedConversations.js";

const makeId = () => new mongoose.Types.ObjectId();

const mockQueryResult = (result) => ({
    select() { return this; },
    sort() { return this; },
    populate() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean: async () => result,
    then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)
});

test("1. Conversation schema has valid MongoDB partial unique index on pairKey (no sparse, no $ne)", () => {
    const indexes = Conversation.schema.indexes();
    const pairKeyIdx = indexes.find(([fields]) => fields.pairKey === 1);
    assert.ok(pairKeyIdx, "pairKey index must exist");
    const [, options] = pairKeyIdx;
    assert.equal(options.unique, true);
    assert.equal(options.sparse, undefined, "must not combine sparse with partialFilterExpression");
    assert.deepEqual(options.partialFilterExpression, {
        isArchived: false,
        pairKey: { $type: "string" }
    });
});

test("2. buildPairKey is deterministic regardless of participant order", () => {
    const idA = makeId();
    const idB = makeId();
    assert.equal(buildPairKey(idA, idB), buildPairKey(idB, idA));
    assert.equal(buildPairKey(idA.toString(), idB.toString()), buildPairKey(idB, idA));
});

test("3. self-messaging is rejected with 400", async () => {
    const id = makeId();
    await assert.rejects(
        () => verifyMessagingEligibility(id, id),
        (err) => err.statusCode === 400
    );
});

test("4. no accepted booking blocks direct messaging with 403", async () => {
    const brandId = makeId();
    const creatorId = makeId();
    const origAuthCount = Auth.countDocuments;
    const origFind = Booking.find;
    Auth.countDocuments = async () => 2;
    Booking.find = () => mockQueryResult([]);
    try {
        await assert.rejects(
            () => verifyMessagingEligibility(brandId, creatorId),
            (err) => err.statusCode === 403
        );
    } finally {
        Auth.countDocuments = origAuthCount;
        Booking.find = origFind;
    }
});

test("5. pending booking blocks messaging with 403", async () => {
    const brandId = makeId();
    const creatorId = makeId();
    const bookingId = makeId();
    const origAuthCount = Auth.countDocuments;
    const origFindById = Booking.findById;
    Auth.countDocuments = async () => 2;
    Booking.findById = async () => ({
        _id: bookingId,
        brand: brandId,
        creator: creatorId,
        status: "pending"
    });
    try {
        await assert.rejects(
            () => verifyMessagingEligibility(brandId, creatorId, bookingId),
            (err) => err.statusCode === 403
        );
    } finally {
        Auth.countDocuments = origAuthCount;
        Booking.findById = origFindById;
    }
});

test("6. accepted booking without workspace blocks messaging with 403", async () => {
    const brandId = makeId();
    const creatorId = makeId();
    const bookingId = makeId();
    const origAuthCount = Auth.countDocuments;
    const origFind = Booking.find;
    const origWsFind = Workspace.find;
    Auth.countDocuments = async () => 2;
    Booking.find = () => mockQueryResult([{ _id: bookingId, brand: brandId, creator: creatorId, status: "accepted" }]);
    Workspace.find = () => mockQueryResult([]);
    try {
        await assert.rejects(
            () => verifyMessagingEligibility(brandId, creatorId),
            (err) => err.statusCode === 403
        );
    } finally {
        Auth.countDocuments = origAuthCount;
        Booking.find = origFind;
        Workspace.find = origWsFind;
    }
});

test("7. accepted and completed bookings with valid workspace allow direct messaging", async () => {
    const brandId = makeId();
    const creatorId = makeId();
    const bookingId = makeId();
    const campaignId = makeId();
    const origAuthCount = Auth.countDocuments;
    const origFind = Booking.find;
    const origWsFind = Workspace.find;
    Auth.countDocuments = async () => 2;
    Workspace.find = () => mockQueryResult([{ booking: bookingId }]);
    try {
        for (const status of ["accepted", "completed"]) {
            Booking.find = () => mockQueryResult([{ _id: bookingId, brand: brandId, creator: creatorId, campaign: campaignId, status }]);
            const res = await verifyMessagingEligibility(brandId, creatorId);
            assert.equal(res.eligibleBooking._id.toString(), bookingId.toString());
            assert.equal(res.explicitBookingId, null);
            assert.equal(res.explicitCampaignId, null);
        }
    } finally {
        Auth.countDocuments = origAuthCount;
        Booking.find = origFind;
        Workspace.find = origWsFind;
    }
});

test("8. explicit bookingId with unauthorized user, mismatched campaign, or deleted recipient is rejected", async () => {
    const brandId = makeId();
    const creatorId = makeId();
    const outsiderId = makeId();
    const bookingId = makeId();
    const campaignA = makeId();
    const campaignB = makeId();
    const origAuthCount = Auth.countDocuments;
    const origFindById = Booking.findById;
    Auth.countDocuments = async () => 2;
    Booking.findById = async () => ({
        _id: bookingId,
        brand: brandId,
        creator: creatorId,
        campaign: campaignA,
        status: "accepted"
    });
    try {
        await assert.rejects(
            () => verifyMessagingEligibility(outsiderId, creatorId, bookingId),
            (err) => err.statusCode === 403
        );
        await assert.rejects(
            () => verifyMessagingEligibility(brandId, creatorId, bookingId, campaignB),
            (err) => err.statusCode === 400
        );
        Auth.countDocuments = async () => 1;
        await assert.rejects(
            () => verifyMessagingEligibility(brandId, creatorId),
            (err) => err.statusCode === 404
        );
    } finally {
        Auth.countDocuments = origAuthCount;
        Booking.findById = origFindById;
    }
});

test("9. upsertUnifiedConversation recovers from E11000 race and guards lastMessageAt against older writes", async () => {
    const brandId = makeId();
    const creatorId = makeId();
    const convId = makeId();
    const newerTime = new Date("2026-12-26T12:00:00Z");
    const olderTime = new Date("2026-12-26T11:59:00Z");

    const queries = [];
    const origFindOne = Conversation.findOne;
    const origFindOneAndUpdate = Conversation.findOneAndUpdate;
    Conversation.findOne = () => mockQueryResult(null);
    let callNum = 0;
    Conversation.findOneAndUpdate = async (filter, update) => {
        callNum += 1;
        queries.push({ filter, update });
        if (callNum === 1) {
            const err = new Error("Duplicate key");
            err.code = 11000;
            throw err;
        }
        if (callNum === 2) {
            return { _id: convId, participants: [brandId, creatorId], lastMessage: "Newer", lastMessageAt: newerTime };
        }
        // 3rd call is conditional lastMessageAt guard
        assert.ok(filter.$or.some((cond) => cond.lastMessageAt?.$lte?.getTime() === olderTime.getTime()));
        return null; // Simulates MongoDB not matching because existing lastMessageAt is newer
    };

    try {
        const result = await upsertUnifiedConversation({
            brandId,
            creatorId,
            lastMessage: "Older",
            lastMessageAt: olderTime
        });
        assert.equal(result._id.toString(), convId.toString());
        assert.equal(result.lastMessage, "Newer");
        assert.equal(callNum, 3);
    } finally {
        Conversation.findOne = origFindOne;
        Conversation.findOneAndUpdate = origFindOneAndUpdate;
    }
});

test("10. getConversationsService deduplicates pairs BEFORE pagination and performs zero DB writes when conversations exist", async () => {
    const brandId = makeId();
    const creatorA = makeId();
    const creatorB = makeId();
    const convA1 = { _id: makeId(), pairKey: buildPairKey(brandId, creatorA), participants: [{ _id: brandId }, { _id: creatorA }], lastMessageAt: new Date("2026-12-26T12:00:00Z") };
    const convA2 = { _id: makeId(), pairKey: buildPairKey(brandId, creatorA), participants: [{ _id: brandId }, { _id: creatorA }], lastMessageAt: new Date("2026-12-26T11:00:00Z") };
    const convB = { _id: makeId(), pairKey: buildPairKey(brandId, creatorB), participants: [{ _id: brandId }, { _id: creatorB }], lastMessageAt: new Date("2026-12-26T10:00:00Z") };

    const origBookingFind = Booking.find;
    const origConvFind = Conversation.find;
    const origConvBulkWrite = Conversation.bulkWrite;
    const origBrandProfileFind = BrandProfile.find;
    const origCreatorProfileFind = CreatorProfile.find;
    const origMsgAgg = Message.aggregate;

    let bulkWriteCalled = false;
    Booking.find = () => mockQueryResult([]);
    Conversation.find = () => mockQueryResult([convA1, convA2, convB]);
    Conversation.bulkWrite = async () => { bulkWriteCalled = true; };
    BrandProfile.find = () => mockQueryResult([]);
    CreatorProfile.find = () => mockQueryResult([]);
    Message.aggregate = async () => [
        { _id: convA1._id, count: 2 },
        { _id: convA2._id, count: 3 },
        { _id: convB._id, count: 1 }
    ];

    try {
        const res = await getConversationsService(brandId, { page: 1, limit: 1 });
        assert.equal(bulkWriteCalled, false, "normal GET must not trigger bulkWrite");
        assert.equal(res.pagination.totalItems, 2, "totalItems must count unique pairs, not 3 raw docs");
        assert.equal(res.conversations.length, 1);
        assert.equal(res.conversations[0].unreadCount, 5, "unreadCount must aggregate across all duplicate docs of the pair");
    } finally {
        Booking.find = origBookingFind;
        Conversation.find = origConvFind;
        Conversation.bulkWrite = origConvBulkWrite;
        BrandProfile.find = origBrandProfileFind;
        CreatorProfile.find = origCreatorProfileFind;
        Message.aggregate = origMsgAgg;
    }
});

test("11. getConversationByIdService & markConversationReadService include all historical pair conversation IDs", async () => {
    const brandId = makeId();
    const creatorId = makeId();
    const canonicalId = makeId();
    const legacyId = makeId();

    const canonicalConv = {
        _id: canonicalId,
        participants: [brandId, creatorId],
        legacyConversationIds: [legacyId],
        isArchived: false
    };

    const origConvFindOne = Conversation.findOne;
    const origConvFind = Conversation.find;
    const origMsgFind = Message.find;
    const origMsgUpdateMany = Message.updateMany;
    const origNotifFind = Notification.find;
    const origBookingFind = Booking.find;
    const origBrandProfileFind = BrandProfile.find;
    const origCreatorProfileFind = CreatorProfile.find;

    let queriedMsgConvIds = null;
    let updatedMsgConvIds = null;

    Conversation.findOne = () => mockQueryResult(canonicalConv);
    Conversation.find = () => mockQueryResult([{ _id: canonicalId }, { _id: legacyId }]);
    Booking.find = () => mockQueryResult([]);
    BrandProfile.find = () => mockQueryResult([]);
    CreatorProfile.find = () => mockQueryResult([]);
    Message.find = (q) => {
        queriedMsgConvIds = q.conversation.$in.map((id) => id.toString());
        return mockQueryResult([]);
    };
    Message.updateMany = async (q) => {
        updatedMsgConvIds = q.conversation.$in.map((id) => id.toString());
        return { modifiedCount: 2 };
    };
    Notification.find = () => mockQueryResult([]);

    try {
        await getConversationByIdService(brandId, legacyId.toString());
        assert.ok(queriedMsgConvIds.includes(canonicalId.toString()));
        assert.ok(queriedMsgConvIds.includes(legacyId.toString()));

        const readRes = await markConversationReadService(brandId, legacyId.toString());
        assert.ok(updatedMsgConvIds.includes(canonicalId.toString()));
        assert.ok(updatedMsgConvIds.includes(legacyId.toString()));
        assert.equal(readRes.modifiedCount, 2);
    } finally {
        Conversation.findOne = origConvFindOne;
        Conversation.find = origConvFind;
        Message.find = origMsgFind;
        Message.updateMany = origMsgUpdateMany;
        Notification.find = origNotifFind;
        Booking.find = origBookingFind;
        BrandProfile.find = origBrandProfileFind;
        CreatorProfile.find = origCreatorProfileFind;
    }
});

test("12. migration script aborts when transaction support is unavailable and verifies message count before archiving", async () => {
    const standaloneSupported = await checkTransactionSupport({ db: null });
    assert.equal(standaloneSupported, false);

    const origCount = Message.countDocuments;
    let countCall = 0;
    Message.countDocuments = async () => {
        countCall += 1;
        return countCall === 1 ? 5 : 3; // Simulate missing messages after reassign
    };
    Message.updateMany = async () => ({ modifiedCount: 0 });

    const conv1 = { _id: makeId(), participants: [makeId(), makeId()] };
    const conv2 = { _id: makeId(), participants: conv1.participants };

    try {
        await assert.rejects(
            () => migratePairWithSession({
                pairKey: buildPairKey(conv1.participants[0], conv1.participants[1]),
                convs: [conv1, conv2],
                session: {}
            }),
            /Message count verification failed/
        );
    } finally {
        Message.countDocuments = origCount;
    }
});
