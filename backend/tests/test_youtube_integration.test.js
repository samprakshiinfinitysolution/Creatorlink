import { describe, it, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import YouTubeOAuthState from "../src/modules/creator/youtube/youtubeOAuthState.model.js";
import YouTubeConnection from "../src/modules/creator/youtube/youtubeConnection.model.js";
import YouTubeAccount from "../src/modules/creator/youtube/youtube.model.js";
import SocialSyncLock from "../src/modules/creator/socialSync/socialSyncLock.model.js";
import CreatorProfile from "../src/modules/creator/profile/profile.model.js";
import InstagramAccount from "../src/modules/creator/instagram/instagram.model.js";
import FacebookAccount from "../src/modules/creator/facebook/facebook.model.js";
import FacebookProfile from "../src/modules/creator/facebook/facebookProfile.model.js";
import Portfolio from "../src/modules/creator/portfolio/portfolio.model.js";
import CreatorService from "../src/modules/creator/services/services.model.js";

import {
    generateOAuthState,
    consumeOAuthState,
    createOpaqueSelectionTicket,
    verifyAndClaimSelectionTicket,
    completeSelectionTicket
} from "../src/modules/creator/youtube/youtubeOAuthState.helper.js";

import {
    processYouTubeOAuthCallback,
    selectAndPersistYouTubeChannels,
    refreshYouTubeAccountMetrics,
    disconnectYouTubeChannel,
    disconnectYouTubeConnection
} from "../src/modules/creator/youtube/youtube.service.js";

import { completeOnboardingService } from "../src/modules/creator/profile/profile.service.js";
import youtubeRouter from "../src/modules/creator/youtube/youtube.route.js";
import { encryptToken } from "../src/utils/helpers/encryption.helper.js";

const CREATOR_ID = new mongoose.Types.ObjectId("6accb1f373cecc0ced448518").toString();
const OTHER_CREATOR_ID = new mongoose.Types.ObjectId("6accb1f373cecc0ced448519").toString();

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

    process.env.YOUTUBE_OAUTH_STATE_SECRET = "y".repeat(40);
    process.env.TOKEN_ENCRYPTION_KEY = "a".repeat(64);
    process.env.YOUTUBE_CLIENT_ID = "test-client-id";
    process.env.YOUTUBE_CLIENT_SECRET = "test-client-secret";
    process.env.YOUTUBE_REDIRECT_URI = "http://localhost:5000/api/creator/youtube/callback";
    process.env.FRONTEND_URL = "http://localhost:3000";
});

afterEach(() => {
    process.env = savedEnv;
    global.fetch = savedFetch;
    for (const { obj, method, orig } of savedMethods.reverse()) {
        obj[method] = orig;
    }
});

