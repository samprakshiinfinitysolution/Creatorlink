import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import InstagramAccount from "../src/modules/creator/instagram/instagram.model.js";
import CreatorProfile from "../src/modules/creator/profile/profile.model.js";
import {
    fetchRecentInstagramMedia,
    persistInstagramConnection,
    refreshInstagramAccountMetrics
} from "../src/modules/creator/instagram/instagram.service.js";
import { encryptToken } from "../src/utils/helpers/encryption.helper.js";

const CREATOR_ID = new mongoose.Types.ObjectId("6accb1f373cecc0ced448518").toString();

let savedEnv;
let savedFetch;
let savedMethods;

const saveAndMock = (obj, method, fn) => {
    savedMethods.push({ obj, method, orig: obj[method] });
    obj[method] = fn;
};

beforeEach(() => {
    savedEnv = { ...process.env };
    savedFetch = global.fetch;
    savedMethods = [];
    process.env.TOKEN_ENCRYPTION_KEY = "a".repeat(64);
    process.env.FRONTEND_URL = "http://localhost:3000";
});

afterEach(() => {
    process.env = savedEnv;
    global.fetch = savedFetch;
    for (const { obj, method, orig, isProp, origDesc } of savedMethods.reverse()) {
        if (isProp) {
            if (origDesc) {
                Object.defineProperty(obj, method, origDesc);
            } else {
                delete obj[method];
            }
        } else {
            obj[method] = orig;
        }
    }
});

