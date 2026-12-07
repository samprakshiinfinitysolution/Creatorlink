import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test-access-token-secret-32-chars-long";
process.env.META_APP_ID = "test_meta_app_id";
process.env.META_APP_SECRET = "test_meta_app_secret";
process.env.META_FACEBOOK_CONFIG_ID = "test_fb_config_id";
process.env.META_FACEBOOK_REDIRECT_URI = "https://api.creatorlink.test/api/creator/facebook/callback";
process.env.FRONTEND_URL = "https://app.creatorlink.test";
process.env.TOKEN_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

test("Facebook Unified OAuth Flow Suite", async (t) => {
    const FacebookAccount = (await import("../src/modules/creator/facebook/facebook.model.js")).default;
    const FacebookProfile = (await import("../src/modules/creator/facebook/facebookProfile.model.js")).default;
    const FacebookOAuthState = (await import("../src/modules/creator/facebook/facebookOAuthState.model.js")).default;
    const CreatorProfile = (await import("../src/modules/creator/profile/profile.model.js")).default;
    const { generateOAuthState } = await import("../src/modules/creator/facebook/facebookOAuthState.helper.js");
    const { decryptToken } = await import("../src/utils/helpers/encryption.helper.js");
    const {
        processFacebookOAuthCallback,
        getConnectedFacebookAccount
    } = await import("../src/modules/creator/facebook/facebook.service.js");

    const origFetch = global.fetch;
    const origStateCreate = FacebookOAuthState.create;
    const origStateFindOne = FacebookOAuthState.findOne;
    const origStateFindOneAndUpdate = FacebookOAuthState.findOneAndUpdate;
    const origProfileFindOneAndUpdate = FacebookProfile.findOneAndUpdate;
    const origProfileFindOne = FacebookProfile.findOne;
    const origAccountFindOneAndUpdate = FacebookAccount.findOneAndUpdate;
    const origAccountFindOne = FacebookAccount.findOne;
    const origAccountFind = FacebookAccount.find;
    const origCreatorFindOneAndUpdate = CreatorProfile.findOneAndUpdate;
    const origCreatorUpdateOne = CreatorProfile.updateOne;

    t.afterEach(() => {
        global.fetch = origFetch;
        FacebookOAuthState.create = origStateCreate;
        FacebookOAuthState.findOne = origStateFindOne;
        FacebookOAuthState.findOneAndUpdate = origStateFindOneAndUpdate;
        FacebookProfile.findOneAndUpdate = origProfileFindOneAndUpdate;
        FacebookProfile.findOne = origProfileFindOne;
        FacebookAccount.findOneAndUpdate = origAccountFindOneAndUpdate;
        FacebookAccount.findOne = origAccountFindOne;
        FacebookAccount.find = origAccountFind;
        CreatorProfile.findOneAndUpdate = origCreatorFindOneAndUpdate;
        CreatorProfile.updateOne = origCreatorUpdateOne;
    });

    const setupInMemoryStores = (creatorId, origin = "onboarding") => {
        const profileStore = new Map();
        const pageStore = new Map();

        FacebookOAuthState.create = async (doc) => doc;
        FacebookOAuthState.findOne = async () => null;
        FacebookOAuthState.findOneAndUpdate = async () => ({ creator: creatorId, origin });

        FacebookProfile.findOneAndUpdate = async (filter, update) => {
            const key = filter.creator.toString();
            const existing = profileStore.get(key) || {};
            const next = { ...existing, ...filter, ...update.$set };
            profileStore.set(key, next);
            return next;
        };

        FacebookProfile.findOne = (filter) => ({
            select: () => ({
                lean: async () => {
                    const doc = profileStore.get(filter.creator.toString()) || null;
                    if (!doc) return null;
                    const clone = { ...doc };
                    delete clone.encryptedUserAccessToken;
                    return clone;
                }
            })
        });

        FacebookAccount.findOne = async () => null;
        FacebookAccount.updateOne = async () => ({ modifiedCount: 1 });

        FacebookAccount.findOneAndUpdate = async (filter, update) => {
            const key = `${filter.creator.toString()}:${filter.pageId}`;
            const existing = pageStore.get(key) || {};
            const next = {
                ...existing,
                ...filter,
                ...update.$set,
                syncVersion: (existing.syncVersion || 0) + (update.$inc?.syncVersion || 1),
                createdAt: existing.createdAt || new Date(),
                updatedAt: new Date()
            };
            pageStore.set(key, next);
            return next;
        };

        FacebookAccount.find = (filter) => ({
            select: () => ({
                sort: () => ({
                    lean: async () => {
                        return Array.from(pageStore.values())
                            .filter((p) => p.creator.toString() === filter.creator.toString() && p.status !== "DISCONNECTED")
                            .map((p) => {
                                const clone = { ...p };
                                delete clone.encryptedPageAccessToken;
                                delete clone.encryptedUserAccessToken;
                                return clone;
                            });
                    }
                })
            })
        });

        CreatorProfile.findOneAndUpdate = async () => ({ user: creatorId });
        CreatorProfile.updateOne = async () => ({ modifiedCount: 1 });

        return { profileStore, pageStore };
    };

    await t.test("1. One Personal Profile + one Page connects both in one OAuth flow with encrypted tokens and token-free API response", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const { profileStore, pageStore } = setupInMemoryStores(creatorId, "onboarding");
        const state = await generateOAuthState(creatorId, "onboarding");

        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("oauth/access_token")) return { ok: true, json: async () => ({ access_token: "USER_TOKEN_1", expires_in: 3600 }) };
            if (u.includes("debug_token")) return { ok: true, json: async () => ({ data: { is_valid: true, type: "USER" } }) };
            if (u.includes("me/permissions")) return { ok: true, json: async () => ({ data: [{ permission: "public_profile", status: "granted" }, { permission: "pages_show_list", status: "granted" }] }) };
            if (u.includes("/me?")) return { ok: true, json: async () => ({ id: "fb_u1", name: "Shivani Pawar", picture: { data: { url: "https://cdn.test/u1.jpg" } } }) };
            if (u.includes("me/accounts")) return { ok: true, json: async () => ({ data: [{ id: "pg_1", name: "Shivani Studio", access_token: "PG_TOK_1", link: "https://facebook.com/shivanistudio", followers_count: 1200, fan_count: 950 }] }) };
            if (u.includes("/pg_1?")) return { ok: true, json: async () => ({ id: "pg_1", name: "Shivani Studio", link: "https://facebook.com/shivanistudio", followers_count: 1200, fan_count: 950 }) };
            return { ok: false, json: async () => ({}) };
        };

        const cbRes = await processFacebookOAuthCallback({ code: "auth_code_1", state });
        assert.equal(cbRes.success, true);
        assert.equal(cbRes.connectedPagesCount, 1);
        assert.equal(cbRes.redirectUrl, "https://app.creatorlink.test/creator/onboarding?facebook=connected");

        const savedProfile = profileStore.get(creatorId.toString());
        const savedPage = pageStore.get(`${creatorId.toString()}:pg_1`);
        assert.equal(decryptToken(savedProfile.encryptedUserAccessToken), "USER_TOKEN_1");
        assert.equal(decryptToken(savedPage.encryptedPageAccessToken), "PG_TOK_1");

        const apiRes = await getConnectedFacebookAccount(creatorId);
        assert.equal(apiRes.isConnected, true);
        assert.equal(apiRes.personalProfile.name, "Shivani Pawar");
        assert.equal(apiRes.connectedPages.length, 1);
        assert.equal(JSON.stringify(apiRes).includes("USER_TOKEN_1"), false);
        assert.equal(JSON.stringify(apiRes).includes("PG_TOK_1"), false);
    });

    await t.test("2. One Personal Profile + multiple Pages (with pagination) persists all Pages without duplication on reconnect", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const { profileStore, pageStore } = setupInMemoryStores(creatorId, "onboarding");
        const state1 = await generateOAuthState(creatorId, "onboarding");

        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("oauth/access_token")) return { ok: true, json: async () => ({ access_token: "USER_MULTI_1", expires_in: 3600 }) };
            if (u.includes("debug_token")) return { ok: true, json: async () => ({ data: { is_valid: true, type: "USER" } }) };
            if (u.includes("me/permissions")) return { ok: true, json: async () => ({ data: [{ permission: "public_profile", status: "granted" }, { permission: "pages_show_list", status: "granted" }] }) };
            if (u.includes("/me?")) return { ok: true, json: async () => ({ id: "fb_u2", name: "Multi Creator", picture: { data: { url: "https://cdn.test/u2.jpg" } } }) };
            if (u.includes("me/accounts") && !u.includes("after=cursor_2")) {
                return {
                    ok: true,
                    json: async () => ({
                        data: [{ id: "pg_a", name: "Page Alpha", access_token: "TOK_A", link: "https://facebook.com/pagealpha" }],
                        paging: { cursors: { after: "cursor_2" }, next: "https://graph.facebook.com/v27.0/me/accounts?after=cursor_2" }
                    })
                };
            }
            if (u.includes("me/accounts") && u.includes("after=cursor_2")) {
                return {
                    ok: true,
                    json: async () => ({
                        data: [{ id: "pg_b", name: "Page Beta", access_token: "TOK_B", link: "https://facebook.com/pagebeta" }]
                    })
                };
            }
            if (u.includes("/pg_a?")) return { ok: true, json: async () => ({ id: "pg_a", name: "Page Alpha", link: "https://facebook.com/pagealpha", followers_count: 500, fan_count: 400 }) };
            if (u.includes("/pg_b?")) return { ok: true, json: async () => ({ id: "pg_b", name: "Page Beta", link: "https://facebook.com/pagebeta", followers_count: 800, fan_count: 700 }) };
            return { ok: false, json: async () => ({}) };
        };

        const res1 = await processFacebookOAuthCallback({ code: "code_multi_1", state: state1 });
        assert.equal(res1.success, true);
        assert.equal(res1.connectedPagesCount, 2);
        assert.equal(pageStore.size, 2);
        assert.equal(profileStore.size, 1);

        // Reconnect same profile & pages -> no duplicate records
        const state2 = await generateOAuthState(creatorId, "onboarding");
        const res2 = await processFacebookOAuthCallback({ code: "code_multi_2", state: state2 });
        assert.equal(res2.success, true);
        assert.equal(pageStore.size, 2);
        assert.equal(profileStore.size, 1);
    });

    await t.test("3. Cancellation and Graph API error report explicit error/cancelled redirects without faking empty Page success", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        setupInMemoryStores(creatorId, "onboarding");
        const stateCancel = await generateOAuthState(creatorId, "onboarding");

        const cancelRes = await processFacebookOAuthCallback({
            state: stateCancel,
            error: "access_denied",
            errorReason: "user_denied"
        });
        assert.equal(cancelRes.success, false);
        assert.equal(cancelRes.redirectUrl, "https://app.creatorlink.test/creator/onboarding?facebook=cancelled");

        const stateErr = await generateOAuthState(creatorId, "onboarding");
        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("oauth/access_token")) return { ok: true, json: async () => ({ access_token: "USER_ERR", expires_in: 3600 }) };
            if (u.includes("debug_token")) return { ok: true, json: async () => ({ data: { is_valid: true, type: "USER" } }) };
            if (u.includes("me/permissions")) return { ok: true, json: async () => ({ data: [{ permission: "public_profile", status: "granted" }] }) };
            if (u.includes("/me?")) return { ok: true, json: async () => ({ id: "fb_u3", name: "Err Creator" }) };
            if (u.includes("me/accounts")) return { ok: false, status: 400, json: async () => ({ error: { code: 200, message: "Permissions error" } }) };
            return { ok: false, json: async () => ({}) };
        };

        const errRes = await processFacebookOAuthCallback({ code: "code_err", state: stateErr });
        assert.equal(errRes.success, false);
        assert.ok(errRes.redirectUrl.includes("facebook=error"));
        assert.ok(!errRes.redirectUrl.includes("facebook=profile_connected"));
        assert.ok(!errRes.redirectUrl.includes("facebook=connected"));
    });

    await t.test("4. Partial Page persistence failure reports facebook=partial instead of claiming full success", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const otherCreatorId = new mongoose.Types.ObjectId();
        const { pageStore } = setupInMemoryStores(creatorId, "onboarding");

        // Conflict on pg_conflict (owned by another creator) while pg_ok succeeds
        FacebookAccount.findOne = async (query) => {
            if (query.pageId === "pg_conflict") {
                return { creator: otherCreatorId, pageId: "pg_conflict", status: "CONNECTED" };
            }
            return null;
        };

        const statePartial = await generateOAuthState(creatorId, "onboarding");
        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("oauth/access_token")) return { ok: true, json: async () => ({ access_token: "USER_PARTIAL", expires_in: 3600 }) };
            if (u.includes("debug_token")) return { ok: true, json: async () => ({ data: { is_valid: true, type: "USER" } }) };
            if (u.includes("me/permissions")) return { ok: true, json: async () => ({ data: [{ permission: "public_profile", status: "granted" }, { permission: "pages_show_list", status: "granted" }] }) };
            if (u.includes("/me?")) return { ok: true, json: async () => ({ id: "fb_u4", name: "Partial Creator" }) };
            if (u.includes("me/accounts")) {
                return {
                    ok: true,
                    json: async () => ({
                        data: [
                            { id: "pg_ok", name: "Good Page", access_token: "TOK_OK", link: "https://facebook.com/goodpage" },
                            { id: "pg_conflict", name: "Taken Page", access_token: "TOK_CONFLICT", link: "https://facebook.com/takenpage" }
                        ]
                    })
                };
            }
            if (u.includes("/pg_ok?")) return { ok: true, json: async () => ({ id: "pg_ok", name: "Good Page", link: "https://facebook.com/goodpage" }) };
            if (u.includes("/pg_conflict?")) return { ok: true, json: async () => ({ id: "pg_conflict", name: "Taken Page", link: "https://facebook.com/takenpage" }) };
            return { ok: false, json: async () => ({}) };
        };

        const partialRes = await processFacebookOAuthCallback({ code: "code_partial", state: statePartial });
        assert.equal(partialRes.success, true);
        assert.equal(partialRes.partialSuccess, true);
        assert.equal(partialRes.connectedPagesCount, 1);
        assert.equal(partialRes.failedPagesCount, 1);
        assert.equal(pageStore.size, 1);
        assert.ok(partialRes.redirectUrl.includes("facebook=partial"));
        assert.ok(partialRes.redirectUrl.includes("connected=1"));
        assert.ok(partialRes.redirectUrl.includes("failed=1"));
        assert.ok(!partialRes.redirectUrl.includes("facebook=connected"));
    });

    await t.test("5. Transaction-unsupported fallback preserves separate Page records and targets specific pageId + syncVersion", async () => {
        const { persistFacebookConnection } = await import("../src/modules/creator/facebook/facebook.service.js");
        const creatorId = new mongoose.Types.ObjectId();
        const origReadyState = Object.getOwnPropertyDescriptor(mongoose.connection, "readyState");
        const origStartSession = mongoose.startSession;

        const pageStore = new Map();
        const updateOneFilters = [];

        FacebookAccount.findOne = async () => null;
        FacebookAccount.findOneAndUpdate = async (filter, update, opts) => {
            if (opts?.session) {
                const txErr = new Error("Transaction numbers are only allowed on a replica set member or mongos");
                throw txErr;
            }
            assert.ok(filter.pageId, "Fallback findOneAndUpdate must filter by pageId");
            const key = `${filter.creator.toString()}:${filter.pageId}`;
            const existing = pageStore.get(key) || {};
            const next = {
                ...existing,
                ...filter,
                ...update.$set,
                syncVersion: (existing.syncVersion || 0) + (update.$inc?.syncVersion || 1)
            };
            pageStore.set(key, next);
            return next;
        };
        FacebookAccount.updateOne = async (filter, update) => {
            updateOneFilters.push(filter);
            assert.ok(filter.pageId, "Fallback updateOne must filter by pageId");
            assert.equal(typeof filter.syncVersion, "number");
            const key = `${filter.creator.toString()}:${filter.pageId}`;
            const existing = pageStore.get(key);
            if (existing && existing.syncVersion === filter.syncVersion && update.$set) {
                Object.assign(existing, update.$set);
            }
            return { modifiedCount: 1 };
        };
        CreatorProfile.updateOne = async () => ({ modifiedCount: 1 });

        Object.defineProperty(mongoose.connection, "readyState", { configurable: true, get: () => 1 });
        mongoose.startSession = async () => ({
            startTransaction() {},
            async abortTransaction() {},
            async commitTransaction() {},
            async endSession() {},
            inTransaction() { return false; }
        });

        try {
            const res1 = await persistFacebookConnection({
                creatorId,
                tokenData: { pageAccessToken: "PG_TOK_1", userAccessToken: "USR_TOK", expiresIn: 3600 },
                pageData: { pageId: "pg_fallback_1", pageName: "Fallback Page 1", pageUrl: "https://facebook.com/fb1" },
                origin: "onboarding"
            });
            const res2 = await persistFacebookConnection({
                creatorId,
                tokenData: { pageAccessToken: "PG_TOK_2", userAccessToken: "USR_TOK", expiresIn: 3600 },
                pageData: { pageId: "pg_fallback_2", pageName: "Fallback Page 2", pageUrl: "https://facebook.com/fb2" },
                origin: "onboarding"
            });

            assert.equal(res1.success, true);
            assert.equal(res2.success, true);
            assert.equal(pageStore.size, 2);
            assert.equal(pageStore.get(`${creatorId.toString()}:pg_fallback_1`).pageName, "Fallback Page 1");
            assert.equal(pageStore.get(`${creatorId.toString()}:pg_fallback_2`).pageName, "Fallback Page 2");
            assert.equal(pageStore.get(`${creatorId.toString()}:pg_fallback_1`).needsProfileSync, false);
            assert.equal(pageStore.get(`${creatorId.toString()}:pg_fallback_2`).needsProfileSync, false);
            assert.equal(updateOneFilters[0].pageId, "pg_fallback_1");
            assert.equal(updateOneFilters[1].pageId, "pg_fallback_2");
        } finally {
            if (origReadyState) {
                Object.defineProperty(mongoose.connection, "readyState", origReadyState);
            } else {
                delete mongoose.connection.readyState;
            }
            mongoose.startSession = origStartSession;
        }
    });

    await t.test("6. Empty /me/accounts with granular_scopes target_ids discovers and persists authorized Page(s) without duplicating existing records", async () => {
        const { inspectMetaAccessToken } = await import("../src/modules/creator/facebook/facebook.service.js");
        const creatorId = new mongoose.Types.ObjectId();
        const { pageStore } = setupInMemoryStores(creatorId, "onboarding");
        const fetchedUrls = [];

        const state1 = await generateOAuthState(creatorId, "onboarding");
        global.fetch = async (url) => {
            const u = String(url);
            fetchedUrls.push(u);
            if (u.includes("oauth/access_token")) return { ok: true, json: async () => ({ access_token: "USR_GRANULAR", expires_in: 3600 }) };
            if (u.includes("debug_token")) {
                return {
                    ok: true,
                    json: async () => ({
                        data: {
                            is_valid: true,
                            type: "USER",
                            scopes: ["pages_show_list", "pages_read_engagement", "public_profile"],
                            granular_scopes: [
                                { scope: "pages_show_list", target_ids: ["535958702941804", "535958702941805"] },
                                { scope: "pages_read_engagement", target_ids: ["535958702941804"] },
                                { scope: "unrelated_scope", target_ids: ["999999999999999"] }
                            ]
                        }
                    })
                };
            }
            if (u.includes("me/permissions")) return { ok: true, json: async () => ({ data: [{ permission: "public_profile", status: "granted" }, { permission: "pages_show_list", status: "granted" }] }) };
            if (u.includes("/me?")) return { ok: true, json: async () => ({ id: "fb_inf_s", name: "Infinity S" }) };
            if (u.includes("me/accounts")) return { ok: true, json: async () => ({ data: [] }) };
            if (u.includes("/535958702941804?")) {
                return {
                    ok: true,
                    json: async () => ({
                        id: "535958702941804",
                        name: "Infinity Solution",
                        access_token: "PG_TOK_INF",
                        link: "https://www.facebook.com/535958702941804",
                        followers_count: 120,
                        fan_count: 100
                    })
                };
            }
            if (u.includes("/535958702941805?")) {
                return {
                    ok: true,
                    json: async () => ({
                        id: "535958702941805",
                        name: "Infinity Studio 2",
                        access_token: "PG_TOK_INF2",
                        link: "https://www.facebook.com/535958702941805",
                        followers_count: 45,
                        fan_count: 40
                    })
                };
            }
            return { ok: false, json: async () => ({ error: { message: "Unexpected URL" } }) };
        };

        const tokenInfo = await inspectMetaAccessToken("USR_GRANULAR");
        assert.deepStrictEqual(tokenInfo.authorizedPageIds, ["535958702941804", "535958702941805"]);
        assert.equal(tokenInfo.authorizedPageIds.includes("999999999999999"), false);

        const res1 = await processFacebookOAuthCallback({ code: "code_granular_1", state: state1 });
        assert.equal(res1.success, true);
        assert.equal(res1.connectedPagesCount, 2);
        assert.equal(pageStore.size, 2);
        assert.equal(pageStore.get(`${creatorId.toString()}:535958702941804`).pageName, "Infinity Solution");
        assert.equal(pageStore.get(`${creatorId.toString()}:535958702941805`).pageName, "Infinity Studio 2");
        assert.equal(fetchedUrls.some((u) => u.includes("999999999999999")), false);

        // Reconnect again -> existing Page records are updated in place without duplication
        const state2 = await generateOAuthState(creatorId, "onboarding");
        const res2 = await processFacebookOAuthCallback({ code: "code_granular_2", state: state2 });
        assert.equal(res2.success, true);
        assert.equal(pageStore.size, 2);
    });

    await t.test("7. Empty /me/accounts with failed direct Page lookup retains profile-only result without false Page connection", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const { pageStore, profileStore } = setupInMemoryStores(creatorId, "onboarding");
        const state = await generateOAuthState(creatorId, "onboarding");

        global.fetch = async (url) => {
            const u = String(url);
            if (u.includes("oauth/access_token")) return { ok: true, json: async () => ({ access_token: "USR_FAIL_DIRECT", expires_in: 3600 }) };
            if (u.includes("debug_token")) {
                return {
                    ok: true,
                    json: async () => ({
                        data: {
                            is_valid: true,
                            type: "USER",
                            scopes: ["pages_show_list", "public_profile"],
                            granular_scopes: [{ scope: "pages_show_list", target_ids: ["535958702941804"] }]
                        }
                    })
                };
            }
            if (u.includes("me/permissions")) return { ok: true, json: async () => ({ data: [{ permission: "public_profile", status: "granted" }] }) };
            if (u.includes("/me?")) return { ok: true, json: async () => ({ id: "fb_inf_s", name: "Infinity S" }) };
            if (u.includes("me/accounts")) return { ok: true, json: async () => ({ data: [] }) };
            if (u.includes("/535958702941804?")) {
                return { ok: false, status: 400, json: async () => ({ error: { code: 100, message: "Unsupported get request" } }) };
            }
            return { ok: false, json: async () => ({}) };
        };

        const res = await processFacebookOAuthCallback({ code: "code_fail_direct", state });
        assert.equal(res.success, true);
        assert.equal(res.profileOnly, true);
        assert.ok(res.redirectUrl.includes("facebook=profile_connected"));
        assert.equal(pageStore.size, 0);
        assert.equal(profileStore.size, 1);
    });
});