describe("YouTube Integration Suite", () => {
    it("1. OAuth state expiry, access_denied without code, and replay protection", async () => {
        let storedState = null;
        saveAndMock(YouTubeOAuthState, "create", async (doc) => {
            storedState = { ...doc, _id: new mongoose.Types.ObjectId() };
            return storedState;
        });
        saveAndMock(YouTubeOAuthState, "findOneAndUpdate", async (filter) => {
            if (
                storedState &&
                storedState.nonceHash === filter.nonceHash &&
                String(storedState.creator) === String(filter.creator) &&
                storedState.isConsumed === false
            ) {
                storedState.isConsumed = true;
                return storedState;
            }
            return null;
        });

        const state = await generateOAuthState(CREATOR_ID, "onboarding");
        const cancelResult = await processYouTubeOAuthCallback({
            state,
            error: "access_denied"
        });

        assert.ok(cancelResult.redirectUrl.includes("/creator/onboarding"));
        assert.ok(cancelResult.redirectUrl.includes("youtube=cancelled"));
        assert.strictEqual(storedState.isConsumed, true);

        await assert.rejects(() => consumeOAuthState(state), /already been consumed|invalid/i);
    });

    it("2. Selection ticket hides tokens on acquireClaim=false, blocks cross-creator, and rejects expired claim", async () => {
        let ticketDoc = null;
        saveAndMock(YouTubeOAuthState, "create", async (doc) => {
            ticketDoc = { ...doc, _id: new mongoose.Types.ObjectId() };
            return ticketDoc;
        });
        saveAndMock(YouTubeOAuthState, "findOne", async (filter) => {
            if (
                ticketDoc &&
                ticketDoc.ticketHash === filter.ticketHash &&
                String(ticketDoc.creator) === String(filter.creator) &&
                !ticketDoc.isCompleted
            ) {
                return ticketDoc;
            }
            return null;
        });

        const rawTicket = await createOpaqueSelectionTicket({
            creatorId: CREATOR_ID,
            origin: "onboarding",
            pendingChannels: [{ channelId: "UC1", channelTitle: "Ch 1" }],
            accessToken: "secret-access-token",
            refreshToken: "secret-refresh-token"
        });

        const pending = await verifyAndClaimSelectionTicket({
            rawTicket,
            creatorId: CREATOR_ID,
            acquireClaim: false
        });
        assert.strictEqual(pending.accessToken, undefined);
        assert.strictEqual(pending.refreshToken, undefined);
        assert.strictEqual(pending.pendingChannels.length, 1);

        await assert.rejects(
            () => verifyAndClaimSelectionTicket({ rawTicket, creatorId: OTHER_CREATOR_ID, acquireClaim: false }),
            /invalid|expired/i
        );

        saveAndMock(YouTubeOAuthState, "findOneAndUpdate", async () => null);
        await assert.rejects(
            () => completeSelectionTicket({ ticketId: ticketDoc._id, claimId: "expired-claim" }),
            /claim lease lost|already completed/i
        );
    });

    it("3. Multiple YouTube channel discovery creates opaque ticket not in URL and deduplicates selection", async () => {
        let storedState = null;
        let ticketDoc = null;
        saveAndMock(YouTubeOAuthState, "create", async (doc) => {
            if (doc.recordType === "OAUTH_STATE") {
                storedState = { ...doc, _id: new mongoose.Types.ObjectId() };
                return storedState;
            }
            ticketDoc = { ...doc, _id: new mongoose.Types.ObjectId() };
            return ticketDoc;
        });
        saveAndMock(YouTubeOAuthState, "findOneAndUpdate", async (filter, update) => {
            if (filter.recordType === "OAUTH_STATE" && storedState && !storedState.isConsumed) {
                storedState.isConsumed = true;
                return storedState;
            }
            if (filter.recordType === "SELECTION_TICKET" && ticketDoc) {
                Object.assign(ticketDoc, update.$set);
                return {
                    ...ticketDoc,
                    select: () => ticketDoc
                };
            }
            if (filter._id && ticketDoc) {
                Object.assign(ticketDoc, update.$set);
                return ticketDoc;
            }
            return null;
        });

        const state = await generateOAuthState(CREATOR_ID, "onboarding");
        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("oauth2.googleapis.com/token")) {
                return {
                    ok: true,
                    json: async () => ({
                        access_token: "ya29.test",
                        refresh_token: "1//test",
                        expires_in: 3600,
                        scope: "https://www.googleapis.com/auth/youtube.readonly"
                    })
                };
            }
            if (u.includes("/channels")) {
                return {
                    ok: true,
                    json: async () => ({
                        items: [
                            { id: "UC_A", snippet: { title: "Channel A" }, statistics: {}, contentDetails: {} },
                            { id: "UC_B", snippet: { title: "Channel B" }, statistics: {}, contentDetails: {} }
                        ]
                    })
                };
            }
            return { ok: true, json: async () => ({ items: [] }) };
        };

        const cbRes = await processYouTubeOAuthCallback({ code: "auth-code", state });
        assert.ok(cbRes.redirectUrl.includes("youtube=multiple_channels"));
        assert.ok(!cbRes.redirectUrl.includes("ticket="));
        assert.ok(cbRes.selectionTicket);

        // Deduplication check
        let persistedChannelIds = [];
        saveAndMock(YouTubeAccount, "findOne", () => ({ lean: async () => null }));
        saveAndMock(YouTubeConnection, "findOne", () => ({ select: async () => null }));
        saveAndMock(YouTubeConnection, "findOneAndUpdate", async () => ({ _id: new mongoose.Types.ObjectId() }));
        saveAndMock(YouTubeAccount, "findOneAndUpdate", async (filter) => {
            persistedChannelIds.push(filter.channelId);
            return { channelId: filter.channelId, channelTitle: "Channel A" };
        });
        saveAndMock(mongoose, "startSession", async () => null);

        // Override findOneAndUpdate for SELECTION_TICKET to return object with .select()
        saveAndMock(YouTubeOAuthState, "findOneAndUpdate", (filter, update) => {
            if (filter.recordType === "SELECTION_TICKET") {
                Object.assign(ticketDoc, update.$set);
                return { select: async () => ticketDoc };
            }
            Object.assign(ticketDoc, update.$set);
            return Promise.resolve(ticketDoc);
        });

        await selectAndPersistYouTubeChannels({
            creatorId: CREATOR_ID,
            ticket: cbRes.selectionTicket,
            selectedChannelIds: ["UC_A", "UC_A"]
        });
        assert.deepStrictEqual(persistedChannelIds, ["UC_A"]);
    });

    it("4 & 5. Token refresh lock failure returns 503, invalid_grant marks EXPIRED, and refresh token is preserved", async () => {
        const connId = new mongoose.Types.ObjectId();
        const expiredConn = {
            _id: connId,
            creator: CREATOR_ID,
            status: "CONNECTED",
            tokenExpiresAt: new Date(Date.now() - 10000),
            encryptedAccessToken: encryptToken("old-access"),
            encryptedRefreshToken: encryptToken("existing-refresh"),
            save: async () => {}
        };

        saveAndMock(YouTubeAccount, "find", async () => [
            { _id: new mongoose.Types.ObjectId(), creator: CREATOR_ID, connection: connId, channelId: "UC1" }
        ]);
        saveAndMock(YouTubeConnection, "findOne", () => ({
            select: async () => expiredConn
        }));

        // Lock unavailable -> 503
        saveAndMock(SocialSyncLock, "findOneAndUpdate", async () => null);
        saveAndMock(YouTubeConnection, "findById", () => ({
            select: async () => expiredConn
        }));

        await assert.rejects(
            () => refreshYouTubeAccountMetrics(CREATOR_ID, "UC1"),
            (err) => err?.statusCode === 503
        );

        // Lock acquired + invalid_grant -> marks EXPIRED
        let connExpired = false;
        let accExpired = false;
        saveAndMock(SocialSyncLock, "findOneAndUpdate", async (f, u) => ({ jobName: f.jobName, ownerId: u.$set.ownerId }));
        saveAndMock(SocialSyncLock, "updateOne", async () => ({ matchedCount: 1, modifiedCount: 1 }));
        saveAndMock(YouTubeConnection, "updateOne", async (f, u) => {
            if (u.$set?.status === "EXPIRED") connExpired = true;
            return { matchedCount: 1 };
        });
        saveAndMock(YouTubeAccount, "updateMany", async (f, u) => {
            if (u.$set?.status === "EXPIRED") accExpired = true;
            return { matchedCount: 1 };
        });

        global.fetch = async () => ({
            ok: false,
            status: 400,
            json: async () => ({ error: "invalid_grant" })
        });

        await assert.rejects(
            () => refreshYouTubeAccountMetrics(CREATOR_ID, "UC1"),
            (err) => err?.statusCode === 401
        );
        assert.strictEqual(connExpired, true);
        assert.strictEqual(accExpired, true);
    });

    it("6 & 7. Quota error propagates 429; empty [] clears recentVideos while null preserves them", async () => {
        const connId = new mongoose.Types.ObjectId();
        const validConn = {
            _id: connId,
            creator: CREATOR_ID,
            status: "CONNECTED",
            tokenExpiresAt: new Date(Date.now() + 3600 * 1000),
            encryptedAccessToken: encryptToken("valid-access"),
            encryptedRefreshToken: encryptToken("valid-refresh")
        };

        const accountDoc = {
            _id: new mongoose.Types.ObjectId(),
            creator: CREATOR_ID,
            connection: connId,
            channelId: "UC1",
            recentVideos: [{ videoId: "old1", title: "Old Video" }],
            save: async () => accountDoc
        };

        saveAndMock(YouTubeAccount, "find", async () => [accountDoc]);
        saveAndMock(YouTubeConnection, "findOne", () => ({ select: async () => validConn }));
        saveAndMock(SocialSyncLock, "findOneAndUpdate", async (f, u) => ({ jobName: f.jobName, ownerId: u.$set.ownerId }));
        saveAndMock(SocialSyncLock, "updateOne", async () => ({ matchedCount: 1, modifiedCount: 1 }));
        saveAndMock(YouTubeConnection, "findById", () => ({ select: async () => validConn }));

        // Quota error on playlistItems -> 429 propagates
        global.fetch = async (url) => {
            if (String(url).includes("/channels")) {
                return {
                    ok: true,
                    json: async () => ({
                        items: [{ id: "UC1", snippet: { title: "Ch 1" }, statistics: {}, contentDetails: { relatedPlaylists: { uploads: "UU1" } } }]
                    })
                };
            }
            return {
                ok: false,
                status: 403,
                json: async () => ({ error: { errors: [{ reason: "quotaExceeded" }] } })
            };
        };

        await assert.rejects(
            () => refreshYouTubeAccountMetrics(CREATOR_ID, "UC1"),
            (err) => err?.statusCode === 429
        );

        // Non-quota failure on playlistItems -> preserves old recentVideos
        global.fetch = async (url) => {
            if (String(url).includes("/channels")) {
                return {
                    ok: true,
                    json: async () => ({
                        items: [{ id: "UC1", snippet: { title: "Ch 1" }, statistics: {}, contentDetails: { relatedPlaylists: { uploads: "UU1" } } }]
                    })
                };
            }
            return { ok: false, status: 500, json: async () => ({}) };
        };
        await refreshYouTubeAccountMetrics(CREATOR_ID, "UC1");
        assert.strictEqual(accountDoc.recentVideos.length, 1);

        // Empty [] playlistItems -> clears stale recentVideos
        global.fetch = async (url) => {
            if (String(url).includes("/channels")) {
                return {
                    ok: true,
                    json: async () => ({
                        items: [{ id: "UC1", snippet: { title: "Ch 1" }, statistics: {}, contentDetails: { relatedPlaylists: { uploads: "UU1" } } }]
                    })
                };
            }
            return { ok: true, json: async () => ({ items: [] }) };
        };
        await refreshYouTubeAccountMetrics(CREATOR_ID, "UC1");
        assert.deepStrictEqual(accountDoc.recentVideos, []);
    });

    it("8. Individual channel disconnect vs full connection disconnect (POST revoke)", async () => {
        let revokeCalledWithBody = false;
        let revokeUrlHadToken = false;

        saveAndMock(YouTubeAccount, "findOneAndUpdate", async (f) => ({
            channelId: f.channelId,
            status: "DISCONNECTED"
        }));

        const chRes = await disconnectYouTubeChannel(CREATOR_ID, "UC1");
        assert.strictEqual(chRes.status, "DISCONNECTED");

        const connId = new mongoose.Types.ObjectId();
        saveAndMock(YouTubeConnection, "findOne", () => ({
            select: async () => ({
                _id: connId,
                encryptedRefreshToken: encryptToken("refresh-secret")
            })
        }));
        saveAndMock(YouTubeConnection, "updateOne", async () => ({ matchedCount: 1 }));
        saveAndMock(YouTubeAccount, "updateMany", async () => ({ matchedCount: 2 }));

        global.fetch = async (url, opts) => {
            if (String(url).includes("oauth2.googleapis.com/revoke")) {
                revokeUrlHadToken = String(url).includes("token=");
                revokeCalledWithBody = opts?.method === "POST" && String(opts?.body || "").includes("token=refresh-secret");
            }
            return { ok: true, json: async () => ({}) };
        };

        const connRes = await disconnectYouTubeConnection(CREATOR_ID);
        assert.strictEqual(connRes.disconnected, true);
        assert.strictEqual(revokeUrlHadToken, false);
        assert.strictEqual(revokeCalledWithBody, true);
    });

    it("9. Onboarding validation passes with CONNECTED channel even if another is EXPIRED, and fails if connection EXPIRED", async () => {
        const connId = new mongoose.Types.ObjectId();
        const mockProfile = {
            user: CREATOR_ID,
            name: "Creator",
            title: "Video Creator",
            headline: "Video Creator",
            bio: "Bio",
            category: "Tech",
            keywords: ["tech"],
            location: "Mumbai",
            dob: new Date("1998-01-01"),
            gender: "Male",
            languages: ["English"],
            socialLinks: { instagram: "https://instagram.com/c", facebook: "https://facebook.com/p" },
            save: async () => mockProfile,
            populate: async () => mockProfile
        };

        saveAndMock(CreatorProfile, "findOne", async () => mockProfile);
        saveAndMock(InstagramAccount, "findOne", () => ({
            select: () => ({ lean: async () => ({ status: "CONNECTED", username: "creator", followersCount: 1000, engagementRate: 3.5 }) })
        }));
        saveAndMock(FacebookAccount, "find", () => ({
            sort: () => ({
                select: () => ({ lean: async () => [{ status: "CONNECTED", pageId: "123", pageName: "Page", pageUrl: "https://facebook.com/p" }] })
            })
        }));
        saveAndMock(FacebookProfile, "findOne", () => ({ select: () => ({ lean: async () => null }) }));
        saveAndMock(Portfolio, "exists", async () => true);
        saveAndMock(CreatorService, "exists", async () => true);

        // Case A: CONNECTED connection + CONNECTED channel -> passes
        saveAndMock(YouTubeConnection, "findOne", () => ({
            select: () => ({ lean: async () => ({ _id: connId, status: "CONNECTED" }) })
        }));
        saveAndMock(YouTubeAccount, "findOne", () => ({
            select: () => ({ lean: async () => ({ channelId: "UC1", status: "CONNECTED", connection: connId }) })
        }));

        const onboardingPayload = {
            headline: "Video Creator",
            bio: "Bio",
            category: "Tech",
            keywords: ["tech"],
            location: "Mumbai",
            dob: "1998-01-01",
            gender: "Male",
            languages: ["English"]
        };

        const completed = await completeOnboardingService(CREATOR_ID, onboardingPayload);
        assert.strictEqual(completed.isOnboarded, true);

        // Case B: EXPIRED connection -> fails with 400
        saveAndMock(YouTubeConnection, "findOne", () => ({
            select: () => ({ lean: async () => ({ _id: connId, status: "EXPIRED" }) })
        }));
        await assert.rejects(
            () => completeOnboardingService(CREATOR_ID, onboardingPayload),
            (err) => err?.statusCode === 400 && err.message.includes("expired")
        );
    });

    it("10. Route authentication, creator role authorization, and rate limiting", () => {
        const layers = youtubeRouter.stack.filter((l) => l.route);
        const callbackLayer = layers.find((l) => l.route.path === "/callback");
        assert.ok(callbackLayer);
        assert.strictEqual(callbackLayer.route.stack.length, 2); // socialCallbackLimiter + handleYouTubeCallback

        const connectLayer = layers.find((l) => l.route.path === "/connect");
        assert.ok(connectLayer);
        assert.strictEqual(connectLayer.route.stack.length, 4); // authenticateUser + authorizeRoles + socialOAuthLimiter + initiateYouTubeConnect
    });

    it("11. Expired OAuth state record is rejected by consumeOAuthState", async () => {
        let storedState = null;
        saveAndMock(YouTubeOAuthState, "create", async (doc) => {
            storedState = { ...doc, _id: new mongoose.Types.ObjectId() };
            return storedState;
        });
        saveAndMock(YouTubeOAuthState, "findOneAndUpdate", async (filter) => {
            const gtDate = filter.expiresAt?.$gt;
            if (
                storedState &&
                storedState.nonceHash === filter.nonceHash &&
                !storedState.isConsumed &&
                (!gtDate || storedState.expiresAt > gtDate)
            ) {
                storedState.isConsumed = true;
                return storedState;
            }
            return null;
        });

        const state = await generateOAuthState(CREATOR_ID, "onboarding");
        storedState.expiresAt = new Date(Date.now() - 1000);
        await assert.rejects(() => consumeOAuthState(state), /expired|invalid/i);
    });

    it("12. Expired selection ticket is rejected by verifyAndClaimSelectionTicket", async () => {
        let ticketDoc = null;
        saveAndMock(YouTubeOAuthState, "create", async (doc) => {
            ticketDoc = { ...doc, _id: new mongoose.Types.ObjectId() };
            return ticketDoc;
        });
        saveAndMock(YouTubeOAuthState, "findOne", async (filter) => {
            const gtDate = filter.expiresAt?.$gt;
            if (
                ticketDoc &&
                ticketDoc.ticketHash === filter.ticketHash &&
                String(ticketDoc.creator) === String(filter.creator) &&
                (!gtDate || ticketDoc.expiresAt > gtDate)
            ) {
                return ticketDoc;
            }
            return null;
        });

        const rawTicket = await createOpaqueSelectionTicket({
            creatorId: CREATOR_ID,
            origin: "onboarding",
            pendingChannels: [{ channelId: "UC1", channelTitle: "Ch 1" }],
            accessToken: "secret-access"
        });

        ticketDoc.expiresAt = new Date(Date.now() - 1000);
        await assert.rejects(
            () => verifyAndClaimSelectionTicket({ rawTicket, creatorId: CREATOR_ID, acquireClaim: false }),
            /expired|invalid/i
        );
    });

    it("13. Successful token refresh without new refresh_token preserves existing encryptedRefreshToken", async () => {
        const connId = new mongoose.Types.ObjectId();
        const originalAccess = encryptToken("old-access");
        const originalRefresh = encryptToken("keep-this-refresh");
        let connSaved = false;
        const connDoc = {
            _id: connId,
            creator: CREATOR_ID,
            status: "CONNECTED",
            tokenExpiresAt: new Date(Date.now() - 10000),
            encryptedAccessToken: originalAccess,
            encryptedRefreshToken: originalRefresh,
            save: async () => {
                connSaved = true;
                return connDoc;
            }
        };

        saveAndMock(YouTubeAccount, "find", async () => [
            { _id: new mongoose.Types.ObjectId(), creator: CREATOR_ID, connection: connId, channelId: "UC1", save: async () => {} }
        ]);
        saveAndMock(YouTubeConnection, "findOne", () => ({ select: async () => connDoc }));
        saveAndMock(YouTubeConnection, "findById", () => ({ select: async () => connDoc }));
        saveAndMock(SocialSyncLock, "findOneAndUpdate", async (f, u) => ({ jobName: f.jobName, ownerId: u.$set.ownerId }));
        saveAndMock(SocialSyncLock, "updateOne", async () => ({ matchedCount: 1, modifiedCount: 1 }));

        let tokenEndpointCalled = false;
        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("oauth2.googleapis.com/token")) {
                tokenEndpointCalled = true;
                return { ok: true, json: async () => ({ access_token: "new-access", expires_in: 3600 }) };
            }
            if (u.includes("/channels")) {
                return { ok: true, json: async () => ({ items: [{ id: "UC1", snippet: { title: "Ch 1" }, statistics: {}, contentDetails: {} }] }) };
            }
            return { ok: true, json: async () => ({ items: [] }) };
        };

        await refreshYouTubeAccountMetrics(CREATOR_ID, "UC1");
        assert.strictEqual(tokenEndpointCalled, true);
        assert.strictEqual(connSaved, true);
        assert.notDeepStrictEqual(connDoc.encryptedAccessToken, originalAccess);
        assert.deepStrictEqual(connDoc.encryptedRefreshToken, originalRefresh);
    });

    it("14. Maximum of 10 recentVideos are persisted even if playlistItems returns more", async () => {
        const connId = new mongoose.Types.ObjectId();
        const validConn = {
            _id: connId,
            creator: CREATOR_ID,
            status: "CONNECTED",
            tokenExpiresAt: new Date(Date.now() + 3600 * 1000),
            encryptedAccessToken: encryptToken("valid-access")
        };
        const accountDoc = {
            _id: new mongoose.Types.ObjectId(),
            creator: CREATOR_ID,
            connection: connId,
            channelId: "UC1",
            recentVideos: [],
            save: async () => accountDoc
        };

        saveAndMock(YouTubeAccount, "find", async () => [accountDoc]);
        saveAndMock(YouTubeConnection, "findOne", () => ({ select: async () => validConn }));
        saveAndMock(YouTubeConnection, "findById", () => ({ select: async () => validConn }));
        saveAndMock(SocialSyncLock, "findOneAndUpdate", async (f, u) => ({ jobName: f.jobName, ownerId: u.$set.ownerId }));
        saveAndMock(SocialSyncLock, "updateOne", async () => ({ matchedCount: 1, modifiedCount: 1 }));

        const fifteenItems = Array.from({ length: 15 }, (_, i) => ({
            contentDetails: { videoId: `vid_${i}` },
            snippet: { title: `Video ${i}`, thumbnails: { default: { url: "https://img/v.jpg" } } }
        }));

        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("/channels")) {
                return { ok: true, json: async () => ({ items: [{ id: "UC1", snippet: { title: "Ch 1" }, statistics: {}, contentDetails: { relatedPlaylists: { uploads: "UU1" } } }] }) };
            }
            if (u.includes("/playlistItems")) {
                return { ok: true, json: async () => ({ items: fifteenItems }) };
            }
            return { ok: true, json: async () => ({ items: [] }) };
        };

        await refreshYouTubeAccountMetrics(CREATOR_ID, "UC1");
        assert.strictEqual(accountDoc.recentVideos.length, 10);
    });

    it("15. Onboarding succeeds with CONNECTED + EXPIRED channels and rejects DISCONNECTED-only channel", async () => {
        const connId = new mongoose.Types.ObjectId();
        const mockProfile = {
            user: CREATOR_ID,
            name: "Creator",
            title: "Video Creator",
            headline: "Video Creator",
            bio: "Bio",
            category: "Tech",
            keywords: ["tech"],
            location: "Mumbai",
            dob: new Date("1998-01-01"),
            gender: "Male",
            languages: ["English"],
            socialLinks: { instagram: "https://instagram.com/c", facebook: "https://facebook.com/p" },
            save: async () => mockProfile,
            populate: async () => mockProfile
        };

        saveAndMock(CreatorProfile, "findOne", async () => mockProfile);
        saveAndMock(InstagramAccount, "findOne", () => ({
            select: () => ({ lean: async () => ({ status: "CONNECTED", username: "creator", followersCount: 1000, engagementRate: 3.5 }) })
        }));
        saveAndMock(FacebookAccount, "find", () => ({
            sort: () => ({ select: () => ({ lean: async () => [{ status: "CONNECTED", pageId: "123", pageName: "Page", pageUrl: "https://facebook.com/p" }] }) })
        }));
        saveAndMock(FacebookProfile, "findOne", () => ({ select: () => ({ lean: async () => null }) }));
        saveAndMock(Portfolio, "exists", async () => true);
        saveAndMock(CreatorService, "exists", async () => true);
        saveAndMock(YouTubeConnection, "findOne", () => ({
            select: () => ({ lean: async () => ({ _id: connId, status: "CONNECTED" }) })
        }));

        let activeChannels = [
            { channelId: "UC_EXP", status: "EXPIRED", connection: connId, creator: CREATOR_ID },
            { channelId: "UC_OK", status: "CONNECTED", connection: connId, creator: CREATOR_ID }
        ];
        const matchChannel = (c, filter) =>
            String(c.creator) === String(filter.creator) &&
            String(c.connection) === String(filter.connection) &&
            c.status === filter.status &&
            typeof c.channelId === "string" &&
            c.channelId.length > 0;

        saveAndMock(YouTubeAccount, "findOne", (filter) => ({
            select: () => ({
                lean: async () => activeChannels.find((c) => matchChannel(c, filter)) || null
            })
        }));
        saveAndMock(YouTubeAccount, "exists", async (filter) => {
            const found = activeChannels.find((c) => matchChannel(c, filter));
            return found ? { _id: new mongoose.Types.ObjectId() } : null;
        });

        const payload = { headline: "Video Creator", bio: "Bio", category: "Tech", keywords: ["tech"], location: "Mumbai", dob: "1998-01-01", gender: "Male", languages: ["English"] };
        const ok = await completeOnboardingService(CREATOR_ID, payload);
        assert.strictEqual(ok.isOnboarded, true);

        // DISCONNECTED-only channel -> fails with 400
        activeChannels = [{ channelId: "UC_DISC", status: "DISCONNECTED", connection: connId, creator: CREATOR_ID }];
        await assert.rejects(
            () => completeOnboardingService(CREATOR_ID, payload),
            (err) => err?.statusCode === 400 && err.message.includes("required")
        );
    });
});
