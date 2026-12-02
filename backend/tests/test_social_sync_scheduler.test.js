import test from "node:test";
import assert from "node:assert/strict";

process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test-secret-key-at-least-32-chars-long-12345";
process.env.TOKEN_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

const {
    runSocialSyncJob,
    DEFAULT_STALE_THRESHOLD_HOURS,
    DEFAULT_BATCH_LIMIT,
    DEFAULT_DELAY_MS
} = await import("../src/modules/creator/socialSync/socialSyncScheduler.service.js");
const {
    SocialSyncLock,
    DEFAULT_JOB_NAME,
    DEFAULT_LEASE_DURATION_MS
} = await import("../src/modules/creator/socialSync/socialSyncLock.model.js");
const InstagramAccount = (await import("../src/modules/creator/instagram/instagram.model.js")).default;
const FacebookAccount = (await import("../src/modules/creator/facebook/facebook.model.js")).default;
const CreatorProfile = (await import("../src/modules/creator/profile/profile.model.js")).default;
const { encryptToken } = await import("../src/utils/helpers/encryption.helper.js");

test("Step 6: Common Social Media Auto-Sync Scheduler Suite", async (t) => {
    const origLockFindOneAndUpdate = SocialSyncLock.findOneAndUpdate;
    const origIgFind = InstagramAccount.find;
    const origIgFindOne = InstagramAccount.findOne;
    const origIgFindOneAndUpdate = InstagramAccount.findOneAndUpdate;
    const origIgUpdateOne = InstagramAccount.updateOne;
    const origFbFind = FacebookAccount.find;
    const origFbFindOne = FacebookAccount.findOne;
    const origFbUpdateOne = FacebookAccount.updateOne;
    const origProfileFindOneAndUpdate = CreatorProfile.findOneAndUpdate;
    const origProfileExists = CreatorProfile.exists;
    const origProfileUpdateOne = CreatorProfile.updateOne;
    const origFetch = global.fetch;

    t.afterEach(() => {
        SocialSyncLock.findOneAndUpdate = origLockFindOneAndUpdate;
        InstagramAccount.find = origIgFind;
        InstagramAccount.findOne = origIgFindOne;
        InstagramAccount.findOneAndUpdate = origIgFindOneAndUpdate;
        InstagramAccount.updateOne = origIgUpdateOne;
        FacebookAccount.find = origFbFind;
        FacebookAccount.findOne = origFbFindOne;
        FacebookAccount.updateOne = origFbUpdateOne;
        CreatorProfile.findOneAndUpdate = origProfileFindOneAndUpdate;
        CreatorProfile.exists = origProfileExists;
        CreatorProfile.updateOne = origProfileUpdateOne;
        global.fetch = origFetch;
        delete process.env.SOCIAL_SYNC_STALE_HOURS;
        delete process.env.SOCIAL_SYNC_BATCH_LIMIT;
        delete process.env.SOCIAL_SYNC_DELAY_MS;
        delete process.env.SOCIAL_SYNC_LEASE_MS;
    });

    await t.test("1. Lock acquired, defaults verified, and Instagram + Facebook run sequentially", async () => {
        assert.strictEqual(DEFAULT_STALE_THRESHOLD_HOURS, 24);
        assert.strictEqual(DEFAULT_BATCH_LIMIT, 50);
        assert.strictEqual(DEFAULT_DELAY_MS, 500);
        assert.strictEqual(DEFAULT_LEASE_DURATION_MS, 15 * 60 * 1000);

        const callOrder = [];
        let capturedIgOpts = null;
        let capturedFbOpts = null;
        let releasedWithStats = null;

        const result = await runSocialSyncJob({
            ownerId: "scheduler-test-1",
            _deps: {
                acquireLock: async (args) => {
                    callOrder.push("acquire");
                    assert.strictEqual(args.jobName, DEFAULT_JOB_NAME);
                    assert.strictEqual(args.ownerId, "scheduler-test-1");
                    assert.strictEqual(args.leaseDurationMs, DEFAULT_LEASE_DURATION_MS);
                    return { acquired: true, ownerId: args.ownerId };
                },
                renewLock: async () => ({ renewed: true }),
                releaseLock: async (args) => {
                    callOrder.push("release");
                    releasedWithStats = args.lastRunStats;
                    return { released: true };
                },
                syncInstagram: async (opts) => {
                    callOrder.push("instagram");
                    capturedIgOpts = opts;
                    return { total: 3, synced: 3, failed: 0, skipped: 0, rateLimited: false };
                },
                syncFacebook: async (opts) => {
                    callOrder.push("facebook");
                    capturedFbOpts = opts;
                    return { total: 2, synced: 2, failed: 0, skipped: 0, rateLimited: false };
                }
            }
        });

        assert.deepStrictEqual(callOrder, ["acquire", "instagram", "facebook", "release"]);
        assert.strictEqual(capturedIgOpts.staleThresholdHours, 24);
        assert.strictEqual(capturedIgOpts.batchLimit, 50);
        assert.strictEqual(capturedIgOpts.delayMs, 500);
        assert.strictEqual(capturedFbOpts.staleThresholdHours, 24);
        assert.strictEqual(capturedFbOpts.batchLimit, 50);
        assert.strictEqual(capturedFbOpts.delayMs, 500);

        assert.strictEqual(result.executed, true);
        assert.strictEqual(result.skippedDueToLock, false);
        assert.strictEqual(result.lockReleased, true);
        assert.deepStrictEqual(result.instagram, { total: 3, synced: 3, failed: 0, skipped: 0, rateLimited: false });
        assert.deepStrictEqual(result.facebook, { total: 2, synced: 2, failed: 0, skipped: 0, rateLimited: false });
        assert.strictEqual(releasedWithStats.instagram.synced, 3);
        assert.strictEqual(releasedWithStats.facebook.synced, 2);
    });

    await t.test("2. Lock unavailable safely skips execution without running IG or FB", async () => {
        let igCalled = false;
        let fbCalled = false;
        let releaseCalled = false;

        const result = await runSocialSyncJob({
            ownerId: "scheduler-test-2",
            _deps: {
                acquireLock: async () => ({ acquired: false, reason: "lock_held" }),
                releaseLock: async () => {
                    releaseCalled = true;
                    return { released: true };
                },
                syncInstagram: async () => {
                    igCalled = true;
                    return {};
                },
                syncFacebook: async () => {
                    fbCalled = true;
                    return {};
                }
            }
        });

        assert.strictEqual(result.executed, false);
        assert.strictEqual(result.skippedDueToLock, true);
        assert.strictEqual(result.lockReleased, false);
        assert.strictEqual(result.instagram, null);
        assert.strictEqual(result.facebook, null);
        assert.strictEqual(igCalled, false);
        assert.strictEqual(fbCalled, false);
        assert.strictEqual(releaseCalled, false);
    });

    await t.test("3. Unexpected Instagram failure does not prevent Facebook and still releases lock with redacted error", async () => {
        let fbRan = false;
        let releasedStats = null;

        const result = await runSocialSyncJob({
            ownerId: "scheduler-test-3",
            _deps: {
                acquireLock: async () => ({ acquired: true }),
                renewLock: async () => ({ renewed: true }),
                releaseLock: async (args) => {
                    releasedStats = args.lastRunStats;
                    return { released: true };
                },
                syncInstagram: async () => {
                    throw new Error("DB failure with Bearer EAAG_SECRET_TOKEN_12345");
                },
                syncFacebook: async () => {
                    fbRan = true;
                    return { total: 1, synced: 1, failed: 0, skipped: 0, rateLimited: false };
                }
            }
        });

        assert.strictEqual(fbRan, true);
        assert.strictEqual(result.lockReleased, true);
        assert.strictEqual(result.facebook.synced, 1);
        assert.ok(result.instagram.error.includes("[REDACTED"));
        assert.strictEqual(result.instagram.error.includes("EAAG_SECRET_TOKEN_12345"), false);
        assert.strictEqual(releasedStats.instagram.error.includes("EAAG_SECRET_TOKEN_12345"), false);
    });

    await t.test("4. Unexpected Facebook failure is handled safely and lock is released", async () => {
        let lockReleased = false;

        const result = await runSocialSyncJob({
            ownerId: "scheduler-test-4",
            _deps: {
                acquireLock: async () => ({ acquired: true }),
                renewLock: async () => ({ renewed: true }),
                releaseLock: async () => {
                    lockReleased = true;
                    return { released: true };
                },
                syncInstagram: async () => ({ total: 2, synced: 2, failed: 0, skipped: 0, rateLimited: false }),
                syncFacebook: async () => {
                    throw new Error("Facebook query failure EAAB_TOP_SECRET_99999");
                }
            }
        });

        assert.strictEqual(lockReleased, true);
        assert.strictEqual(result.lockReleased, true);
        assert.strictEqual(result.instagram.synced, 2);
        assert.ok(result.facebook.error.includes("[REDACTED_TOKEN]"));
        assert.strictEqual(result.facebook.error.includes("EAAB_TOP_SECRET_99999"), false);
    });

    await t.test("5. Periodic lease renewal triggers during batch processing", async () => {
        let renewCount = 0;

        const result = await runSocialSyncJob({
            ownerId: "scheduler-test-5",
            renewEveryAccounts: 2,
            _deps: {
                acquireLock: async () => ({ acquired: true }),
                renewLock: async (args) => {
                    renewCount += 1;
                    assert.strictEqual(args.ownerId, "scheduler-test-5");
                    return { renewed: true };
                },
                releaseLock: async () => ({ released: true }),
                syncInstagram: async ({ onAccountProcessed }) => {
                    await onAccountProcessed();
                    await onAccountProcessed(); // Triggers 1st renewal
                    await onAccountProcessed();
                    return { total: 3, synced: 3, failed: 0, skipped: 0, rateLimited: false };
                },
                syncFacebook: async ({ onAccountProcessed }) => {
                    await onAccountProcessed(); // Triggers 2nd renewal (counter reached 2)
                    return { total: 1, synced: 1, failed: 0, skipped: 0, rateLimited: false };
                }
            }
        });

        assert.strictEqual(renewCount, 2);
        assert.strictEqual(result.lockReleased, true);
    });

    await t.test("6. Importing runSocialSyncScheduler.js in tests does not auto-execute main()", async () => {
        const mod = await import("../src/scripts/runSocialSyncScheduler.js");
        assert.strictEqual(typeof mod.default, "function");
    });

    await t.test("7. Env configuration validation falls back safely on invalid values", async () => {
        process.env.SOCIAL_SYNC_STALE_HOURS = "-5";
        process.env.SOCIAL_SYNC_BATCH_LIMIT = "not-a-number";
        process.env.SOCIAL_SYNC_DELAY_MS = "100";

        let igOpts = null;
        await runSocialSyncJob({
            ownerId: "scheduler-test-env",
            _deps: {
                acquireLock: async () => ({ acquired: true }),
                releaseLock: async () => ({ released: true }),
                syncInstagram: async (opts) => {
                    igOpts = opts;
                    return { total: 0, synced: 0, failed: 0, skipped: 0, rateLimited: false };
                },
                syncFacebook: async () => ({ total: 0, synced: 0, failed: 0, skipped: 0, rateLimited: false })
            }
        });

        assert.strictEqual(igOpts.staleThresholdHours, 24);
        assert.strictEqual(igOpts.batchLimit, 50);
        assert.strictEqual(igOpts.delayMs, 100);
    });

    await t.test("8. End-to-end integration with real SocialSyncLock, syncStaleInstagramAccounts, and syncStaleFacebookAccounts", async () => {
        let lockState = null;
        SocialSyncLock.findOneAndUpdate = async (filter, update, options = {}) => {
            if (options.upsert && !lockState) {
                lockState = { ...(update.$setOnInsert || {}), ...(update.$set || {}) };
                return { ...lockState };
            }
            if (
                lockState &&
                (filter.ownerId === undefined || lockState.ownerId === filter.ownerId) &&
                (!Array.isArray(filter.$or) || lockState.ownerId === null || (lockState.leaseExpiresAt && lockState.leaseExpiresAt <= new Date()))
            ) {
                lockState = { ...lockState, ...(update.$set || {}) };
                return { ...lockState };
            }
            return null;
        };

        const igAcc = {
            _id: "ig_e2e_1",
            creator: "507f1f77bcf86cd799439201",
            instagramUserId: "ig_u_201",
            username: "e2e_ig",
            followersCount: 100,
            mediaCount: 5,
            syncVersion: 1,
            status: "CONNECTED",
            encryptedAccessToken: encryptToken("EAAG_e2e_ig_token")
        };
        const fbAcc = {
            _id: "fb_e2e_1",
            creator: "507f1f77bcf86cd799439202",
            pageId: "fb_p_202",
            pageName: "E2E Page",
            followersCount: 200,
            fanCount: 180,
            syncVersion: 1,
            status: "CONNECTED",
            encryptedPageAccessToken: encryptToken("EAAB_e2e_fb_token"),
            async save() {
                return this;
            }
        };

        InstagramAccount.find = () => ({ sort() { return this; }, limit() { return Promise.resolve([igAcc]); } });
        InstagramAccount.findOne = async () => igAcc;
        InstagramAccount.findOneAndUpdate = async (_q, u) => ({ ...igAcc, ...u.$set, syncVersion: 2 });
        InstagramAccount.updateOne = async () => ({ modifiedCount: 1 });
        CreatorProfile.findOneAndUpdate = async () => ({ _id: "prof_ig" });
        CreatorProfile.exists = async () => true;

        FacebookAccount.find = () => ({ sort() { return this; }, limit() { return Promise.resolve([fbAcc]); } });
        FacebookAccount.findOne = async () => fbAcc;
        FacebookAccount.updateOne = async () => ({ modifiedCount: 1 });
        CreatorProfile.updateOne = async () => ({ modifiedCount: 1 });

        global.fetch = async (url) => {
            if (url.includes("ig_u_201/media")) {
                return { ok: true, status: 200, json: async () => ({ data: [{ id: "m1", like_count: 10, comments_count: 2 }] }) };
            }
            if (url.includes("ig_u_201")) {
                return { ok: true, status: 200, json: async () => ({ id: "ig_u_201", username: "e2e_ig", followers_count: 150, media_count: 6 }) };
            }
            return {
                ok: true,
                status: 200,
                json: async () => ({
                    id: "fb_p_202",
                    name: "E2E Page",
                    category: "Creator",
                    link: "https://facebook.com/e2epage",
                    followers_count: 250,
                    fan_count: 220,
                    picture: { data: { url: "https://cdn.example.com/fb.png" } }
                })
            };
        };

        const summary = await runSocialSyncJob({ ownerId: "e2e-runner", delayMs: 0 });
        assert.strictEqual(summary.executed, true);
        assert.strictEqual(summary.lockReleased, true);
        assert.strictEqual(summary.lockLost, false);
        assert.strictEqual(summary.instagram.synced, 1);
        assert.strictEqual(summary.facebook.synced, 1);
        assert.strictEqual(lockState.ownerId, null);
        assert.strictEqual(lockState.lastRunStats.instagram.synced, 1);
        assert.strictEqual(lockState.lastRunStats.facebook.synced, 1);
    });

    await t.test("9. Lease renewal returning { renewed: false } halts IG batch, skips FB, and preserves newer owner lock fencing", async () => {
        const {
            acquireDistributedLock,
            renewDistributedLock,
            releaseDistributedLock
        } = await import("../src/modules/creator/socialSync/socialSyncLock.model.js");

        let lockDoc = null;
        SocialSyncLock.findOneAndUpdate = async (filter, update, options = {}) => {
            const now = new Date();
            if (options.upsert && !lockDoc) {
                lockDoc = { ...(update.$setOnInsert || {}), ...(update.$set || {}) };
                return { ...lockDoc };
            }
            if (!lockDoc) return null;

            if (filter.ownerId !== undefined && lockDoc.ownerId !== filter.ownerId) {
                return null;
            }
            if (filter.leaseExpiresAt?.$gt && !(lockDoc.leaseExpiresAt > filter.leaseExpiresAt.$gt)) {
                return null;
            }
            if (Array.isArray(filter.$or)) {
                const canReclaim =
                    lockDoc.ownerId === null ||
                    lockDoc.leaseExpiresAt === null ||
                    lockDoc.leaseExpiresAt <= now;
                if (!canReclaim) return null;
            }

            lockDoc = { ...lockDoc, ...(update.$set || {}) };
            return { ...lockDoc };
        };

        let processedIgCount = 0;
        let fbStarted = false;

        const summary = await runSocialSyncJob({
            ownerId: "worker-old",
            renewEveryAccounts: 2,
            _deps: {
                acquireLock: acquireDistributedLock,
                renewLock: renewDistributedLock,
                releaseLock: releaseDistributedLock,
                syncInstagram: async ({ onAccountProcessed }) => {
                    const results = { total: 4, synced: 0, failed: 0, skipped: 0, rateLimited: false };
                    for (let i = 0; i < 4; i += 1) {
                        processedIgCount += 1;
                        results.synced += 1;
                        if (i === 1) {
                            // Simulate lease expiry & takeover by another worker before 2nd renewal
                            lockDoc.ownerId = "worker-new";
                            lockDoc.leaseExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
                        }
                        await onAccountProcessed({ creatorId: `c_${i}`, results });
                    }
                    return results;
                },
                syncFacebook: async () => {
                    fbStarted = true;
                    return { total: 1, synced: 1, failed: 0, skipped: 0, rateLimited: false };
                }
            }
        });

        assert.strictEqual(processedIgCount, 2, "Remaining Instagram accounts must not run after renewal returns false");
        assert.strictEqual(fbStarted, false, "Facebook batch must not start after lock ownership is lost");
        assert.strictEqual(summary.executed, true);
        assert.strictEqual(summary.lockLost, true);
        assert.strictEqual(summary.lockReleased, false, "Old owner must not release newer owner's lock");
        assert.strictEqual(lockDoc.ownerId, "worker-new", "Newer owner's lock must remain intact");
        assert.strictEqual(summary.instagram.synced, 2);
        assert.match(summary.instagram.error, /ownership lost/i);
        assert.match(summary.facebook.error, /ownership lost/i);
    });

    await t.test("10. Lease renewal throwing an error stops remaining processing, skips FB, and runs fenced release", async () => {
        let processedIgCount = 0;
        let fbStarted = false;
        let releaseCalls = 0;

        const summary = await runSocialSyncJob({
            ownerId: "worker-error-1",
            renewEveryAccounts: 1,
            _deps: {
                acquireLock: async () => ({ acquired: true }),
                renewLock: async () => {
                    throw new Error("Mongo socket timeout with Bearer EAAG_SECRET_LEASE_999");
                },
                releaseLock: async (args) => {
                    releaseCalls += 1;
                    assert.strictEqual(args.ownerId, "worker-error-1");
                    assert.strictEqual(args.lastRunStats.lockLost, true);
                    return { released: true };
                },
                syncInstagram: async ({ onAccountProcessed }) => {
                    const results = { total: 3, synced: 0, failed: 0, skipped: 0, rateLimited: false };
                    for (let i = 0; i < 3; i += 1) {
                        processedIgCount += 1;
                        results.synced += 1;
                        await onAccountProcessed({ creatorId: `c_${i}`, results });
                    }
                    return results;
                },
                syncFacebook: async () => {
                    fbStarted = true;
                    return { total: 2, synced: 2, failed: 0, skipped: 0, rateLimited: false };
                }
            }
        });

        assert.strictEqual(processedIgCount, 1);
        assert.strictEqual(fbStarted, false);
        assert.strictEqual(releaseCalls, 1);
        assert.strictEqual(summary.lockLost, true);
        assert.strictEqual(summary.lockReleased, true);
        assert.strictEqual(summary.instagram.error.includes("EAAG_SECRET_LEASE_999"), false);
        assert.ok(summary.instagram.error.includes("[REDACTED]"));
        assert.match(summary.facebook.error, /Lease renewal failed/i);
    });

    await t.test("11. CLI runSocialSyncScheduler.js sets process.exitCode cleanly without forced process.exit()", async () => {
        const mongoose = (await import("mongoose")).default;
        const mod = await import("../src/scripts/runSocialSyncScheduler.js");

        const origMongoUri = process.env.MONGO_URI;
        const origMongoDbUri = process.env.MONGODB_URI;
        const origExitCode = process.exitCode;
        const origConnect = mongoose.connect;
        const origDisconnect = mongoose.disconnect;
        const origExit = process.exit;

        let forcedExitCalled = false;
        process.exit = () => {
            forcedExitCalled = true;
        };

        try {
            // Case A: missing MONGO_URI sets non-zero process.exitCode and returns cleanly
            delete process.env.MONGO_URI;
            delete process.env.MONGODB_URI;
            process.exitCode = 0;
            await mod.default();
            assert.strictEqual(forcedExitCalled, false);
            assert.strictEqual(process.exitCode, 1);

            // Case B: fatal connect error sets process.exitCode = 1 without forced process.exit
            process.env.MONGO_URI = "mongodb://127.0.0.1:27017/test-social-sync-cli";
            process.exitCode = 0;
            mongoose.connect = async () => {
                throw new Error("Simulated Mongo connect failure");
            };
            await mod.default();
            assert.strictEqual(forcedExitCalled, false);
            assert.strictEqual(process.exitCode, 1);
        } finally {
            process.exit = origExit;
            process.exitCode = origExitCode;
            mongoose.connect = origConnect;
            mongoose.disconnect = origDisconnect;
            if (origMongoUri === undefined) delete process.env.MONGO_URI;
            else process.env.MONGO_URI = origMongoUri;
            if (origMongoDbUri === undefined) delete process.env.MONGODB_URI;
            else process.env.MONGODB_URI = origMongoDbUri;
        }
    });
});
