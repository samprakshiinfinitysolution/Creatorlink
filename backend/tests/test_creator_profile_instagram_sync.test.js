import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

// Set test environment variables
process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret-32-chars-long";

test("CreatorProfile Instagram Data Sync & Metric Protection Suite", async (t) => {
    const CreatorProfile = (await import("../src/modules/creator/profile/profile.model.js")).default;
    const InstagramAccount = (await import("../src/modules/creator/instagram/instagram.model.js")).default;
    const FacebookAccount = (await import("../src/modules/creator/facebook/facebook.model.js")).default;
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

    // Save originals
    const origCreatorProfileFindOne = CreatorProfile.findOne;
    const origCreatorProfileFindOneAndUpdate = CreatorProfile.findOneAndUpdate;
    const origCreatorProfileUpdateOne = CreatorProfile.updateOne;
    const origCreatorProfileCreate = CreatorProfile.create;
    const origInstagramAccountFindOne = InstagramAccount.findOne;
    const origInstagramAccountExists = InstagramAccount.exists;
    const origFacebookAccountFindOne = FacebookAccount.findOne;
    const origAuthFindByIdAndUpdate = Auth.findByIdAndUpdate;
    const origWorkspaceCount = Workspace.countDocuments;
    const origBookingCount = Booking.countDocuments;
    const origVerificationFindOne = VerificationRequest.findOne;
    const origPortfolioExists = Portfolio.exists;
    const origCreatorServiceExists = CreatorService.exists;

    // Mock countDocuments and verification to avoid DB timeout
    Workspace.countDocuments = async () => 0;
    Booking.countDocuments = async () => 0;
    Auth.findByIdAndUpdate = async () => ({});
    Portfolio.exists = async () => ({ _id: "mock-portfolio" });
    CreatorService.exists = async () => ({ _id: "mock-service" });
    const chainable = {
        populate: () => chainable,
        lean: async () => ({ status: "unsubmitted", user: "mock" })
    };
    VerificationRequest.findOne = () => chainable;
    const origAuthFindById = Auth.findById;
    Auth.findById = () => ({
        select: () => ({
            lean: async () => ({ _id: "mock", role: "creator" })
        })
    });

    t.beforeEach(() => {
        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });
    });

    t.after(() => {
        CreatorProfile.findOne = origCreatorProfileFindOne;
        CreatorProfile.findOneAndUpdate = origCreatorProfileFindOneAndUpdate;
        CreatorProfile.updateOne = origCreatorProfileUpdateOne;
        CreatorProfile.create = origCreatorProfileCreate;
        InstagramAccount.findOne = origInstagramAccountFindOne;
        InstagramAccount.exists = origInstagramAccountExists;
        FacebookAccount.findOne = origFacebookAccountFindOne;
        Auth.findByIdAndUpdate = origAuthFindByIdAndUpdate;
        Auth.findById = origAuthFindById;
        Workspace.countDocuments = origWorkspaceCount;
        Booking.countDocuments = origBookingCount;
        VerificationRequest.findOne = origVerificationFindOne;
        Portfolio.exists = origPortfolioExists;
        CreatorService.exists = origCreatorServiceExists;
    });

    await t.test("Case 1: Connected account with null CreatorProfile metrics returns verified metrics, URL, and triggers DB sync", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let dbUpdatePayload = null;

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            followerCount: null,
            engagementRate: null,
            socialLinks: { instagram: "", twitter: "" },
            instagramSyncVersion: null,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = (query) => {
            assert.strictEqual(query.creator.toString(), testUserId.toString());
            return {
                select: () => ({
                    lean: async () => ({
                        creator: testUserId,
                        status: "CONNECTED",
                        username: "samprakshii_infinity_solution",
                        followersCount: 25,
                        engagementRate: 8,
                        syncVersion: 1
                    })
                })
            };
        };

        CreatorProfile.updateOne = async (filter, update) => {
            assert.strictEqual(filter.user.toString(), testUserId.toString());
            dbUpdatePayload = update.$set;
            return { modifiedCount: 1 };
        };

        const result = await getMyProfileService(testUserId);

        assert.strictEqual(result.followerCount, 25);
        assert.strictEqual(result.engagementRate, 8);
        assert.strictEqual(result.socialLinks.instagram, "https://instagram.com/samprakshii_infinity_solution");
        assert.strictEqual(result.instagramSyncVersion, 1);
        assert.deepStrictEqual(result.instagramConnection, {
            isConnected: true,
            isExpired: false,
            status: "CONNECTED",
            username: "samprakshii_infinity_solution"
        });

        // Verify that self-healing update was dispatched to database
        assert.ok(dbUpdatePayload !== null, "CreatorProfile.updateOne should have been called");
        assert.strictEqual(dbUpdatePayload.followerCount, 25);
        assert.strictEqual(dbUpdatePayload.engagementRate, 8);
        assert.strictEqual(dbUpdatePayload["socialLinks.instagram"], "https://instagram.com/samprakshii_infinity_solution");
        assert.strictEqual(dbUpdatePayload.instagramSyncVersion, 1);
    });

    await t.test("Case 2: Connected account with existing matching metrics preserves metrics without DB write", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let dbUpdateCalled = false;

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            followerCount: 25,
            engagementRate: 8,
            socialLinks: { instagram: "https://instagram.com/samprakshii_infinity_solution" },
            instagramSyncVersion: 1,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "samprakshii_infinity_solution",
                    followersCount: 25,
                    engagementRate: 8,
                    syncVersion: 1
                })
            })
        });

        CreatorProfile.updateOne = async () => {
            dbUpdateCalled = true;
            return { modifiedCount: 0 };
        };

        const result = await getMyProfileService(testUserId);

        assert.strictEqual(result.followerCount, 25);
        assert.strictEqual(result.engagementRate, 8);
        assert.strictEqual(result.socialLinks.instagram, "https://instagram.com/samprakshii_infinity_solution");
        assert.strictEqual(dbUpdateCalled, false, "No database write needed when profile already matches");
    });

    await t.test("Case 3: Expired account (status: 'EXPIRED') does not treat as active connection", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let dbUpdateCalled = false;

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            followerCount: 25,
            engagementRate: 8,
            socialLinks: { instagram: "https://instagram.com/old_username" },
            instagramSyncVersion: 1,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "EXPIRED",
                    username: "old_username",
                    followersCount: 25,
                    engagementRate: 8,
                    syncVersion: 1
                })
            })
        });

        CreatorProfile.updateOne = async () => {
            dbUpdateCalled = true;
            return { modifiedCount: 0 };
        };

        const result = await getMyProfileService(testUserId);

        assert.deepStrictEqual(result.instagramConnection, {
            isConnected: false,
            isExpired: true,
            status: "EXPIRED",
            username: "old_username"
        });
        assert.strictEqual(dbUpdateCalled, false, "Expired connection should not trigger active sync write");
    });

    await t.test("Case 4: Disconnected account returns null instagramConnection", async () => {
        const testUserId = new mongoose.Types.ObjectId();

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            followerCount: null,
            engagementRate: null,
            socialLinks: { instagram: "" },
            instagramSyncVersion: null,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        const result = await getMyProfileService(testUserId);

        assert.strictEqual(result.instagramConnection, null);
    });

    await t.test("Case 5: Creator without Instagram connection returns normal profile with null connection", async () => {
        const testUserId = new mongoose.Types.ObjectId();

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Organic Creator", email: "organic@example.com", role: "creator" },
            followerCount: 500,
            engagementRate: 3.2,
            socialLinks: { instagram: "", twitter: "https://x.com/organic" },
            instagramSyncVersion: null,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        const result = await getMyProfileService(testUserId);

        assert.strictEqual(result.followerCount, 500);
        assert.strictEqual(result.engagementRate, 3.2);
        assert.strictEqual(result.instagramConnection, null);
    });

    await t.test("Case 6: Profile update protects verified Instagram metrics & URL and preserves instagramConnection", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let executedUpdateOps = null;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "samprakshii_infinity_solution",
                    followersCount: 25,
                    engagementRate: 8
                })
            })
        });

        CreatorProfile.findOneAndUpdate = (query, update) => {
            executedUpdateOps = update.$set;
            return {
                populate: async () => ({
                    user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
                    bio: executedUpdateOps.bio,
                    followerCount: 25, // Unchanged
                    engagementRate: 8,  // Unchanged
                    socialLinks: {
                        instagram: "https://instagram.com/samprakshii_infinity_solution",
                        twitter: executedUpdateOps["socialLinks.twitter"] || ""
                    },
                    toObject() {
                        return JSON.parse(JSON.stringify(this));
                    }
                })
            };
        };

        const updatePayload = {
            bio: "Updated bio text",
            followerCount: 999999, // Malicious or manual override attempt
            engagementRate: 99.9,  // Malicious or manual override attempt
            socialLinks: {
                instagram: "",       // Attempt to wipe verified URL
                twitter: "https://x.com/shivani"
            }
        };

        const result = await updateProfileService(testUserId, updatePayload);

        // 1. FollowerCount and engagementRate must NOT have been included in DB update ops
        assert.strictEqual(executedUpdateOps.followerCount, undefined, "followerCount must be stripped when Instagram is linked");
        assert.strictEqual(executedUpdateOps.engagementRate, undefined, "engagementRate must be stripped when Instagram is linked");

        // 2. Empty string instagram URL must NOT wipe the verified Instagram link
        assert.strictEqual(executedUpdateOps["socialLinks.instagram"], undefined, "Empty string Instagram link must not overwrite verified URL");
        assert.strictEqual(executedUpdateOps["socialLinks.twitter"], "https://x.com/shivani");

        // 3. Returned result must preserve instagramConnection
        assert.deepStrictEqual(result.instagramConnection, {
            isConnected: true,
            isExpired: false,
            status: "CONNECTED",
            username: "samprakshii_infinity_solution"
        });
        assert.strictEqual(result.followerCount, 25);
        assert.strictEqual(result.engagementRate, 8);
    });

    await t.test("Case 7: Connected creator submitting arbitrary fake Instagram URL cannot overwrite verified URL", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let executedUpdateOps = null;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "samprakshii_infinity_solution",
                    followersCount: 25,
                    engagementRate: 8
                })
            })
        });

        CreatorProfile.findOneAndUpdate = (query, update) => {
            executedUpdateOps = update.$set;
            return {
                populate: async () => ({
                    user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
                    followerCount: 25, // Preserved in DB
                    engagementRate: 8,  // Preserved in DB
                    socialLinks: {
                        instagram: "https://instagram.com/samprakshii_infinity_solution", // Preserved in DB
                        twitter: executedUpdateOps["socialLinks.twitter"] || ""
                    },
                    toObject() {
                        return JSON.parse(JSON.stringify(this));
                    }
                })
            };
        };

        const updatePayload = {
            followerCount: 999999,
            engagementRate: 99.9,
            socialLinks: {
                instagram: "https://instagram.com/fake_account",
                twitter: "https://x.com/creator"
            }
        };

        const result = await updateProfileService(testUserId, updatePayload);

        // Verify: Follower count is not overwritten
        assert.strictEqual(executedUpdateOps.followerCount, undefined, "followerCount must not be included in update ops");
        assert.strictEqual(result.followerCount, 25, "Follower count must not be overwritten");

        // Verify: Engagement rate is not overwritten
        assert.strictEqual(executedUpdateOps.engagementRate, undefined, "engagementRate must not be included in update ops");
        assert.strictEqual(result.engagementRate, 8, "Engagement rate must not be overwritten");

        // Verify: Instagram URL is not overwritten
        assert.strictEqual(executedUpdateOps["socialLinks.instagram"], undefined, "socialLinks.instagram must not be included in update ops");
        assert.strictEqual(result.socialLinks.instagram, "https://instagram.com/samprakshii_infinity_solution", "Instagram URL must not be overwritten");

        // Verify: Twitter URL is successfully updated
        assert.strictEqual(executedUpdateOps["socialLinks.twitter"], "https://x.com/creator", "socialLinks.twitter must be updated in ops");
        assert.strictEqual(result.socialLinks.twitter, "https://x.com/creator", "Twitter URL must be successfully updated");
    });

    await t.test("Case 8: Connected account with incorrect non-empty Instagram URL updates response, syncs to DB, and preserves other social links", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let dbUpdatePayload = null;

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            followerCount: 25,
            engagementRate: 8,
            socialLinks: {
                instagram: "https://instagram.com/wrong_or_stale_handle",
                twitter: "https://x.com/creator",
                youtube: "https://youtube.com/@creator"
            },
            instagramSyncVersion: 1,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "samprakshii_infinity_solution",
                    followersCount: 25,
                    engagementRate: 8,
                    syncVersion: 1
                })
            })
        });

        CreatorProfile.updateOne = async (filter, update) => {
            assert.strictEqual(filter.user.toString(), testUserId.toString());
            dbUpdatePayload = update.$set;
            return { modifiedCount: 1 };
        };

        const result = await getMyProfileService(testUserId);

        // Verify: Instagram URL is corrected to the verified username
        assert.strictEqual(result.socialLinks.instagram, "https://instagram.com/samprakshii_infinity_solution");
        // Verify: Other social links are not overwritten
        assert.strictEqual(result.socialLinks.twitter, "https://x.com/creator");
        assert.strictEqual(result.socialLinks.youtube, "https://youtube.com/@creator");

        // Verify: MongoDB sync payload contains the corrected Instagram URL and does not overwrite other links
        assert.ok(dbUpdatePayload !== null, "CreatorProfile.updateOne should have been called");
        assert.strictEqual(dbUpdatePayload["socialLinks.instagram"], "https://instagram.com/samprakshii_infinity_solution");
        assert.strictEqual(dbUpdatePayload["socialLinks.twitter"], undefined);
        assert.strictEqual(dbUpdatePayload["socialLinks.youtube"], undefined);
    });

    await t.test("Case 9: Connected account with updated Instagram username updates response, syncs to DB, and preserves other social links", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let dbUpdatePayload = null;

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            followerCount: 25,
            engagementRate: 8,
            socialLinks: {
                instagram: "https://instagram.com/previous_username",
                facebook: "https://facebook.com/creator"
            },
            instagramSyncVersion: 1,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "new_verified_username",
                    followersCount: 25,
                    engagementRate: 8,
                    syncVersion: 2
                })
            })
        });

        CreatorProfile.updateOne = async (filter, update) => {
            assert.strictEqual(filter.user.toString(), testUserId.toString());
            dbUpdatePayload = update.$set;
            return { modifiedCount: 1 };
        };

        const result = await getMyProfileService(testUserId);

        // Verify: Instagram URL is updated to the new verified username
        assert.strictEqual(result.socialLinks.instagram, "https://instagram.com/new_verified_username");
        // Verify: Other social links are preserved
        assert.strictEqual(result.socialLinks.facebook, "https://facebook.com/creator");

        // Verify: MongoDB sync payload contains the new Instagram URL and syncVersion
        assert.ok(dbUpdatePayload !== null, "CreatorProfile.updateOne should have been called");
        assert.strictEqual(dbUpdatePayload["socialLinks.instagram"], "https://instagram.com/new_verified_username");
        assert.strictEqual(dbUpdatePayload.instagramSyncVersion, 2);
    });

    await t.test("Case 10: Connected Facebook Page syncs verified pageUrl, attaches safe facebookConnection, and preserves unrelated links", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let fbDbUpdatePayload = null;

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            socialLinks: {
                instagram: "https://instagram.com/manual_ig",
                facebook: "https://facebook.com/outdated_page",
                twitter: "https://x.com/creator"
            },
            facebookSyncVersion: 1,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        FacebookAccount.findOne = (query) => {
            assert.strictEqual(query.creator.toString(), testUserId.toString());
            return {
                select: () => ({
                    lean: async () => ({
                        creator: testUserId,
                        status: "CONNECTED",
                        pageId: "99887766",
                        pageName: "Shivani Studio",
                        username: "shivanistudio",
                        pageUrl: "https://www.facebook.com/shivanistudio",
                        syncVersion: 3,
                        pageAccessToken: "SECRET_FB_TOKEN",
                        accessToken: "SECRET_USER_TOKEN"
                    })
                })
            };
        };

        CreatorProfile.updateOne = async (_filter, update) => {
            fbDbUpdatePayload = update.$set;
            return { modifiedCount: 1 };
        };

        const result = await getMyProfileService(testUserId);

        assert.strictEqual(result.socialLinks.facebook, "https://www.facebook.com/shivanistudio");
        assert.strictEqual(result.socialLinks.instagram, "https://instagram.com/manual_ig");
        assert.strictEqual(result.socialLinks.twitter, "https://x.com/creator");
        assert.deepStrictEqual(result.facebookConnection, {
            isConnected: true,
            isExpired: false,
            status: "CONNECTED",
            pageId: "99887766",
            pageName: "Shivani Studio",
            username: "shivanistudio",
            pageUrl: "https://www.facebook.com/shivanistudio"
        });
        assert.strictEqual("pageAccessToken" in result.facebookConnection, false);
        assert.strictEqual("accessToken" in result.facebookConnection, false);
        assert.strictEqual(fbDbUpdatePayload["socialLinks.facebook"], "https://www.facebook.com/shivanistudio");
        assert.strictEqual(fbDbUpdatePayload.facebookSyncVersion, 3);
    });

    await t.test("Case 11: Expired Instagram and Facebook accounts attach EXPIRED connection objects without exposing tokens", async () => {
        const testUserId = new mongoose.Types.ObjectId();

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            followerCount: 1500,
            engagementRate: 4.5,
            socialLinks: {
                instagram: "https://instagram.com/verified_ig",
                facebook: "https://facebook.com/verified_fb"
            },
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "EXPIRED",
                    username: "verified_ig",
                    followersCount: 1500,
                    engagementRate: 4.5,
                    accessToken: "SECRET_IG_TOKEN"
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "EXPIRED",
                    pageId: "123456",
                    pageName: "Verified Page",
                    username: "verified_fb",
                    pageUrl: "https://facebook.com/verified_fb",
                    pageAccessToken: "SECRET_FB_TOKEN"
                })
            })
        });

        const result = await getMyProfileService(testUserId);

        assert.strictEqual(result.instagramConnection.status, "EXPIRED");
        assert.strictEqual(result.instagramConnection.isExpired, true);
        assert.strictEqual(result.instagramConnection.isConnected, false);
        assert.strictEqual("accessToken" in result.instagramConnection, false);

        assert.strictEqual(result.facebookConnection.status, "EXPIRED");
        assert.strictEqual(result.facebookConnection.isExpired, true);
        assert.strictEqual(result.facebookConnection.isConnected, false);
        assert.strictEqual(result.facebookConnection.pageUrl, "https://facebook.com/verified_fb");
        assert.strictEqual("pageAccessToken" in result.facebookConnection, false);
    });

    await t.test("Case 12: Orphaned facebookSyncVersion cleans stale Facebook URL while preserving unlinked manual URLs", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let cleanupPayload = null;

        const mockProfileDoc = {
            user: { _id: testUserId, name: "Shivani Pawar", email: "shivani@example.com", role: "creator" },
            socialLinks: {
                facebook: "https://facebook.com/old_synced_page",
                twitter: "https://x.com/creator"
            },
            facebookSyncVersion: 2,
            toObject() {
                return JSON.parse(JSON.stringify(this));
            }
        };

        CreatorProfile.findOne = () => ({
            populate: async () => mockProfileDoc
        });

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        CreatorProfile.updateOne = async (_filter, update) => {
            cleanupPayload = update.$set;
            return { modifiedCount: 1 };
        };

        const result = await getMyProfileService(testUserId);

        assert.strictEqual(result.facebookConnection, null);
        assert.strictEqual(result.socialLinks.facebook, "");
        assert.strictEqual(result.socialLinks.twitter, "https://x.com/creator");
        assert.strictEqual(result.facebookSyncVersion, null);
        assert.deepStrictEqual(cleanupPayload, {
            "socialLinks.facebook": "",
            facebookSyncVersion: null
        });
    });

    await t.test("Case 13: updateProfileService strips both nested & dot-notation IG/FB URL overwrites when CONNECTED and preserves unrelated socialLinks", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let capturedUpdate = null;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "verified_ig",
                    followersCount: 5000,
                    engagementRate: 3.5
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    pageId: "777",
                    pageName: "Verified FB",
                    username: "verified_fb",
                    pageUrl: "https://facebook.com/verified_fb"
                })
            })
        });

        CreatorProfile.findOneAndUpdate = (_filter, update) => {
            capturedUpdate = update.$set;
            return {
                populate: async () => ({
                    toObject: () => ({
                        user: { _id: testUserId, name: "Shivani", email: "s@example.com", role: "creator" },
                        title: "Creator",
                        socialLinks: {
                            instagram: "https://instagram.com/verified_ig",
                            facebook: "https://facebook.com/verified_fb",
                            twitter: "https://x.com/updated",
                            youtube: "https://youtube.com/@updated"
                        }
                    })
                })
            };
        };

        const clientPayload = {
            title: "Updated Headline",
            socialLinks: {
                instagram: "https://instagram.com/spoofed",
                facebook: "",
                twitter: "https://x.com/updated",
                youtube: "https://youtube.com/@updated"
            },
            "socialLinks.instagram": "https://instagram.com/dot_spoofed",
            "socialLinks.facebook": "https://facebook.com/dot_spoofed"
        };

        const result = await updateProfileService(testUserId, clientPayload);

        assert.strictEqual(capturedUpdate.title, "Updated Headline");
        assert.strictEqual(capturedUpdate["socialLinks.instagram"], undefined);
        assert.strictEqual(capturedUpdate["socialLinks.facebook"], undefined);
        assert.strictEqual(capturedUpdate["socialLinks.twitter"], "https://x.com/updated");
        assert.strictEqual(capturedUpdate["socialLinks.youtube"], "https://youtube.com/@updated");
        assert.strictEqual(clientPayload.socialLinks.instagram, "https://instagram.com/spoofed");
        assert.strictEqual(result.instagramConnection.status, "CONNECTED");
        assert.strictEqual(result.facebookConnection.status, "CONNECTED");
    });

    await t.test("Case 14: updateProfileService protects IG & FB URLs even when account status is EXPIRED", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let capturedUpdate = null;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "EXPIRED",
                    username: "expired_ig",
                    followersCount: 1000,
                    engagementRate: 2.1
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "EXPIRED",
                    pageId: "888",
                    pageName: "Expired Page",
                    username: "expired_fb",
                    pageUrl: "https://facebook.com/expired_fb"
                })
            })
        });

        CreatorProfile.findOneAndUpdate = (_filter, update) => {
            capturedUpdate = update.$set;
            return {
                populate: async () => ({
                    toObject: () => ({
                        user: { _id: testUserId, name: "Shivani", email: "s@example.com", role: "creator" },
                        socialLinks: {
                            instagram: "https://instagram.com/expired_ig",
                            facebook: "https://facebook.com/expired_fb",
                            tiktok: "https://tiktok.com/@creator"
                        }
                    })
                })
            };
        };

        const result = await updateProfileService(testUserId, {
            socialLinks: {
                instagram: "",
                facebook: "https://facebook.com/hijacked",
                tiktok: "https://tiktok.com/@creator"
            },
            "socialLinks.facebook": ""
        });

        assert.strictEqual(capturedUpdate["socialLinks.instagram"], undefined);
        assert.strictEqual(capturedUpdate["socialLinks.facebook"], undefined);
        assert.strictEqual(capturedUpdate["socialLinks.tiktok"], "https://tiktok.com/@creator");
        assert.strictEqual(result.instagramConnection.isExpired, true);
        assert.strictEqual(result.facebookConnection.isExpired, true);
    });

    await t.test("Case 15: updateProfileService allows manual IG & FB URL editing and clearing when DISCONNECTED", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let capturedUpdate = null;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        CreatorProfile.findOneAndUpdate = (_filter, update) => {
            capturedUpdate = update.$set;
            return {
                populate: async () => ({
                    toObject: () => ({
                        user: { _id: testUserId, name: "Shivani", email: "s@example.com", role: "creator" },
                        socialLinks: {
                            instagram: "https://instagram.com/manual_handle",
                            facebook: "https://facebook.com/manual_page"
                        }
                    })
                })
            };
        };

        const result = await updateProfileService(testUserId, {
            socialLinks: {
                instagram: "https://instagram.com/manual_handle",
                facebook: "https://facebook.com/manual_page"
            }
        });

        assert.strictEqual(capturedUpdate["socialLinks.instagram"], "https://instagram.com/manual_handle");
        assert.strictEqual(capturedUpdate["socialLinks.facebook"], "https://facebook.com/manual_page");
        assert.strictEqual(result.instagramConnection, null);
        assert.strictEqual(result.facebookConnection, null);
    });

    await t.test("Case 16: createProfileService enforces verified IG & FB URLs when linked and preserves manual links", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let createdDocPayload = null;

        CreatorProfile.findOne = async () => null;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "verified_creator",
                    followersCount: 12000,
                    engagementRate: 5.2
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "EXPIRED",
                    pageId: "321",
                    pageName: "Creator Page",
                    username: "creatorpage",
                    pageUrl: "https://facebook.com/creatorpage"
                })
            })
        });

        CreatorProfile.create = async (payload) => {
            createdDocPayload = payload;
            return {
                ...payload,
                populate: async () => payload
            };
        };

        await createProfileService(testUserId, {
            title: "Lifestyle Creator",
            followerCount: 999999,
            socialLinks: {
                instagram: "https://instagram.com/fake",
                facebook: "https://facebook.com/fake",
                youtube: "https://youtube.com/@creator"
            },
            "socialLinks.facebook": "https://facebook.com/dot_fake"
        });

        assert.strictEqual(createdDocPayload.followerCount, 12000);
        assert.strictEqual(createdDocPayload.engagementRate, 5.2);
        assert.strictEqual(createdDocPayload.socialLinks.instagram, "https://instagram.com/verified_creator");
        assert.strictEqual(createdDocPayload.socialLinks.facebook, "https://facebook.com/creatorpage");
        assert.strictEqual(createdDocPayload.socialLinks.youtube, "https://youtube.com/@creator");
        assert.strictEqual(createdDocPayload["socialLinks.facebook"], undefined);
    });

    await t.test("Case 17: completeOnboardingService protects linked IG & FB URLs on existing profile when both are CONNECTED", async () => {
        const testUserId = new mongoose.Types.ObjectId();

        const mockExistingProfile = {
            user: testUserId,
            title: "Fashion Creator",
            bio: "Bio",
            category: "Fashion",
            keywords: ["style"],
            location: "Mumbai",
            dob: new Date("1998-01-01"),
            gender: "female",
            languages: ["English"],
            socialLinks: {
                instagram: "https://instagram.com/old_value",
                facebook: "https://facebook.com/old_value",
                website: "https://creator.dev"
            },
            save: async () => mockExistingProfile,
            populate: async () => mockExistingProfile
        };

        CreatorProfile.findOne = async () => mockExistingProfile;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "verified_ig_onboard",
                    followersCount: 4000,
                    engagementRate: 4.1
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    pageId: "9988",
                    pageName: "Fashion Studio",
                    username: "fashionstudio",
                    pageUrl: "https://facebook.com/fashionstudio"
                })
            })
        });

        await completeOnboardingService(testUserId, {
            socialLinks: {
                instagram: "https://instagram.com/client_attempt",
                facebook: "https://facebook.com/manual_onboard_fb",
                twitter: "https://x.com/onboard"
            }
        });

        assert.strictEqual(mockExistingProfile.socialLinks.instagram, "https://instagram.com/verified_ig_onboard");
        assert.strictEqual(mockExistingProfile.socialLinks.facebook, "https://facebook.com/fashionstudio");
        assert.strictEqual(mockExistingProfile.socialLinks.website, "https://creator.dev");
        assert.strictEqual(mockExistingProfile.socialLinks.twitter, "https://x.com/onboard");
        assert.strictEqual(mockExistingProfile.isOnboarded, true);
    });

    await t.test("Case 18: completeOnboardingService new-profile path enforces verified IG & FB URLs when both are CONNECTED", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let createdPayload = null;

        CreatorProfile.findOne = async () => null;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "connected_onboard_ig",
                    followersCount: 850,
                    engagementRate: 3.2
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    pageId: "654",
                    pageName: "Onboard Studio",
                    username: "onboardstudio",
                    pageUrl: "https://facebook.com/onboardstudio"
                })
            })
        });

        CreatorProfile.create = async (payload) => {
            createdPayload = {
                ...payload,
                save: async () => createdPayload,
                populate: async () => createdPayload
            };
            return createdPayload;
        };

        await completeOnboardingService(testUserId, {
            title: "Tech Reviewer",
            bio: "Reviews",
            category: "Tech",
            keywords: ["gadgets"],
            location: "Pune",
            dob: "1997-05-15",
            gender: "male",
            languages: ["English"],
            socialLinks: {
                instagram: "https://instagram.com/spoof_onboard",
                facebook: "",
                youtube: "https://youtube.com/@tech"
            }
        });

        assert.strictEqual(createdPayload.socialLinks.instagram, "https://instagram.com/connected_onboard_ig");
        assert.strictEqual(createdPayload.socialLinks.facebook, "https://facebook.com/onboardstudio");
        assert.strictEqual(createdPayload.socialLinks.youtube, "https://youtube.com/@tech");
        assert.strictEqual(createdPayload.isOnboarded, true);
    });

    await t.test("Case 19: completeOnboardingService rejects when Instagram is CONNECTED but Facebook is disconnected/missing", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let saveCalled = false;

        const mockExistingProfile = {
            user: testUserId,
            title: "Fashion Creator",
            bio: "Bio",
            category: "Fashion",
            keywords: ["style"],
            location: "Mumbai",
            dob: new Date("1998-01-01"),
            gender: "female",
            languages: ["English"],
            socialLinks: {
                instagram: "https://instagram.com/verified_ig",
                facebook: "https://facebook.com/manual_only"
            },
            isOnboarded: false,
            save: async () => {
                saveCalled = true;
                return mockExistingProfile;
            },
            populate: async () => mockExistingProfile
        };

        CreatorProfile.findOne = async () => mockExistingProfile;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "verified_ig"
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        await assert.rejects(
            () => completeOnboardingService(testUserId, {}),
            (err) => {
                assert.strictEqual(err.statusCode, 400);
                assert.ok(err.message.toLowerCase().includes("facebook"));
                return true;
            }
        );

        assert.strictEqual(saveCalled, false);
        assert.strictEqual(mockExistingProfile.isOnboarded, false);
    });

    await t.test("Case 20: completeOnboardingService rejects when Facebook is CONNECTED but Instagram is disconnected/missing", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let saveCalled = false;

        const mockExistingProfile = {
            user: testUserId,
            title: "Fashion Creator",
            bio: "Bio",
            category: "Fashion",
            keywords: ["style"],
            location: "Mumbai",
            dob: new Date("1998-01-01"),
            gender: "female",
            languages: ["English"],
            socialLinks: {
                facebook: "https://facebook.com/onboardstudio"
            },
            isOnboarded: false,
            save: async () => {
                saveCalled = true;
                return mockExistingProfile;
            },
            populate: async () => mockExistingProfile
        };

        CreatorProfile.findOne = async () => mockExistingProfile;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => null
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    pageId: "654",
                    pageName: "Onboard Studio",
                    username: "onboardstudio",
                    pageUrl: "https://facebook.com/onboardstudio"
                })
            })
        });

        await assert.rejects(
            () => completeOnboardingService(testUserId, {}),
            (err) => {
                assert.strictEqual(err.statusCode, 400);
                assert.ok(err.message.toLowerCase().includes("instagram"));
                return true;
            }
        );

        assert.strictEqual(saveCalled, false);
        assert.strictEqual(mockExistingProfile.isOnboarded, false);
    });

    await t.test("Case 21: completeOnboardingService rejects when Facebook account is EXPIRED", async () => {
        const testUserId = new mongoose.Types.ObjectId();
        let saveCalled = false;

        const mockExistingProfile = {
            user: testUserId,
            title: "Fashion Creator",
            bio: "Bio",
            category: "Fashion",
            keywords: ["style"],
            location: "Mumbai",
            dob: new Date("1998-01-01"),
            gender: "female",
            languages: ["English"],
            socialLinks: {
                instagram: "https://instagram.com/verified_ig",
                facebook: "https://facebook.com/expired_page"
            },
            isOnboarded: false,
            save: async () => {
                saveCalled = true;
                return mockExistingProfile;
            },
            populate: async () => mockExistingProfile
        };

        CreatorProfile.findOne = async () => mockExistingProfile;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "verified_ig"
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "EXPIRED",
                    pageId: "654",
                    pageName: "Expired Studio",
                    pageUrl: "https://facebook.com/expired_page"
                })
            })
        });

        await assert.rejects(
            () => completeOnboardingService(testUserId, {}),
            (err) => {
                assert.strictEqual(err.statusCode, 400);
                assert.ok(err.message.toLowerCase().includes("expired"));
                return true;
            }
        );

        assert.strictEqual(saveCalled, false);
        assert.strictEqual(mockExistingProfile.isOnboarded, false);
    });

    await t.test("Case 22: completeOnboardingService rejects invalid Facebook record missing pageId", async () => {
        const testUserId = new mongoose.Types.ObjectId();

        const mockExistingProfile = {
            user: testUserId,
            title: "Fashion Creator",
            bio: "Bio",
            category: "Fashion",
            keywords: ["style"],
            location: "Mumbai",
            dob: new Date("1998-01-01"),
            gender: "female",
            languages: ["English"],
            socialLinks: {
                instagram: "https://instagram.com/verified_ig"
            },
            isOnboarded: false,
            save: async () => mockExistingProfile,
            populate: async () => mockExistingProfile
        };

        CreatorProfile.findOne = async () => mockExistingProfile;

        InstagramAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    username: "verified_ig"
                })
            })
        });

        FacebookAccount.findOne = () => ({
            select: () => ({
                lean: async () => ({
                    creator: testUserId,
                    status: "CONNECTED",
                    pageId: ""
                })
            })
        });

        await assert.rejects(
            () => completeOnboardingService(testUserId, {}),
            (err) => {
                assert.strictEqual(err.statusCode, 400);
                assert.ok(err.message.toLowerCase().includes("facebook"));
                return true;
            }
        );

        assert.strictEqual(mockExistingProfile.isOnboarded, false);
    });
});
