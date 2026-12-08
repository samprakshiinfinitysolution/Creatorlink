import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test-secret-key-at-least-32-chars-long-12345";
process.env.TOKEN_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const CreatorProfile = (await import("../src/modules/creator/profile/profile.model.js")).default;
const SavedCreator = (await import("../src/modules/brand/creators/savedCreator.model.js")).default;
const {
    getDiscoverCreatorsService,
    getDiscoverCreatorByIdService,
    getSavedCreatorsService,
    buildCreatorEnrichmentStages,
    formatBrandCreatorRecord
} = await import("../src/modules/brand/creators/creators.service.js");

test("Brand Side Social Presence & Saved Creators Verification Suite", async (t) => {
    const origAggregate = CreatorProfile.aggregate;
    const origSavedFind = SavedCreator.find;

    t.afterEach(() => {
        CreatorProfile.aggregate = origAggregate;
        SavedCreator.find = origSavedFind;
    });

    const baseCreator = (overrides = {}) => ({
        _id: new mongoose.Types.ObjectId("6accb1f373cecc0ced448518"),
        user: {
            _id: new mongoose.Types.ObjectId("6accb1f373cecc0ced448519"),
            name: "Shivani Pawar",
            role: "creator",
            isVerified: true
        },
        bio: "Fashion & Luxury Content Creator",
        title: "Style Creator",
        category: "Fashion & Luxury",
        keywords: ["fashion"],
        location: "Delhi NCR, India",
        profileImage: "https://cdn.example.com/shivani.jpg",
        socialLinks: {
            instagram: "https://instagram.com/shivani.pawar",
            facebook: "https://facebook.com/shivanipawarofficial",
            youtube: "https://youtube.com/@shivanipawar"
        },
        followerCount: 25800,
        engagementRate: 4.8,
        instagramSyncVersion: 3,
        isPublic: true,
        isVerifiedBadge: true,
        services: [{ _id: "srv1", title: "IG Reel", price: 15000, currency: "INR", platform: "instagram" }],
        portfolio: [{ _id: "port1", title: "Campaign", category: "Fashion" }],
        rating: 4.9,
        reviewCount: 12,
        minPrice: 15000,
        ...overrides
    });

    await t.test("1. Instagram and Facebook both connected keep followers & fanCount strictly separate and strip secrets", async () => {
        const rawDoc = baseCreator({
            activeInstagram: {
                username: "shivani.pawar",
                profilePictureUrl: "https://cdn.example.com/ig.jpg",
                followersCount: 25800,
                mediaCount: 142,
                averageLikes: 1120,
                averageComments: 118,
                engagementRate: 4.8,
                engagementPostCount: 12,
                status: "CONNECTED",
                lastSyncedAt: new Date("2026-12-01T10:00:00Z"),
                encryptedAccessToken: { iv: "secret", content: "secret", tag: "secret" },
                disconnectionReason: "internal",
                lastSyncError: "internal"
            },
            activeFacebook: {
                pageName: "Shivani Pawar Official",
                username: "shivanipawarofficial",
                category: "Fashion",
                pageUrl: "https://facebook.com/shivanipawarofficial",
                profilePictureUrl: "https://cdn.example.com/fb.jpg",
                followersCount: 18200,
                fanCount: 16900,
                status: "CONNECTED",
                lastSyncedAt: new Date("2026-12-01T11:00:00Z"),
                encryptedPageAccessToken: { iv: "secret", content: "secret", tag: "secret" },
                encryptedUserAccessToken: { iv: "secret", content: "secret", tag: "secret" },
                tokenExpiresAt: new Date()
            }
        });

        CreatorProfile.aggregate = async () => [{ data: [rawDoc], totalCount: [{ count: 1 }] }];
        const res = await getDiscoverCreatorsService({ page: 1, limit: 10 });
        const creator = res.creators[0];

        assert.strictEqual(creator.followerCount, 25800, "Must never sum IG + FB followers");
        assert.strictEqual(creator.socialPresence.instagram.username, "shivani.pawar");
        assert.strictEqual(creator.socialPresence.instagram.followersCount, 25800);
        assert.strictEqual(creator.socialPresence.instagram.mediaCount, 142);
        assert.strictEqual(creator.socialPresence.instagram.averageLikes, 1120);
        assert.strictEqual(creator.socialPresence.instagram.averageComments, 118);
        assert.strictEqual(creator.socialPresence.instagram.engagementRate, 4.8);
        assert.strictEqual(creator.socialPresence.instagram.status, "CONNECTED");
        assert.strictEqual(creator.socialPresence.instagram.encryptedAccessToken, undefined);
        assert.strictEqual(creator.socialPresence.instagram.lastSyncError, undefined);

        assert.strictEqual(creator.socialPresence.facebook.pageName, "Shivani Pawar Official");
        assert.strictEqual(creator.socialPresence.facebook.followersCount, 18200);
        assert.strictEqual(creator.socialPresence.facebook.fanCount, 16900);
        assert.notStrictEqual(creator.socialPresence.facebook.followersCount, creator.socialPresence.facebook.fanCount);
        assert.strictEqual(creator.socialPresence.facebook.category, "Fashion");
        assert.strictEqual(creator.socialPresence.facebook.status, "CONNECTED");
        assert.strictEqual(creator.socialPresence.facebook.encryptedPageAccessToken, undefined);
        assert.strictEqual(creator.socialPresence.facebook.encryptedUserAccessToken, undefined);
        assert.strictEqual(creator.socialPresence.facebook.tokenExpiresAt, undefined);
        assert.strictEqual(creator.activeInstagram, undefined);
        assert.strictEqual(creator.activeFacebook, undefined);
        assert.strictEqual(creator.instagramSyncVersion, undefined);
    });

    await t.test("2 & 3. Single platform connected: Only IG vs Only FB never merges or fabricates counts", async () => {
        const onlyIg = formatBrandCreatorRecord(baseCreator({
            activeInstagram: {
                username: "only.ig",
                followersCount: 10500,
                mediaCount: 55,
                averageLikes: 400,
                averageComments: 25,
                engagementRate: 4.05,
                status: "CONNECTED",
                lastSyncedAt: new Date("2026-12-01T10:00:00Z")
            },
            activeFacebook: null
        }));
        assert.ok(onlyIg.socialPresence.instagram);
        assert.strictEqual(onlyIg.socialPresence.facebook, null);

        const onlyFb = formatBrandCreatorRecord(baseCreator({
            followerCount: null,
            engagementRate: null,
            instagramSyncVersion: 0,
            activeInstagram: null,
            activeFacebook: {
                pageName: "Only FB Page",
                followersCount: 19400,
                fanCount: 18000,
                category: "Creator",
                status: "CONNECTED",
                lastSyncedAt: new Date("2026-12-01T12:00:00Z")
            }
        }));
        assert.strictEqual(onlyFb.socialPresence.instagram, null);
        assert.strictEqual(onlyFb.socialPresence.facebook.followersCount, 19400);
        assert.strictEqual(onlyFb.socialPresence.facebook.fanCount, 18000);
        assert.strictEqual(onlyFb.followerCount, null, "Facebook followers must not populate Instagram/profile followerCount");
    });

    await t.test("4, 5 & 6. No accounts & unavailable metrics return null instead of fabricated zero", async () => {
        const noSocial = formatBrandCreatorRecord(baseCreator({
            followerCount: null,
            engagementRate: null,
            instagramSyncVersion: 0,
            activeInstagram: null,
            activeFacebook: null
        }));
        assert.deepStrictEqual(noSocial.socialPresence, {
            instagram: null,
            facebook: null,
            facebookPages: [],
            youtube: null,
            youtubeChannels: []
        });
        assert.strictEqual(noSocial.followerCount, null);

        const igUnavailable = formatBrandCreatorRecord(baseCreator({
            followerCount: null,
            engagementRate: null,
            activeInstagram: {
                username: "unsynced.ig",
                followersCount: 0,
                mediaCount: 0,
                engagementRate: null,
                averageLikes: null,
                averageComments: null,
                status: "CONNECTED",
                lastSyncedAt: null
            },
            activeFacebook: {
                pageName: "Unsynced Page",
                followersCount: 0,
                fanCount: 0,
                status: "CONNECTED",
                lastSyncedAt: null
            }
        }));
        assert.strictEqual(igUnavailable.socialPresence.instagram.followersCount, null);
        assert.strictEqual(igUnavailable.socialPresence.instagram.mediaCount, null);
        assert.strictEqual(igUnavailable.socialPresence.instagram.engagementRate, null);
        assert.strictEqual(igUnavailable.socialPresence.instagram.averageLikes, null);
        assert.strictEqual(igUnavailable.socialPresence.instagram.averageComments, null);
        assert.strictEqual(igUnavailable.socialPresence.facebook.followersCount, null);
        assert.strictEqual(igUnavailable.socialPresence.facebook.fanCount, null);
    });

    await t.test("7 & 8. Expired accounts preserve last synced metrics; Disconnected/orphaned accounts are excluded", async () => {
        const expired = formatBrandCreatorRecord(baseCreator({
            activeInstagram: {
                username: "exp.ig",
                followersCount: 8200,
                mediaCount: 40,
                engagementRate: 3.2,
                averageLikes: 220,
                averageComments: 15,
                status: "EXPIRED",
                lastSyncedAt: new Date("2026-11-25T09:00:00Z")
            },
            activeFacebook: {
                pageName: "Expired Page",
                followersCount: 6400,
                fanCount: 6100,
                category: "Lifestyle",
                status: "EXPIRED",
                lastSyncedAt: new Date("2026-11-25T09:30:00Z")
            }
        }));
        assert.strictEqual(expired.socialPresence.instagram.status, "EXPIRED");
        assert.strictEqual(expired.socialPresence.instagram.followersCount, 8200);
        assert.strictEqual(expired.socialPresence.facebook.status, "EXPIRED");
        assert.strictEqual(expired.socialPresence.facebook.followersCount, 6400);
        assert.strictEqual(expired.socialPresence.facebook.fanCount, 6100);

        const orphaned = formatBrandCreatorRecord(baseCreator({
            followerCount: 99999,
            engagementRate: 7.5,
            instagramSyncVersion: 5,
            activeInstagram: { username: "old.ig", status: "DISCONNECTED", followersCount: 99999 },
            activeFacebook: { pageName: "Old FB", status: "DISCONNECTED", followersCount: 88888 }
        }));
        assert.strictEqual(orphaned.socialPresence.instagram, null);
        assert.strictEqual(orphaned.socialPresence.facebook, null);
        assert.strictEqual(orphaned.followerCount, null);
        assert.strictEqual(orphaned.engagementRate, null);
    });

    await t.test("9 & 10. Private profile enforcement & pipeline projection/multi-page active selection checks", async () => {
        let capturedDetailPipeline = null;
        CreatorProfile.aggregate = async (pipeline) => {
            capturedDetailPipeline = pipeline;
            return [];
        };

        await assert.rejects(
            () => getDiscoverCreatorByIdService("6accb1f373cecc0ced448518"),
            (err) => err?.statusCode === 404
        );
        assert.strictEqual(capturedDetailPipeline[0].$match.isPublic, true);

        const stages = buildCreatorEnrichmentStages();
        const igLookup = stages.find((s) => s.$lookup?.as === "instagramAccounts");
        const fbLookup = stages.find((s) => s.$lookup?.as === "facebookAccounts");

        assert.ok(igLookup);
        assert.ok(fbLookup);
        // Active Facebook Pages: excludes DISCONNECTED, returns all connected pages (no $limit: 1), safe projection
        const fbProject = fbLookup.$lookup.pipeline.find((p) => p.$project).$project;
        assert.strictEqual(fbProject.encryptedPageAccessToken, undefined);
        assert.strictEqual(fbProject.encryptedUserAccessToken, undefined);
        assert.strictEqual(fbProject.disconnectionReason, undefined);
        assert.strictEqual(fbProject.followersCount, 1);
        assert.strictEqual(fbProject.fanCount, 1);
        assert.strictEqual(fbProject.pageId, 1);
        assert.strictEqual(fbLookup.$lookup.pipeline.some((p) => p.$limit === 1), false);
    });

    await t.test("11 & 12. Saved Creators fixes $$creatorAuthId lookup variables, enforces isPublic, and matches Detail output", async () => {
        const savedCreatorId = new mongoose.Types.ObjectId("6accb1f373cecc0ced448518");
        let capturedSavedPipeline = null;

        SavedCreator.find = () => ({
            sort() { return this; },
            lean() { return Promise.resolve([{ creator: savedCreatorId }]); }
        });

        const doc = baseCreator({
            _id: savedCreatorId,
            activeInstagram: {
                username: "shivani.pawar",
                followersCount: 25800,
                mediaCount: 142,
                averageLikes: 1120,
                averageComments: 118,
                engagementRate: 4.8,
                status: "CONNECTED",
                lastSyncedAt: new Date("2026-12-01T10:00:00Z")
            },
            activeFacebook: {
                pageName: "Shivani Pawar Official",
                followersCount: 18200,
                fanCount: 16900,
                category: "Fashion",
                status: "CONNECTED",
                lastSyncedAt: new Date("2026-12-01T11:00:00Z")
            }
        });

        CreatorProfile.aggregate = async (pipeline) => {
            capturedSavedPipeline = pipeline;
            if (pipeline.some((st) => st.$facet)) {
                return [{ data: [doc], totalCount: [{ count: 1 }] }];
            }
            return [doc];
        };

        const savedRes = await getSavedCreatorsService(new mongoose.Types.ObjectId());
        assert.strictEqual(capturedSavedPipeline[0].$match.isPublic, true, "Saved Creators must enforce isPublic: true");

        const servicesLookup = capturedSavedPipeline.find((s) => s.$lookup?.as === "services");
        const reviewLookup = capturedSavedPipeline.find((s) => s.$lookup?.as === "reviewStats");
        assert.strictEqual(
            JSON.stringify(servicesLookup.$lookup.pipeline).includes("\"$$creatorAuthId\""),
            true,
            "Services $lookup must reference $$creatorAuthId"
        );
        assert.strictEqual(
            JSON.stringify(reviewLookup.$lookup.pipeline).includes("\"$$creatorAuthId\""),
            true,
            "Reviews $lookup must reference $$creatorAuthId"
        );

        assert.strictEqual(savedRes.total, 1);
        assert.strictEqual(savedRes.creators[0].services.length, 1);
        assert.strictEqual(savedRes.creators[0].minPrice, 15000);
        assert.strictEqual(savedRes.creators[0].rating, 4.9);
        assert.strictEqual(savedRes.creators[0].reviewCount, 12);

        const detailRes = await getDiscoverCreatorByIdService(savedCreatorId.toString());
        const discoverRes = await getDiscoverCreatorsService({});
        assert.deepStrictEqual(savedRes.creators[0].socialPresence, detailRes.socialPresence);
        assert.deepStrictEqual(discoverRes.creators[0].socialPresence, detailRes.socialPresence);
    });

    await t.test("13. Problem 2: Facebook-only creator exposes FB followers separately in Discovery & Saved without altering CreatorProfile.followerCount, filters, sorting, or pagination", async () => {
        const fbOnlyCreatorId = new mongoose.Types.ObjectId("6accb1f373cecc0ced448520");
        let capturedDiscoverPipeline = null;

        SavedCreator.find = () => ({
            sort() { return this; },
            lean() { return Promise.resolve([{ creator: fbOnlyCreatorId }]); }
        });

        const fbOnlyDoc = baseCreator({
            _id: fbOnlyCreatorId,
            followerCount: null,
            engagementRate: null,
            instagramSyncVersion: 0,
            activeInstagram: null,
            activeFacebook: {
                pageName: "FB Only Studio",
                username: "fbonlystudio",
                category: "Digital Creator",
                pageUrl: "https://facebook.com/fbonlystudio",
                followersCount: 18200,
                fanCount: 16900,
                status: "CONNECTED",
                lastSyncedAt: new Date("2026-12-01T12:00:00Z")
            }
        });

        CreatorProfile.aggregate = async (pipeline) => {
            if (pipeline.some((st) => st.$facet)) {
                capturedDiscoverPipeline = pipeline;
                return [{ data: [fbOnlyDoc], totalCount: [{ count: 1 }] }];
            }
            return [fbOnlyDoc];
        };

        const discoverRes = await getDiscoverCreatorsService({
            page: 1,
            limit: 12,
            minFollowers: 1000,
            platform: "facebook",
            sortBy: "followerCount",
            sortOrder: "desc"
        });

        // Verify Instagram follower filter, sorting, and pagination remain preserved
        assert.strictEqual(capturedDiscoverPipeline[0].$match.followerCount.$gte, 1000);
        assert.ok(capturedDiscoverPipeline.some((st) => st.$sort?.followerCount === -1));
        assert.strictEqual(discoverRes.pagination.totalItems, 1);
        assert.strictEqual(discoverRes.creators[0].followerCount, null);
        assert.strictEqual(discoverRes.creators[0].socialPresence.instagram, null);
        assert.strictEqual(discoverRes.creators[0].socialPresence.facebook.followersCount, 18200);
        assert.strictEqual(discoverRes.creators[0].socialPresence.facebook.fanCount, 16900);

        const savedRes = await getSavedCreatorsService(new mongoose.Types.ObjectId());
        assert.strictEqual(savedRes.creators[0].followerCount, null);
        assert.strictEqual(savedRes.creators[0].socialPresence.instagram, null);
        assert.strictEqual(savedRes.creators[0].socialPresence.facebook.followersCount, 18200);
        assert.strictEqual(savedRes.creators[0].socialPresence.facebook.fanCount, 16900);
    });

    await t.test("14. Problem 4: Saved Creators $lookup stages use $$creatorAuthId, enforce isPublic: true, and return services, minPrice, rating, and reviewCount", async () => {
        const publicCreatorId = new mongoose.Types.ObjectId("6accb1f373cecc0ced448530");
        const privateCreatorId = new mongoose.Types.ObjectId("6accb1f373cecc0ced448531");
        let capturedSavedPipeline = null;

        SavedCreator.find = () => ({
            sort() { return this; },
            lean() {
                return Promise.resolve([
                    { creator: publicCreatorId },
                    { creator: privateCreatorId }
                ]);
            }
        });

        const publicDoc = baseCreator({
            _id: publicCreatorId,
            isPublic: true,
            services: [
                { _id: new mongoose.Types.ObjectId(), title: "Sponsored Reel", price: 12000, isActive: true },
                { _id: new mongoose.Types.ObjectId(), title: "Story Pack", price: 8500, isActive: true }
            ],
            minPrice: 8500,
            rating: 4.8,
            reviewCount: 7
        });
        const privateDoc = baseCreator({
            _id: privateCreatorId,
            isPublic: false,
            minPrice: 5000,
            rating: 5.0,
            reviewCount: 2
        });

        CreatorProfile.aggregate = async (pipeline) => {
            capturedSavedPipeline = pipeline;
            const matchStage = pipeline[0]?.$match || {};
            const allDocs = [publicDoc, privateDoc];
            return allDocs.filter((doc) => {
                if (matchStage.isPublic !== undefined && doc.isPublic !== matchStage.isPublic) {
                    return false;
                }
                if (Array.isArray(matchStage._id?.$in)) {
                    return matchStage._id.$in.some((id) => id.toString() === doc._id.toString());
                }
                return true;
            });
        };

        const savedRes = await getSavedCreatorsService(new mongoose.Types.ObjectId());

        const servicesLookup = capturedSavedPipeline.find((s) => s.$lookup?.as === "services");
        const reviewLookup = capturedSavedPipeline.find((s) => s.$lookup?.as === "reviewStats");

        assert.deepStrictEqual(servicesLookup.$lookup.let, { creatorAuthId: "$user._id" });
        assert.deepStrictEqual(reviewLookup.$lookup.let, { creatorAuthId: "$user._id" });
        assert.strictEqual(JSON.stringify(servicesLookup.$lookup.pipeline).includes("\"$$creatorAuthId\""), true);
        assert.strictEqual(JSON.stringify(servicesLookup.$lookup.pipeline).includes("\"$creatorAuthId\""), false);
        assert.strictEqual(JSON.stringify(reviewLookup.$lookup.pipeline).includes("\"$$creatorAuthId\""), true);
        assert.strictEqual(JSON.stringify(reviewLookup.$lookup.pipeline).includes("\"$creatorAuthId\""), false);

        assert.strictEqual(savedRes.total, 1, "Private creator must be excluded from Saved Creators");
        assert.strictEqual(savedRes.creators.length, 1);
        assert.strictEqual(savedRes.creators[0]._id.toString(), publicCreatorId.toString());
        assert.strictEqual(savedRes.creators[0].services.length, 2);
        assert.strictEqual(savedRes.creators[0].minPrice, 8500);
        assert.strictEqual(savedRes.creators[0].rating, 4.8);
        assert.strictEqual(savedRes.creators[0].reviewCount, 7);
    });

    await t.test("8. Multiple connected Facebook Pages are all returned in socialPresence.facebookPages without $limit: 1", async () => {
        const stages = buildCreatorEnrichmentStages();
        const fbLookup = stages.find((s) => s.$lookup?.as === "facebookAccounts");
        assert.ok(fbLookup);
        assert.strictEqual(
            fbLookup.$lookup.pipeline.some((stage) => "$limit" in stage),
            false,
            "facebookAccounts lookup must not limit to 1 Page"
        );

        const rawDoc = baseCreator({
            facebookAccounts: [
                {
                    pageId: "535958702941804",
                    pageName: "Infinity Solution",
                    category: "Social media agency",
                    pageUrl: "https://www.facebook.com/535958702941804",
                    profilePictureUrl: "https://cdn.example.com/inf.jpg",
                    followersCount: 1200,
                    fanCount: 950,
                    status: "CONNECTED",
                    lastSyncedAt: new Date("2026-12-07T08:00:00Z")
                },
                {
                    pageId: "593170931110540",
                    pageName: "रघुवीर पटेल मित्र मंडल",
                    category: "Community",
                    pageUrl: "https://www.facebook.com/593170931110540",
                    profilePictureUrl: "https://cdn.example.com/raghuveer.jpg",
                    followersCount: 5400,
                    fanCount: 5100,
                    status: "CONNECTED",
                    lastSyncedAt: new Date("2026-12-07T08:05:00Z")
                }
            ]
        });

        CreatorProfile.aggregate = async () => [rawDoc];
        const creator = await getDiscoverCreatorByIdService(rawDoc._id.toString());

        assert.strictEqual(creator.socialPresence.facebookPages.length, 2);
        assert.strictEqual(creator.socialPresence.facebookPages[0].pageId, "535958702941804");
        assert.strictEqual(creator.socialPresence.facebookPages[0].pageName, "Infinity Solution");
        assert.strictEqual(creator.socialPresence.facebookPages[1].pageId, "593170931110540");
        assert.strictEqual(creator.socialPresence.facebookPages[1].pageName, "रघुवीर पटेल मित्र मंडल");
        assert.strictEqual(creator.socialPresence.facebook.pageId, "535958702941804");
        assert.strictEqual(creator.facebookAccounts, undefined);
    });

    await t.test("15. YouTube Social Presence returns connected channels, sanitizes recentVideos, and strips sensitive fields", async () => {
        const rawDoc = baseCreator({
            youtubeAccounts: [
                {
                    _id: new mongoose.Types.ObjectId(),
                    connection: new mongoose.Types.ObjectId(),
                    channelId: "UC_PRIMARY",
                    channelTitle: "Primary Tech",
                    customUrl: "@primarytech",
                    profilePictureUrl: "https://yt.example.com/p1.jpg",
                    subscriberCount: 50000,
                    videoCount: 120,
                    viewCount: 1500000,
                    status: "CONNECTED",
                    encryptedAccessToken: { iv: "1", content: "2", tag: "3" },
                    encryptedRefreshToken: { iv: "4", content: "5", tag: "6" },
                    accessToken: "raw-access",
                    refreshToken: "raw-refresh",
                    disconnectionReason: "none",
                    syncVersion: 3,
                    needsProfileSync: false,
                    lastSyncError: "err",
                    recentVideos: [
                        {
                            _id: new mongoose.Types.ObjectId(),
                            videoId: "vid1",
                            title: "Review 1",
                            thumbnailUrl: "https://yt.example.com/v1.jpg",
                            publishedAt: new Date("2026-12-01T00:00:00Z"),
                            viewCount: 12000,
                            likeCount: 800,
                            commentCount: 45,
                            internalNote: "secret"
                        }
                    ],
                    lastSyncedAt: new Date("2026-12-08T00:00:00Z"),
                    updatedAt: new Date("2026-12-08T00:00:00Z")
                },
                {
                    channelId: "UC_SECOND",
                    channelTitle: "Second Vlog",
                    status: "CONNECTED",
                    subscriberCount: 10000,
                    videoCount: 20,
                    viewCount: 100000,
                    recentVideos: []
                },
                {
                    channelId: "UC_DISC",
                    channelTitle: "Disconnected Channel",
                    status: "DISCONNECTED"
                },
                {
                    channelId: "",
                    channelTitle: "Invalid Channel",
                    status: "CONNECTED"
                }
            ]
        });

        const formatted = formatBrandCreatorRecord(rawDoc);
        assert.strictEqual(formatted.youtubeAccounts, undefined);
        assert.strictEqual(formatted.socialPresence.youtubeChannels.length, 2);
        assert.strictEqual(formatted.socialPresence.youtube.channelId, "UC_PRIMARY");
        assert.strictEqual(formatted.socialPresence.youtubeChannels[1].channelId, "UC_SECOND");

        const primary = formatted.socialPresence.youtube;
        assert.strictEqual(primary._id, undefined);
        assert.strictEqual(primary.connection, undefined);
        assert.strictEqual(primary.encryptedAccessToken, undefined);
        assert.strictEqual(primary.encryptedRefreshToken, undefined);
        assert.strictEqual(primary.accessToken, undefined);
        assert.strictEqual(primary.refreshToken, undefined);
        assert.strictEqual(primary.disconnectionReason, undefined);
        assert.strictEqual(primary.syncVersion, undefined);
        assert.strictEqual(primary.needsProfileSync, undefined);
        assert.strictEqual(primary.lastSyncError, undefined);

        assert.strictEqual(primary.recentVideos.length, 1);
        assert.strictEqual(primary.recentVideos[0].videoId, "vid1");
        assert.strictEqual(primary.recentVideos[0].internalNote, undefined);
        assert.strictEqual(primary.recentVideos[0]._id, undefined);
    });

    await t.test("16. buildCreatorEnrichmentStages YouTube lookup filters by creator + CONNECTED and projects public fields only", () => {
        const stages = buildCreatorEnrichmentStages();
        const ytLookup = stages.find((s) => s.$lookup?.as === "youtubeAccounts");
        assert.ok(ytLookup);

        const matchExpr = ytLookup.$lookup.pipeline.find((p) => p.$match)?.$match?.$expr?.$and;
        assert.ok(Array.isArray(matchExpr));
        assert.ok(matchExpr.some((c) => JSON.stringify(c) === JSON.stringify({ $eq: ["$status", "CONNECTED"] })));

        const ytProject = ytLookup.$lookup.pipeline.find((p) => p.$project)?.$project;
        assert.strictEqual(ytProject._id, 0);
        assert.strictEqual(ytProject.channelId, 1);
        assert.strictEqual(ytProject.encryptedAccessToken, undefined);
        assert.strictEqual(ytProject.encryptedRefreshToken, undefined);
        assert.strictEqual(ytProject.connection, undefined);
        assert.strictEqual(ytProject.disconnectionReason, undefined);
    });
});
