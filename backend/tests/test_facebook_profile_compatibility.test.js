import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret-32-chars-long";

const makeChainableFind = (rows) => ({
    sort: () => ({
        select: () => ({
            lean: async () => rows
        })
    })
});

const makeChainableFindOne = (row) => ({
    select: () => ({
        lean: async () => row
    })
});

test("Facebook Profile & Multi-Page Compatibility Suite", async (t) => {
    const CreatorProfile = (await import("../src/modules/creator/profile/profile.model.js")).default;
    const InstagramAccount = (await import("../src/modules/creator/instagram/instagram.model.js")).default;
    const FacebookAccount = (await import("../src/modules/creator/facebook/facebook.model.js")).default;
    const FacebookProfile = (await import("../src/modules/creator/facebook/facebookProfile.model.js")).default;
    const Auth = (await import("../src/modules/auth/auth.model.js")).default;
    const Workspace = (await import("../src/modules/workspace/workspace.model.js")).default;
    const Booking = (await import("../src/modules/booking/booking.model.js")).default;
    const VerificationRequest = (await import("../src/modules/admin/verification/verification.model.js")).default;
    const Portfolio = (await import("../src/modules/creator/portfolio/portfolio.model.js")).default;
    const CreatorService = (await import("../src/modules/creator/services/services.model.js")).default;

    const {
        createProfileService,
        getMyProfileService,
        updateProfileService,
        completeOnboardingService
    } = await import("../src/modules/creator/profile/profile.service.js");

    const {
        disconnectFacebookAccount,
        disconnectFacebookProfile
    } = await import("../src/modules/creator/facebook/facebook.service.js");

    // Save originals
    const origCreatorProfileFindOne = CreatorProfile.findOne;
    const origCreatorProfileFindOneAndUpdate = CreatorProfile.findOneAndUpdate;
    const origCreatorProfileUpdateOne = CreatorProfile.updateOne;
    const origCreatorProfileCreate = CreatorProfile.create;
    const origInstagramFindOne = InstagramAccount.findOne;
    const origFbFind = FacebookAccount.find;
    const origFbFindOne = FacebookAccount.findOne;
    const origFbUpdateOne = FacebookAccount.updateOne;
    const origFbProfileFindOne = FacebookProfile.findOne;
    const origAuthUpdate = Auth.findByIdAndUpdate;
    const origWorkspaceCount = Workspace.countDocuments;
    const origBookingCount = Booking.countDocuments;
    const origVerifFindOne = VerificationRequest.findOne;
    const origPortfolioExists = Portfolio.exists;
    const origServiceExists = CreatorService.exists;

    // Shared non-DB mocks
    Workspace.countDocuments = async () => 0;
    Booking.countDocuments = async () => 0;
    Auth.findByIdAndUpdate = async () => ({});
    Portfolio.exists = async () => ({ _id: "mock-portfolio" });
    CreatorService.exists = async () => ({ _id: "mock-service" });
    const verifChain = {
        populate: () => verifChain,
        lean: async () => ({ status: "unsubmitted", user: "mock" })
    };
    VerificationRequest.findOne = () => verifChain;
    InstagramAccount.findOne = () => makeChainableFindOne(null);

    t.after(() => {
        CreatorProfile.findOne = origCreatorProfileFindOne;
        CreatorProfile.findOneAndUpdate = origCreatorProfileFindOneAndUpdate;
        CreatorProfile.updateOne = origCreatorProfileUpdateOne;
        CreatorProfile.create = origCreatorProfileCreate;
        InstagramAccount.findOne = origInstagramFindOne;
        FacebookAccount.find = origFbFind;
        FacebookAccount.findOne = origFbFindOne;
        FacebookAccount.updateOne = origFbUpdateOne;
        FacebookProfile.findOne = origFbProfileFindOne;
        Auth.findByIdAndUpdate = origAuthUpdate;
        Workspace.countDocuments = origWorkspaceCount;
        Booking.countDocuments = origBookingCount;
        VerificationRequest.findOne = origVerifFindOne;
        Portfolio.exists = origPortfolioExists;
        CreatorService.exists = origServiceExists;
    });

    await t.test("1. Profile-only connection exposes facebookProfileConnection separately and leaves facebookConnection null", async () => {
        const userId = new mongoose.Types.ObjectId();
        const mockProfileDoc = {
            user: { _id: userId, name: "Aria", email: "aria@example.com", role: "creator" },
            socialLinks: { facebook: "https://facebook.com/manual_profile" },
            facebookSyncVersion: null,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({ populate: async () => mockProfileDoc });
        CreatorProfile.updateOne = async () => ({ modifiedCount: 1 });
        FacebookAccount.find = () => makeChainableFind([]);
        FacebookProfile.findOne = () => makeChainableFindOne({
            facebookUserId: "fb_user_123",
            name: "Aria Personal",
            profilePictureUrl: "https://cdn.example.com/aria.jpg",
            status: "CONNECTED"
        });

        const result = await getMyProfileService(userId);

        assert.strictEqual(result.facebookConnection, null);
        assert.deepStrictEqual(result.facebookPages, []);
        assert.deepStrictEqual(result.facebookProfileConnection, {
            isConnected: true,
            isExpired: false,
            status: "CONNECTED",
            facebookUserId: "fb_user_123",
            name: "Aria Personal",
            profilePictureUrl: "https://cdn.example.com/aria.jpg",
            disconnectionReason: ""
        });
        assert.strictEqual(result.socialLinks.facebook, "https://facebook.com/manual_profile");
    });

    await t.test("2. Multiple connected Pages return all Pages in facebookPages and deterministic primary in facebookConnection", async () => {
        const userId = new mongoose.Types.ObjectId();
        const mockProfileDoc = {
            user: { _id: userId, name: "Aria", email: "aria@example.com", role: "creator" },
            socialLinks: { facebook: "" },
            facebookSyncVersion: null,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        const expiredSyncTime = new Date("2026-12-01T10:00:00Z");
        const primarySyncTime = new Date("2026-12-06T12:30:00Z");
        const pages = [
            {
                pageId: "page_expired",
                pageName: "Old Expired Page",
                username: "oldpage",
                pageUrl: "https://facebook.com/oldpage",
                status: "EXPIRED",
                followersCount: 100,
                fanCount: 80,
                lastSyncedAt: expiredSyncTime,
                disconnectionReason: "Token expired by user",
                syncVersion: 1
            },
            {
                pageId: "page_primary",
                pageName: "Primary Studio",
                username: "primarystudio",
                pageUrl: "https://facebook.com/primarystudio",
                status: "CONNECTED",
                followersCount: 5200,
                fanCount: 4900,
                lastSyncedAt: primarySyncTime,
                disconnectionReason: "",
                syncVersion: 2
            },
            {
                pageId: "page_secondary",
                pageName: "Secondary Lab",
                username: "secondarylab",
                pageUrl: "https://facebook.com/secondarylab",
                status: "CONNECTED",
                followersCount: 1800,
                fanCount: 1500,
                lastSyncedAt: primarySyncTime,
                disconnectionReason: "",
                syncVersion: 1
            }
        ];

        let capturedFbSelect = "";
        CreatorProfile.findOne = () => ({ populate: async () => mockProfileDoc });
        CreatorProfile.updateOne = async () => ({ modifiedCount: 1 });
        FacebookAccount.find = () => ({
            sort: () => ({
                select: (fields) => {
                    capturedFbSelect = fields;
                    return { lean: async () => pages };
                }
            })
        });
        FacebookProfile.findOne = () => makeChainableFindOne({
            facebookUserId: "fb_user_123",
            name: "Aria Personal",
            status: "CONNECTED"
        });

        const result = await getMyProfileService(userId);

        assert.ok(capturedFbSelect.includes("lastSyncedAt"));
        assert.ok(capturedFbSelect.includes("disconnectionReason"));
        assert.strictEqual(result.facebookPages.length, 3);
        assert.strictEqual(result.facebookPages[0].status, "EXPIRED");
        assert.strictEqual(result.facebookPages[0].isExpired, true);
        assert.strictEqual(result.facebookPages[0].disconnectionReason, "Token expired by user");
        assert.deepStrictEqual(result.facebookPages[0].lastSyncedAt, expiredSyncTime);
        assert.deepStrictEqual(result.facebookPages[1].lastSyncedAt, primarySyncTime);
        assert.strictEqual(result.facebookConnection.pageId, "page_primary");
        assert.strictEqual(result.facebookConnection.isConnected, true);
        assert.strictEqual(result.socialLinks.facebook, "https://facebook.com/primarystudio");
        assert.strictEqual(result.facebookProfileConnection.status, "CONNECTED");
    });

    await t.test("3. Onboarding validation preserves mandatory CONNECTED Facebook Page rule (profile-only rejected, multi-Page with CONNECTED accepted)", async () => {
        const userId = new mongoose.Types.ObjectId();
        const baseProfile = {
            user: userId,
            title: "Lifestyle Creator",
            bio: "Creating daily lifestyle content.",
            category: "Fashion & Luxury",
            keywords: ["fashion", "lifestyle"],
            location: "Mumbai",
            dob: new Date("1998-05-10"),
            gender: "Female",
            languages: ["English", "Hindi"],
            socialLinks: {
                instagram: "https://instagram.com/aria",
                facebook: ""
            },
            isOnboarded: false,
            async save() {
                return this;
            },
            async populate() {
                return this;
            }
        };

        CreatorProfile.findOne = async () => baseProfile;
        InstagramAccount.findOne = () => makeChainableFindOne({
            status: "CONNECTED",
            username: "aria",
            followersCount: 10000,
            engagementRate: 4.2
        });

        // 3a: Profile-only connection must be rejected
        FacebookAccount.find = () => makeChainableFind([]);
        FacebookProfile.findOne = () => makeChainableFindOne({
            facebookUserId: "fb_user_123",
            name: "Aria Personal",
            status: "CONNECTED"
        });

        await assert.rejects(
            () => completeOnboardingService(userId, {}),
            (err) => err.statusCode === 400 && err.message.includes("Facebook")
        );

        // 3b: Multi-Page with at least one CONNECTED Page succeeds
        FacebookAccount.find = () => makeChainableFind([
            { pageId: "p_exp", pageName: "Expired Page", status: "EXPIRED", pageUrl: "https://facebook.com/exp" },
            { pageId: "p_ok", pageName: "Active Page", status: "CONNECTED", pageUrl: "https://facebook.com/activepage" }
        ]);

        const onboarded = await completeOnboardingService(userId, {});
        assert.strictEqual(onboarded.isOnboarded, true);
        assert.strictEqual(onboarded.socialLinks.facebook, "https://facebook.com/activepage");
    });

    await t.test("4. Social link protection: manual facebook URL allowed for profile-only, protected for multi-Page", async () => {
        const userId = new mongoose.Types.ObjectId();
        InstagramAccount.findOne = () => makeChainableFindOne(null);

        // 4a: Profile-only allows manual socialLinks.facebook in updateProfileService and createProfileService
        FacebookAccount.find = () => makeChainableFind([]);
        FacebookProfile.findOne = () => makeChainableFindOne({
            facebookUserId: "fb_user_123",
            name: "Aria Personal",
            status: "CONNECTED"
        });

        let capturedUpdateSet = null;
        CreatorProfile.findOneAndUpdate = (_filter, update) => {
            capturedUpdateSet = update.$set;
            return {
                populate: async () => ({
                    user: { _id: userId, name: "Aria", email: "aria@example.com", role: "creator" },
                    socialLinks: { facebook: capturedUpdateSet["socialLinks.facebook"] },
                    toObject() {
                        return JSON.parse(JSON.stringify(this));
                    }
                })
            };
        };

        await updateProfileService(userId, {
            socialLinks: { facebook: "https://facebook.com/manual_only", twitter: "https://x.com/aria" }
        });
        assert.strictEqual(capturedUpdateSet["socialLinks.facebook"], "https://facebook.com/manual_only");
        assert.strictEqual(capturedUpdateSet["socialLinks.twitter"], "https://x.com/aria");

        CreatorProfile.findOne = async () => null;
        let capturedCreatePayload = null;
        CreatorProfile.create = async (payload) => {
            capturedCreatePayload = payload;
            return {
                ...payload,
                populate: async () => payload
            };
        };
        await createProfileService(userId, {
            socialLinks: { facebook: "https://facebook.com/manual_create" }
        });
        assert.strictEqual(capturedCreatePayload.socialLinks.facebook, "https://facebook.com/manual_create");

        // 4b: Multi-Page blocks manual overwrite of socialLinks.facebook
        FacebookAccount.find = () => makeChainableFind([
            { pageId: "p1", pageName: "Page One", username: "pageone", pageUrl: "https://facebook.com/pageone", status: "CONNECTED" },
            { pageId: "p2", pageName: "Page Two", username: "pagetwo", pageUrl: "https://facebook.com/pagetwo", status: "CONNECTED" }
        ]);

        await updateProfileService(userId, {
            socialLinks: { facebook: "https://facebook.com/spoofed", twitter: "https://x.com/aria" },
            "socialLinks.facebook": "https://facebook.com/spoofed2"
        });
        assert.strictEqual("socialLinks.facebook" in capturedUpdateSet, false);
        assert.strictEqual(capturedUpdateSet["socialLinks.twitter"], "https://x.com/aria");

        await createProfileService(userId, {
            socialLinks: { facebook: "https://facebook.com/spoofed" }
        });
        assert.strictEqual(capturedCreatePayload.socialLinks.facebook, "https://facebook.com/pageone");
    });

    await t.test("5. Disconnecting one Page preserves other connected Pages and updates CreatorProfile.socialLinks.facebook to remaining Page", async () => {
        const userId = new mongoose.Types.ObjectId();
        const pages = [
            { _id: new mongoose.Types.ObjectId(), creator: userId, pageId: "page_1", pageUrl: "https://facebook.com/page1", status: "CONNECTED", syncVersion: 1 },
            { _id: new mongoose.Types.ObjectId(), creator: userId, pageId: "page_2", pageUrl: "https://facebook.com/page2", status: "CONNECTED", syncVersion: 2 }
        ];

        let profileSetUpdate = null;
        FacebookAccount.findOne = (query) => {
            if (query.pageId === "page_1") {
                return pages[0];
            }
            // Remaining connected page lookup after disconnecting page_1
            return {
                sort: async () => pages.find((p) => p.status === "CONNECTED") || null
            };
        };
        FacebookAccount.updateOne = async (filter, update) => {
            const target = pages.find((p) => p._id.equals(filter._id));
            if (target && update.$set) {
                Object.assign(target, update.$set);
            }
            return { modifiedCount: 1 };
        };
        CreatorProfile.updateOne = async (_filter, update) => {
            profileSetUpdate = update.$set;
            return { modifiedCount: 1 };
        };

        const res = await disconnectFacebookAccount(userId, "page_1");

        assert.strictEqual(res.success, true);
        assert.strictEqual(pages[0].status, "DISCONNECTED");
        assert.strictEqual(pages[1].status, "CONNECTED");
        assert.strictEqual(profileSetUpdate["socialLinks.facebook"], "https://facebook.com/page2");
        assert.strictEqual(profileSetUpdate.facebookSyncVersion, 2);
    });

    await t.test("6. Disconnecting Personal Profile leaves connected Page records intact", async () => {
        const userId = new mongoose.Types.ObjectId();
        let profileSaved = false;
        const mockFbProfile = {
            creator: userId,
            facebookUserId: "fb_user_123",
            name: "Aria Personal",
            status: "CONNECTED",
            encryptedUserAccessToken: { iv: "1", content: "2", tag: "3" },
            async save() {
                profileSaved = true;
                return this;
            }
        };
        const connectedPage = {
            pageId: "page_keep",
            pageName: "Keep Page",
            pageUrl: "https://facebook.com/keeppage",
            status: "CONNECTED"
        };

        FacebookProfile.findOne = async () => mockFbProfile;
        const disconnectRes = await disconnectFacebookProfile(userId);

        assert.strictEqual(disconnectRes.success, true);
        assert.strictEqual(profileSaved, true);
        assert.strictEqual(mockFbProfile.status, "DISCONNECTED");
        assert.strictEqual(mockFbProfile.encryptedUserAccessToken, null);

        // Now verify getMyProfileService still returns connected Page while facebookProfileConnection is null
        const mockCreatorProfileDoc = {
            user: { _id: userId, name: "Aria", email: "aria@example.com", role: "creator" },
            socialLinks: { facebook: "https://facebook.com/keeppage" },
            facebookSyncVersion: 1,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };
        CreatorProfile.findOne = () => ({ populate: async () => mockCreatorProfileDoc });
        CreatorProfile.updateOne = async () => ({ modifiedCount: 1 });
        FacebookAccount.find = () => makeChainableFind([connectedPage]);
        FacebookProfile.findOne = () => makeChainableFindOne(mockFbProfile);

        const profileResult = await getMyProfileService(userId);
        assert.strictEqual(profileResult.facebookProfileConnection, null);
        assert.strictEqual(profileResult.facebookPages.length, 1);
        assert.strictEqual(profileResult.facebookConnection.pageId, "page_keep");
        assert.strictEqual(profileResult.facebookConnection.isConnected, true);
    });
});