describe("Instagram Recent Media & Reels Suite", () => {
    it("1, 2 & 3. fetchRecentInstagramMedia normalizes Reels/videos, stores media without engagement metrics, and caps at 12", async () => {
        const items = [
            {
                id: "reel_1",
                media_type: "VIDEO",
                media_product_type: "REELS",
                caption: "Reel caption",
                media_url: "",
                thumbnail_url: "https://cdn.example.com/reel1.jpg",
                permalink: "https://instagram.com/reel/1",
                timestamp: "2026-12-08T10:00:00Z"
            },
            {
                id: "feed_vid_1",
                media_type: "VIDEO",
                media_product_type: "FEED",
                caption: "Normal feed video",
                media_url: "https://cdn.example.com/vid1.mp4",
                like_count: 20,
                comments_count: 3,
                timestamp: "2026-12-08T09:30:00Z"
            },
            ...Array.from({ length: 14 }, (_, i) => ({
                id: `post_${i}`,
                media_type: i % 2 === 0 ? "IMAGE" : "CAROUSEL_ALBUM",
                media_product_type: "FEED",
                caption: `Post ${i}`,
                media_url: `https://cdn.example.com/p${i}.jpg`,
                permalink: `https://instagram.com/p/${i}`,
                like_count: 10 + i,
                comments_count: 2,
                timestamp: "2026-12-08T09:00:00Z"
            }))
        ];

        global.fetch = async () => ({
            ok: true,
            json: async () => ({ data: items })
        });

        const res = await fetchRecentInstagramMedia("ig_123", "token_abc");
        assert.strictEqual(res.success, true);
        assert.strictEqual(res.recentMedia.length, 12);
        assert.strictEqual(res.recentMedia[0].id, "reel_1");
        assert.strictEqual(res.recentMedia[0].isReel, true);
        assert.strictEqual(res.recentMedia[0].mediaProductType, "REELS");
        assert.strictEqual(res.recentMedia[1].id, "feed_vid_1");
        assert.strictEqual(res.recentMedia[1].mediaType, "VIDEO");
        assert.strictEqual(res.recentMedia[1].isReel, false);
        assert.strictEqual(res.eligiblePosts.length, 12);
        assert.strictEqual(res.eligiblePosts.some((p) => p.id === "reel_1"), false);
    });

    it("4, 6, 7 & 8. persistInstagramConnection saves media, preserves on same-account failure, and clears on account switch failure", async () => {
        let capturedSet = null;
        const preservedDate = new Date("2026-12-01T00:00:00Z");
        const existingAccount = {
            _id: new mongoose.Types.ObjectId(),
            creator: CREATOR_ID,
            instagramUserId: "ig_old",
            username: "old_user",
            recentMedia: [{ mediaId: "saved_1", mediaType: "IMAGE", isReel: false }],
            lastMediaSyncAt: preservedDate,
            syncVersion: 1
        };

        saveAndMock(InstagramAccount, "updateOne", async () => ({ matchedCount: 1 }));
        saveAndMock(InstagramAccount, "findOne", async (filter) => {
            if (filter.instagramUserId) return null;
            return existingAccount;
        });
        let persistedAccountState = { ...existingAccount };
        saveAndMock(InstagramAccount, "findOneAndUpdate", async (filter, update) => {
            capturedSet = update.$set;
            persistedAccountState = { ...persistedAccountState, ...update.$set, syncVersion: 2 };
            return persistedAccountState;
        });
        saveAndMock(CreatorProfile, "findOneAndUpdate", async () => ({}));
        saveAndMock(mongoose, "startSession", async () => null);

        // Case A: Successful OAuth media persistence
        const okRes = await persistInstagramConnection({
            creatorId: CREATOR_ID,
            tokenData: { accessToken: "tok", expiresIn: 3600 },
            profileData: { instagramUserId: "ig_old", username: "old_user", followersCount: 100, mediaCount: 5 },
            mediaData: {
                success: true,
                recentMedia: [{ id: "m1", mediaType: "VIDEO", mediaProductType: "REELS", isReel: true, likeCount: 5, commentsCount: 1 }]
            }
        });
        assert.strictEqual(okRes.success, true);
        assert.strictEqual(capturedSet.recentMedia.length, 1);
        assert.strictEqual(capturedSet.recentMedia[0].mediaId, "m1");
        assert.ok(capturedSet.lastMediaSyncAt instanceof Date);

        // Case B: Independent same-account reconnect with failed media fetch -> preserves existing saved_1 & preservedDate
        persistedAccountState = { ...existingAccount };
        capturedSet = null;
        const sameRes = await persistInstagramConnection({
            creatorId: CREATOR_ID,
            tokenData: { accessToken: "tok", expiresIn: 3600 },
            profileData: { instagramUserId: "ig_old", username: "old_user", followersCount: 100, mediaCount: 5 },
            mediaData: null
        });
        assert.strictEqual(sameRes.success, true);
        assert.strictEqual(capturedSet.recentMedia, undefined);
        assert.strictEqual(capturedSet.lastMediaSyncAt, undefined);
        assert.strictEqual(persistedAccountState.recentMedia.length, 1);
        assert.strictEqual(persistedAccountState.recentMedia[0].mediaId, "saved_1");
        assert.strictEqual(persistedAccountState.lastMediaSyncAt, preservedDate);

        // Case C: Switching to a DIFFERENT account with failed media fetch -> clears recentMedia & lastMediaSyncAt
        capturedSet = null;
        await persistInstagramConnection({
            creatorId: CREATOR_ID,
            tokenData: { accessToken: "tok", expiresIn: 3600 },
            profileData: { instagramUserId: "ig_new", username: "new_user", followersCount: 200, mediaCount: 10 },
            mediaData: null
        });
        assert.deepStrictEqual(capturedSet.recentMedia, []);
        assert.strictEqual(capturedSet.lastMediaSyncAt, null);
    });

    it("5 & 9. refreshInstagramAccountMetrics persists recentMedia & returns recentMedia + lastMediaSyncAt", async () => {
        const accDoc = {
            _id: new mongoose.Types.ObjectId(),
            creator: CREATOR_ID,
            instagramUserId: "ig_123",
            username: "creator",
            status: "CONNECTED",
            encryptedAccessToken: encryptToken("valid_tok"),
            tokenExpiresAt: new Date(Date.now() + 3600 * 1000),
            syncVersion: 1
        };

        saveAndMock(InstagramAccount, "updateOne", async () => ({ matchedCount: 1 }));
        saveAndMock(InstagramAccount, "findOne", async () => accDoc);
        saveAndMock(InstagramAccount, "findOneAndUpdate", async (filter, update) => ({
            ...accDoc,
            ...update.$set,
            syncVersion: 2
        }));
        saveAndMock(CreatorProfile, "findOneAndUpdate", async () => ({}));
        saveAndMock(mongoose, "startSession", async () => null);

        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("/media")) {
                return {
                    ok: true,
                    json: async () => ({
                        data: [
                            {
                                id: "vid_99",
                                media_type: "VIDEO",
                                media_product_type: "REELS",
                                caption: "Synced Reel",
                                like_count: 50,
                                comments_count: 5,
                                timestamp: "2026-12-08T10:00:00Z"
                            }
                        ]
                    })
                };
            }
            return {
                ok: true,
                json: async () => ({
                    id: "ig_123",
                    username: "creator",
                    followers_count: 1000,
                    media_count: 20
                })
            };
        };

        const res = await refreshInstagramAccountMetrics(CREATOR_ID);
        assert.strictEqual(res.success, true);
        assert.strictEqual(res.account.recentMedia.length, 1);
        assert.strictEqual(res.account.recentMedia[0].mediaId, "vid_99");
        assert.strictEqual(res.account.recentMedia[0].isReel, true);
        assert.ok(res.account.lastMediaSyncAt instanceof Date);
    });

    it("10. Transaction path executes commitTransaction and persists recentMedia + lastMediaSyncAt", async () => {
        let txCommitted = false;
        let txEnded = false;
        let capturedUpdate = null;

        const origDesc = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");
        Object.defineProperty(mongoose.connection, "readyState", { value: 1, configurable: true });
        savedMethods.push({
            obj: mongoose.connection,
            method: "readyState",
            origDesc,
            isProp: true
        });

        saveAndMock(mongoose, "startSession", async () => ({
            startTransaction: () => {},
            commitTransaction: async () => { txCommitted = true; },
            abortTransaction: async () => {},
            endSession: async () => { txEnded = true; }
        }));

        const accDoc = {
            _id: new mongoose.Types.ObjectId(),
            creator: CREATOR_ID,
            instagramUserId: "ig_tx",
            username: "tx_user",
            status: "CONNECTED",
            encryptedAccessToken: encryptToken("valid_tok"),
            tokenExpiresAt: new Date(Date.now() + 3600 * 1000),
            syncVersion: 1
        };

        saveAndMock(InstagramAccount, "updateOne", async () => ({ matchedCount: 1 }));
        saveAndMock(InstagramAccount, "findOne", async () => accDoc);
        saveAndMock(InstagramAccount, "findOneAndUpdate", async (filter, update) => {
            capturedUpdate = update.$set;
            return { ...accDoc, ...update.$set, syncVersion: 2 };
        });
        saveAndMock(CreatorProfile, "findOneAndUpdate", async () => ({}));

        global.fetch = async (url) => {
            if (String(url).includes("/media")) {
                return {
                    ok: true,
                    json: async () => ({
                        data: [{ id: "tx_m1", media_type: "VIDEO", media_product_type: "REELS", like_count: 10, comments_count: 1 }]
                    })
                };
            }
            return { ok: true, json: async () => ({ id: "ig_tx", username: "tx_user", followers_count: 500, media_count: 10 }) };
        };

        const res = await refreshInstagramAccountMetrics(CREATOR_ID);
        assert.strictEqual(txCommitted, true);
        assert.strictEqual(txEnded, true);
        assert.strictEqual(capturedUpdate.recentMedia.length, 1);
        assert.ok(capturedUpdate.lastMediaSyncAt instanceof Date);
        assert.strictEqual(res.account.recentMedia[0].mediaId, "tx_m1");
    });

    it("11. Pagination boundaries cap at MAX_PAGES=2, MAX_INSPECTED_MEDIA=50, and 12 recentMedia items", async () => {
        let fetchCount = 0;
        global.fetch = async () => {
            fetchCount += 1;
            return {
                ok: true,
                json: async () => ({
                    data: Array.from({ length: 25 }, (_, i) => ({
                        id: `p_${fetchCount}_${i}`,
                        media_type: "IMAGE",
                        timestamp: "2026-12-08T10:00:00Z"
                    })),
                    paging: { cursors: { after: `cursor_${fetchCount}` } }
                })
            };
        };

        const res = await fetchRecentInstagramMedia("ig_123", "tok_123");
        assert.strictEqual(fetchCount, 2);
        assert.strictEqual(res.pagesFetched, 2);
        assert.strictEqual(res.inspectedCount, 50);
        assert.strictEqual(res.recentMedia.length, 12);
    });

    it("12. OAuth persistInstagramConnection transaction path passes session to DB ops and persists media", async () => {
        let txCommitted = false;
        let igSessionMatched = false;
        let profileSessionMatched = false;
        let capturedSet = null;

        const origDesc = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");
        Object.defineProperty(mongoose.connection, "readyState", { value: 1, configurable: true });
        savedMethods.push({ obj: mongoose.connection, method: "readyState", origDesc, isProp: true });

        const mockSession = {
            startTransaction: () => {},
            commitTransaction: async () => { txCommitted = true; },
            abortTransaction: async () => {},
            endSession: async () => {}
        };
        saveAndMock(mongoose, "startSession", async () => mockSession);
        saveAndMock(InstagramAccount, "updateOne", async () => ({ matchedCount: 1 }));
        saveAndMock(InstagramAccount, "findOne", async () => null);
        saveAndMock(InstagramAccount, "findOneAndUpdate", async (filter, update, opts) => {
            igSessionMatched = opts?.session === mockSession;
            capturedSet = update.$set;
            return { _id: new mongoose.Types.ObjectId(), ...update.$set, syncVersion: 1 };
        });
        saveAndMock(CreatorProfile, "findOneAndUpdate", async (filter, update, opts) => {
            profileSessionMatched = opts?.session === mockSession;
            return {};
        });

        const res = await persistInstagramConnection({
            creatorId: CREATOR_ID,
            tokenData: { accessToken: "tok", expiresIn: 3600 },
            profileData: { instagramUserId: "ig_tx_oauth", username: "tx_oauth", followersCount: 100, mediaCount: 5 },
            mediaData: {
                success: true,
                recentMedia: [{ id: "oauth_m1", mediaType: "VIDEO", mediaProductType: "REELS", isReel: true }]
            }
        });

        assert.strictEqual(res.success, true);
        assert.strictEqual(txCommitted, true);
        assert.strictEqual(igSessionMatched, true);
        assert.strictEqual(profileSessionMatched, true);
        assert.strictEqual(capturedSet.recentMedia[0].mediaId, "oauth_m1");
        assert.ok(capturedSet.lastMediaSyncAt instanceof Date);
    });
});
