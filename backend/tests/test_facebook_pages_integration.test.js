import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import mongoose from "mongoose";

// Configure test environment variables
process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test-secret-key-at-least-32-chars-long-12345";
process.env.TOKEN_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
process.env.META_APP_ID = "test_meta_app_id_999";
process.env.META_APP_SECRET = "test_meta_app_secret_888";
process.env.META_FACEBOOK_CONFIG_ID = "1805722870693010";
process.env.META_FACEBOOK_REDIRECT_URI = "https://creatorlink-hu9o.onrender.com/api/creator/facebook/callback";
process.env.FRONTEND_URL = "https://creatorlink.app";
process.env.ALLOW_STANDALONE_SELECTION = "true";

test("Facebook Pages Integration Test Suite", async (t) => {
    const FacebookAccount = (await import("../src/modules/creator/facebook/facebook.model.js")).default;
    const FacebookProfile = (await import("../src/modules/creator/facebook/facebookProfile.model.js")).default;
    const FacebookOAuthState = (await import("../src/modules/creator/facebook/facebookOAuthState.model.js")).default;
    const CreatorProfile = (await import("../src/modules/creator/profile/profile.model.js")).default;
    const {
        generateFacebookConnectUrl,
        processFacebookOAuthCallback,
        exchangeMetaAuthorizationCode,
        fetchManagedFacebookPages,
        fetchFacebookPageProfile,
        persistFacebookConnection,
        getEligibleAccountsFromSelectionTicket,
        selectAndPersistFacebookAccount,
        getConnectedFacebookAccount,
        refreshFacebookAccountMetrics,
        disconnectFacebookAccount,
        disconnectFacebookProfile,
        fetchFacebookIdentity,
        persistFacebookIdentity,
        classifyMetaError,
        isTransactionUnsupportedError
    } = await import("../src/modules/creator/facebook/facebook.service.js");
    const {
        generateOAuthState,
        consumeOAuthState,
        generateAccountSelectionTicket,
        parseAndVerifySelectionTicket,
        acquireOAuthStateClaim,
        CLAIM_LEASE_DURATION_MS
    } = await import("../src/modules/creator/facebook/facebookOAuthState.helper.js");
    const facebookRouter = (await import("../src/modules/creator/facebook/facebook.route.js")).default;
    const { encryptToken, decryptToken } = await import("../src/utils/helpers/encryption.helper.js");

    // 1. Schema & Model Validation
    await t.test("1. FacebookAccount Model Schema & Indexes", () => {
        const schema = FacebookAccount.schema;
        assert.strictEqual(FacebookAccount.modelName, "FacebookAccount");

        // Verify required fields
        assert.ok(schema.path("creator"), "creator field is required");
        assert.ok(schema.path("pageId"), "pageId field is required");
        assert.ok(schema.path("pageName"), "pageName field is required");
        assert.ok(schema.path("encryptedPageAccessToken"), "encryptedPageAccessToken is required");
        assert.ok(schema.path("followersCount"), "followersCount field is required");
        assert.ok(schema.path("fanCount"), "fanCount field is required");
        assert.ok(schema.path("status"), "status field is required");

        // Unique indexes
        assert.notStrictEqual(schema.path("creator").options.unique, true, "creator must allow multiple Page records");
        assert.notStrictEqual(schema.path("pageId").options.unique, true, "Page ID uniqueness is scoped to its creator");
        assert.ok(schema.indexes().some(([keys, options]) => keys.creator === 1 && keys.pageId === 1 && options.unique));

        // Status enum
        const statusEnum = schema.path("status").enumValues;
        assert.deepStrictEqual(statusEnum, ["CONNECTED", "DISCONNECTED", "EXPIRED"]);

        // Tokens never in plaintext
        const tokenSchema = schema.path("encryptedPageAccessToken").schema;
        assert.ok(tokenSchema.path("iv"));
        assert.ok(tokenSchema.path("content"));
        assert.ok(tokenSchema.path("tag"));
    });

    // 2. Connect URL Generation
    await t.test("2. generateFacebookConnectUrl: URL Structure & State Validation", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const origCreate = FacebookOAuthState.create;
        let createdState = null;
        FacebookOAuthState.create = async (doc) => {
            createdState = doc;
            return doc;
        };

        try {
            const authUrlString = await generateFacebookConnectUrl(creatorId, "settings");
            const parsed = new URL(authUrlString);

            assert.strictEqual(parsed.origin, "https://www.facebook.com");
            assert.strictEqual(parsed.pathname, "/dialog/oauth");
            assert.strictEqual(parsed.searchParams.get("client_id"), process.env.META_APP_ID);
            assert.strictEqual(parsed.searchParams.get("config_id"), process.env.META_FACEBOOK_CONFIG_ID);
            assert.strictEqual(parsed.searchParams.get("redirect_uri"), process.env.META_FACEBOOK_REDIRECT_URI);
            assert.strictEqual(parsed.searchParams.get("response_type"), "code");
            assert.strictEqual(parsed.searchParams.get("display"), "popup");
            assert.strictEqual(parsed.searchParams.has("prompt"), false);

            const state = parsed.searchParams.get("state");
            assert.ok(state, "state param must exist");
            assert.ok(createdState, "state must be recorded in DB");
            assert.strictEqual(createdState.creator, creatorId.toString());
            assert.strictEqual(createdState.isConsumed, false);
            assert.strictEqual(createdState.isCompleted, false);
        } finally {
            FacebookOAuthState.create = origCreate;
        }
    });

    // 3. Authorization Code Exchange
    await t.test("3. exchangeMetaAuthorizationCode: Validation and Network Handling", async () => {
        await assert.rejects(
            () => exchangeMetaAuthorizationCode(""),
            /Authorization code is required/
        );

        const originalFetch = global.fetch;
        try {
            // Mock network error
            global.fetch = async () => {
                throw new Error("Network down");
            };

            await assert.rejects(
                () => exchangeMetaAuthorizationCode("valid_code_123"),
                /Network error occurred while contacting Meta OAuth service/
            );

            // Mock successful token response
            global.fetch = async () => ({
                ok: true,
                json: async () => ({
                    access_token: "EAAB_mock_user_token_abc",
                    token_type: "bearer",
                    expires_in: 5184000
                })
            });

            const tokenData = await exchangeMetaAuthorizationCode("valid_code_123");
            assert.strictEqual(tokenData.accessToken, "EAAB_mock_user_token_abc");
            assert.strictEqual(tokenData.tokenType, "bearer");
            assert.strictEqual(tokenData.expiresIn, 5184000);
        } finally {
            global.fetch = originalFetch;
        }
    });

    // 4. Page Discovery: 0, 1, and Multiple Pages
    await t.test("4. fetchManagedFacebookPages: Zero, Single, and Multiple Handling", async () => {
        const originalFetch = global.fetch;
        try {
            // Zero pages
            global.fetch = async () => ({
                ok: true,
                json: async () => ({ data: [] })
            });

            const emptyResult = await fetchManagedFacebookPages("mock_token");
            assert.deepStrictEqual(emptyResult.pages, []);
            assert.strictEqual(emptyResult.requiresSelection, false);

            global.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 200, message: "Permissions error" } }) });
            await assert.rejects(() => fetchManagedFacebookPages("mock_token"), /rejected the request/);

            global.fetch = async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 190, message: "Invalid OAuth access token" } }) });
            await assert.rejects(() => fetchManagedFacebookPages("mock_token"), /rejected the request/);

            const previousTokenModel = process.env.META_FACEBOOK_TOKEN_MODEL;
            process.env.META_FACEBOOK_TOKEN_MODEL = "business_scoped_user";
            let selectedEdge = "";
            global.fetch = async (url) => {
                selectedEdge = new URL(url.toString()).pathname;
                return { ok: true, json: async () => ({ data: [] }) };
            };
            await fetchManagedFacebookPages("mock_token");
            assert.ok(selectedEdge.endsWith("/me/assigned_pages"));
            if (previousTokenModel === undefined) delete process.env.META_FACEBOOK_TOKEN_MODEL;
            else process.env.META_FACEBOOK_TOKEN_MODEL = previousTokenModel;

            // Single page & verify fields parameter does not request 'username'
            let requestedUrl = null;
            global.fetch = async (url) => {
                requestedUrl = typeof url === "string" ? url : url.toString();
                return {
                    ok: true,
                    json: async () => ({
                        data: [
                            {
                                id: "page_101",
                                name: "Art & Tech Studio",
                                category: "Art",
                                link: "https://facebook.com/artandtech",
                                access_token: "PAGE_TOKEN_101",
                                tasks: ["MANAGE", "CREATE_CONTENT"],
                                followers_count: 1540,
                                fan_count: 1490,
                                picture: { data: { url: "https://lookaside.fbsbx.com/pic_101.jpg" } }
                            }
                        ]
                    })
                };
            };

            const singleResult = await fetchManagedFacebookPages("mock_token");
            assert.strictEqual(singleResult.requiresSelection, false);
            assert.ok(singleResult.selectedPage);
            assert.strictEqual(singleResult.selectedPage.id, "page_101");
            assert.strictEqual(singleResult.selectedPage.name, "Art & Tech Studio");
            assert.strictEqual(singleResult.selectedPage.accessToken, "PAGE_TOKEN_101");
            assert.strictEqual(singleResult.selectedPage.followersCount, 1540);
            assert.strictEqual(singleResult.selectedPage.fanCount, 1490);
            assert.strictEqual(singleResult.selectedPage.username, "artandtech");
            // Verify 'username' is NOT in the requested fields query string
            const parsedReqUrl = new URL(requestedUrl);
            const fieldsParam = parsedReqUrl.searchParams.get("fields") || "";
            assert.ok(!fieldsParam.split(",").includes("username"), "fields query must not request 'username' on Page node");

            // Multiple pages: DO NOT auto-pick data[0]
            let fetchCount = 0;
            global.fetch = async (url) => {
                fetchCount++;
                const u = new URL(url.toString());
                if (!u.searchParams.get("after")) {
                    return {
                        ok: true,
                        json: async () => ({
                            data: [{ id: "page_101", name: "Page One", access_token: "TOK_1" }],
                            paging: { cursors: { after: "cursor_batch_2" }, next: "https://graph.facebook.com/v27.0/me/accounts?after=cursor_batch_2" }
                        })
                    };
                }
                return {
                    ok: true,
                    json: async () => ({
                        data: [{ id: "page_102", name: "Page Two", access_token: "TOK_2" }],
                        paging: { cursors: { after: "cursor_batch_2" } }
                    })
                };
            };

            const multiResult = await fetchManagedFacebookPages("mock_token");
            assert.strictEqual(multiResult.requiresSelection, true);
            assert.strictEqual(multiResult.selectedPage, null);
            assert.strictEqual(multiResult.pages.length, 2);
            assert.strictEqual(multiResult.pages[0].id, "page_101");
            assert.strictEqual(multiResult.pages[1].id, "page_102");
            assert.strictEqual(fetchCount, 2, "Pagination must follow cursor to retrieve all pages");
        } finally {
            global.fetch = originalFetch;
        }
    });

    await t.test("Facebook identity lookup returns granted permissions and never token data", async () => {
        const originalFetch = global.fetch;
        global.fetch = async (url) => ({
            ok: true,
            json: async () => String(url).includes("/permissions")
                ? { data: [{ permission: "public_profile", status: "granted" }, { permission: "pages_show_list", status: "declined" }] }
                : { id: "user_123", name: "Creator Name", picture: { data: { url: "https://example.test/avatar.jpg" } } }
        });
        try {
            const identity = await fetchFacebookIdentity("mock_token");
            assert.deepStrictEqual(identity, {
                facebookUserId: "user_123", name: "Creator Name",
                profilePictureUrl: "https://example.test/avatar.jpg", permissions: ["public_profile"]
            });
            assert.equal(JSON.stringify(identity).includes("mock_token"), false);
        } finally { global.fetch = originalFetch; }
    });

    await t.test("Facebook Profile token is encrypted and profile API data stays token-free", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const originalUpsert = FacebookProfile.findOneAndUpdate;
        let saved = null;
        FacebookProfile.findOneAndUpdate = async (filter, update) => {
            saved = { filter, update };
            return update.$set;
        };
        try {
            await persistFacebookIdentity(creatorId, {
                facebookUserId: "user_456", name: "Profile Name", profilePictureUrl: "https://example.test/p.jpg", permissions: ["public_profile"]
            }, { accessToken: "SENSITIVE_USER_TOKEN", expiresIn: 3600 });
            assert.equal(saved.filter.creator.toString(), creatorId.toString());
            assert.equal(decryptToken(saved.update.$set.encryptedUserAccessToken), "SENSITIVE_USER_TOKEN");
            assert.equal(JSON.stringify(saved.update.$set).includes("SENSITIVE_USER_TOKEN"), false);
            assert.equal(saved.update.$set.facebookUserId, "user_456");
        } finally { FacebookProfile.findOneAndUpdate = originalUpsert; }
    });

    // 5. Selection Ticket Lifecycle & Fencing
    await t.test("5. Selection Ticket Generation, Verification, & Pending Accounts", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const origFindOne = FacebookOAuthState.findOne;
        const origCreate = FacebookOAuthState.create;

        let inMemoryState = null;
        FacebookOAuthState.findOne = async () => inMemoryState;
        FacebookOAuthState.create = async (doc) => {
            inMemoryState = { ...doc };
            return inMemoryState;
        };

        try {
            const pages = [
                { id: "page_1", name: "Page 1", accessToken: "TOK_P1" },
                { id: "page_2", name: "Page 2", accessToken: "TOK_P2" }
            ];

            const ticket = await generateAccountSelectionTicket({
                creatorId,
                accessToken: "USER_ACCESS_TOKEN_ABC",
                expiresIn: 3600,
                accounts: pages,
                origin: "settings"
            });

            assert.ok(typeof ticket === "string" && ticket.length > 50);

            // Test getEligibleAccountsFromSelectionTicket
            const eligible = await getEligibleAccountsFromSelectionTicket({
                creatorId,
                ticket
            });
            assert.strictEqual(eligible.pages.length, 2);
            assert.strictEqual(eligible.pages[0].id, "page_1");
            assert.strictEqual(eligible.pages[1].id, "page_2");
            // Security verification: raw access tokens must never leak to the client
            assert.strictEqual(eligible.pages[0].accessToken, undefined, "Page access token must be stripped from response");
            assert.strictEqual(eligible.accounts[0].accessToken, undefined, "Page access token must be stripped from response");

            // Verify tampering detection
            const parts = Buffer.from(ticket, "base64url").toString("utf8");
            const parsedEnv = JSON.parse(parts);
            parsedEnv.s = crypto.randomBytes(32).toString("hex"); // Tamper signature
            const tamperedTicket = Buffer.from(JSON.stringify(parsedEnv), "utf8").toString("base64url");

            await assert.rejects(
                () => parseAndVerifySelectionTicket(tamperedTicket, creatorId),
                /Invalid or tampered selection ticket signature/
            );

            // Verify creator isolation
            const otherCreatorId = new mongoose.Types.ObjectId();
            await assert.rejects(
                () => parseAndVerifySelectionTicket(ticket, otherCreatorId),
                /Selection ticket was issued to a different creator/
            );
        } finally {
            FacebookOAuthState.findOne = origFindOne;
            FacebookOAuthState.create = origCreate;
        }
    });

    // 6. Persistence & Conflict Prevention
    await t.test("6. persistFacebookConnection: Conflict Detection and Profile Isolation", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const otherCreatorId = new mongoose.Types.ObjectId();

        const origFindOne = FacebookAccount.findOne;
        const origFindOneAndUpdate = FacebookAccount.findOneAndUpdate;
        const origAccountUpdateOne = FacebookAccount.updateOne;
        const origProfileFindOneAndUpdate = CreatorProfile.findOneAndUpdate;
        const origProfileExists = CreatorProfile.exists;

        try {
            FacebookAccount.updateOne = async () => ({ modifiedCount: 1 });
            // 6A. Cross-creator conflict: another creator already connected this pageId
            FacebookAccount.findOne = async (query) => {
                if (query.pageId === "conflict_page_99" && query.creator?.$ne) {
                    return { _id: new mongoose.Types.ObjectId(), creator: otherCreatorId, pageId: "conflict_page_99" };
                }
                return null;
            };

            const conflictRes = await persistFacebookConnection({
                creatorId,
                tokenData: { pageAccessToken: "PAGE_TOKEN_XYZ" },
                pageData: { pageId: "conflict_page_99", pageName: "Stolen Page" }
            });

            assert.strictEqual(conflictRes.success, false);
            assert.match(conflictRes.message, /already connected to another CreatorLink profile/);

            // 6B. Same creator may add a different Page without overwriting the first.
            FacebookAccount.findOne = async (query) => {
                if (query.creator === creatorId && query.status === "CONNECTED") {
                    return { _id: new mongoose.Types.ObjectId(), creator: creatorId, pageId: "existing_page_1", pageName: "Existing Page" };
                }
                return null;
            };
            FacebookAccount.findOneAndUpdate = async (filter, update) => ({ ...update.$set, creator: creatorId, syncVersion: 1 });
            CreatorProfile.findOneAndUpdate = async (filter, update) => ({ user: creatorId, ...update.$set });
            CreatorProfile.exists = () => ({ session: async () => true });

            const overwriteRes = await persistFacebookConnection({
                creatorId,
                tokenData: { pageAccessToken: "PAGE_TOKEN_XYZ" },
                pageData: { pageId: "different_page_2", pageName: "Different Page" }
            });

            assert.notStrictEqual(overwriteRes.success, false);

            // 6C. Successful persistence verifies CreatorProfile.socialLinks.facebook updated without touching Instagram metrics
            FacebookAccount.findOne = async () => null;

            let updatedAccountDoc = null;
            FacebookAccount.findOneAndUpdate = async (filter, update) => {
                updatedAccountDoc = { ...update.$set, syncVersion: 1 };
                return updatedAccountDoc;
            };
            FacebookAccount.updateOne = async () => ({ modifiedCount: 1 });

            let updatedProfileFields = null;
            CreatorProfile.findOneAndUpdate = async (filter, update) => {
                updatedProfileFields = update.$set;
                return { user: creatorId, ...update.$set };
            };
            CreatorProfile.exists = () => ({ session: async () => true });

            const successRes = await persistFacebookConnection({
                creatorId,
                tokenData: { pageAccessToken: "VALID_TOKEN_SECRET" },
                pageData: {
                    pageId: "page_art_100",
                    pageName: "Art Page",
                    username: "art_page_official",
                    followersCount: 5000,
                    fanCount: 4800
                }
            });

            assert.strictEqual(successRes.success, true);
            assert.strictEqual(updatedAccountDoc.pageId, "page_art_100");
            assert.strictEqual(updatedAccountDoc.pageUrl, "https://facebook.com/art_page_official");
            assert.strictEqual(updatedAccountDoc.status, "CONNECTED");

            // Verify profile sync: ONLY socialLinks.facebook updated
            assert.ok(updatedProfileFields);
            assert.strictEqual(updatedProfileFields["socialLinks.facebook"], "https://facebook.com/art_page_official");
            assert.strictEqual(updatedProfileFields.followerCount, undefined, "followerCount must NOT be modified");
            assert.strictEqual(updatedProfileFields.engagementRate, undefined, "engagementRate must NOT be modified");
        } finally {
            FacebookAccount.findOne = origFindOne;
            FacebookAccount.findOneAndUpdate = origFindOneAndUpdate;
            FacebookAccount.updateOne = origAccountUpdateOne;
            CreatorProfile.findOneAndUpdate = origProfileFindOneAndUpdate;
            CreatorProfile.exists = origProfileExists;
        }
    });

    // 7. Atomic Claim Fencing in selectAndPersistFacebookAccount
    await t.test("7. selectAndPersistFacebookAccount: Claim Fencing, Lease Expiry & Race Protection", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const origFindOne = FacebookOAuthState.findOne;
        const origFindOneAndUpdate = FacebookOAuthState.findOneAndUpdate;
        const origUpdateOne = FacebookOAuthState.updateOne;
        const origFetch = global.fetch;

        let inMemoryState = {
            creator: creatorId,
            nonceHash: "hash_123",
            expiresAt: new Date(Date.now() + 600000),
            isConsumed: false,
            isCompleted: false,
            claimExpiresAt: null,
            claimId: null
        };

        FacebookOAuthState.findOne = async (filter) => {
            if (!inMemoryState) return null;
            if (filter?.claimExpiresAt?.$gt && inMemoryState.claimExpiresAt <= filter.claimExpiresAt.$gt) {
                return null;
            }
            if (filter?.isCompleted?.$ne === true && inMemoryState.isCompleted) {
                return null;
            }
            return inMemoryState;
        };
        FacebookOAuthState.findOneAndUpdate = async (filter, update) => {
            if (inMemoryState.isCompleted) return null;
            if (inMemoryState.isConsumed && inMemoryState.claimExpiresAt > new Date()) return null;

            inMemoryState.isConsumed = update.$set.isConsumed;
            inMemoryState.claimId = update.$set.claimId;
            inMemoryState.consumedAt = update.$set.consumedAt;
            inMemoryState.claimExpiresAt = update.$set.claimExpiresAt;
            return inMemoryState;
        };
        FacebookOAuthState.updateOne = async (filter, update) => {
            if (filter?.claimExpiresAt?.$gt && inMemoryState.claimExpiresAt <= filter.claimExpiresAt.$gt) {
                return { modifiedCount: 0 };
            }
            if (update.$set.isCompleted) {
                inMemoryState.isCompleted = true;
                return { modifiedCount: 1 };
            }
            if (update.$set.isConsumed === false) {
                inMemoryState.isConsumed = false;
                inMemoryState.claimId = null;
                return { modifiedCount: 1 };
            }
            return { modifiedCount: 1 };
        };

        const origAccountFindOne = FacebookAccount.findOne;
        const origAccountFindOneAndUpdate = FacebookAccount.findOneAndUpdate;
        const origAccountUpdateOne = FacebookAccount.updateOne;
        FacebookAccount.findOne = async () => null;
        FacebookAccount.findOneAndUpdate = async () => ({ syncVersion: 1 });
        FacebookAccount.updateOne = async () => ({ modifiedCount: 1 });

        const origProfileFindOneAndUpdate = CreatorProfile.findOneAndUpdate;
        CreatorProfile.findOneAndUpdate = async () => ({});

        try {
            global.fetch = async () => ({
                ok: true,
                json: async () => ({
                    id: "page_sel_1",
                    name: "Selected Page",
                    username: "selectedpage",
                    followers_count: 200,
                    fan_count: 180
                })
            });

            const ticket = await generateAccountSelectionTicket({
                creatorId,
                accessToken: "VALID_TOKEN_XYZ",
                accounts: [{ id: "page_sel_1", name: "Selected Page", accessToken: "PAGE_TOK" }]
            });

            // 7A. Pre-persistence fencing rejection: lease expired or claimed by another request
            await assert.rejects(
                () => selectAndPersistFacebookAccount({
                    creatorId,
                    ticket,
                    selectedPageId: "page_sel_1",
                    _testHooks: {
                        _afterPrePersistCheck: async () => {
                            // Invalidate claim during hook
                            inMemoryState.claimExpiresAt = new Date(Date.now() - 1000);
                        }
                    }
                }),
                /Selection ticket claim was superseded or expired before persistence|Selection ticket claim lease was superseded or expired before finalization|Selection ticket claim has expired or was reclaimed/
            );

            // Claim should be released after failure so creator can retry
            assert.strictEqual(inMemoryState.isCompleted, false);

            // 7B. Successful selection and finalization
            inMemoryState.isConsumed = false;
            inMemoryState.claimExpiresAt = null;

            const successResult = await selectAndPersistFacebookAccount({
                creatorId,
                ticket,
                selectedPageId: "page_sel_1"
            });

            assert.strictEqual(successResult.success, true);
            assert.strictEqual(successResult.account.pageId, "page_sel_1");
            assert.strictEqual(inMemoryState.isCompleted, true, "OAuthState must be marked completed");

            // 7C. Replaying the completed ticket is permanently blocked
            await assert.rejects(
                () => selectAndPersistFacebookAccount({
                    creatorId,
                    ticket,
                    selectedPageId: "page_sel_1"
                }),
                /Selection ticket has already been used/
            );
        } finally {
            FacebookOAuthState.findOne = origFindOne;
            FacebookOAuthState.findOneAndUpdate = origFindOneAndUpdate;
            FacebookOAuthState.updateOne = origUpdateOne;
            FacebookAccount.findOne = origAccountFindOne;
            FacebookAccount.findOneAndUpdate = origAccountFindOneAndUpdate;
            FacebookAccount.updateOne = origAccountUpdateOne;
            CreatorProfile.findOneAndUpdate = origProfileFindOneAndUpdate;
            global.fetch = origFetch;
        }
    });

    // 8. Account Details, Metrics Refresh & Meta Code 190 Invalidation
    await t.test("8. Account Details, Metrics Refresh & Meta Code 190 (EXPIRED)", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const origFindOne = FacebookAccount.findOne;
        const origFind = FacebookAccount.find;
        const origProfileFindOne = FacebookProfile.findOne;
        const origUpdateOne = FacebookAccount.updateOne;
        const origProfileUpdateOne = CreatorProfile.updateOne;

        try {
            // 8A. getConnectedFacebookAccount
            const encToken = encryptToken("test_page_token");
            FacebookAccount.find = () => ({
                select: () => ({ sort: () => ({
                    lean: async () => ([{
                        creator: creatorId,
                        pageId: "page_123",
                        pageName: "My Creative Page",
                        username: "mycreativepage",
                        followersCount: 1200,
                        fanCount: 1150,
                        status: "CONNECTED",
                        encryptedPageAccessToken: encToken
                    }])
                }) })
            });
            FacebookProfile.findOne = () => ({ select: () => ({ lean: async () => null }) });

            const accountData = await getConnectedFacebookAccount(creatorId);
            assert.strictEqual(accountData.isConnected, true);
            assert.strictEqual(accountData.account.pageId, "page_123");
            assert.strictEqual(accountData.account.encryptedPageAccessToken, undefined, "Encrypted token must never be exposed");
            assert.strictEqual(accountData.account.followersCount, 1200);

            // 8B. Meta Code 190 detection (classifyMetaError)
            const metaErrorPayload = {
                error: {
                    message: "Session has expired",
                    type: "OAuthException",
                    code: 190,
                    error_subcode: 463
                }
            };
            const classified = classifyMetaError(metaErrorPayload);
            assert.strictEqual(classified.isInvalidToken, true);
            assert.strictEqual(classified.code, 190);
            assert.strictEqual(classified.subcode, 463);
            assert.match(classified.userFriendlyReason, /expired/);

            // 8C. Disconnect Facebook Page
            let disconnectUpdate = null;
            FacebookAccount.findOne = (query) => query?.status === "CONNECTED"
              ? { sort: async () => null }
              : Promise.resolve({
                _id: new mongoose.Types.ObjectId(),
                creator: creatorId,
                status: "CONNECTED"
            });
            FacebookAccount.updateOne = async (filter, update) => {
                disconnectUpdate = update.$set;
                return { modifiedCount: 1 };
            };
            FacebookAccount.findOne = (query) => query?.status === "CONNECTED" ? { sort: async () => null } : Promise.resolve({
                _id: new mongoose.Types.ObjectId(), creator: creatorId, status: "CONNECTED"
            });
            FacebookAccount.findOneAndUpdate = undefined;
            FacebookAccount.find = () => ({ sort: async () => null });
            FacebookProfile.findOne = () => ({ select: () => ({ lean: async () => null }) });
            let profileReset = null;
            CreatorProfile.updateOne = async (filter, update) => {
                profileReset = update.$set;
                return { modifiedCount: 1 };
            };

            const discRes = await disconnectFacebookAccount(creatorId);
            assert.strictEqual(discRes.success, true);
            assert.strictEqual(disconnectUpdate.status, "DISCONNECTED");
            assert.ok(profileReset["socialLinks.facebook"] !== undefined);
        } finally {
            FacebookAccount.findOne = origFindOne;
            FacebookAccount.find = origFind;
            FacebookProfile.findOne = origProfileFindOne;
            FacebookAccount.updateOne = origUpdateOne;
            CreatorProfile.updateOne = origProfileUpdateOne;
        }
    });

    // 9. Route Registration Verification
    await t.test("9. Facebook Router Routes Verification", () => {
        const routes = facebookRouter.stack
            .filter((r) => r.route)
            .map((r) => ({
                path: r.route.path,
                methods: Object.keys(r.route.methods)
            }));

        const expectedEndpoints = [
            { path: "/pending-accounts", method: "post" },
            { path: "/pending-pages", method: "post" },
            { path: "/select-account", method: "post" },
            { path: "/select-page", method: "post" },
            { path: "/connect", method: "get" },
            { path: "/account", method: "get" },
            { path: "/refresh", method: "post" },
            { path: "/sync", method: "post" },
            { path: "/disconnect", method: "post" },
            { path: "/pages/:pageId/refresh", method: "post" },
            { path: "/pages/:pageId", method: "delete" },
            { path: "/profile/disconnect", method: "post" },
            { path: "/callback", method: "get" }
        ];

        for (const expected of expectedEndpoints) {
            const found = routes.find(
                (r) => r.path === expected.path && r.methods.includes(expected.method)
            );
            assert.ok(found, `Route ${expected.method.toUpperCase()} ${expected.path} must be registered on Facebook router`);
        }
    });

    // 10. Self-Healing Reconciliation
    await t.test("10. Self-Healing: needsProfileSync triggers automatic CreatorProfile reconciliation", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const origFindOne = FacebookAccount.findOne;
        const origFind = FacebookAccount.find;
        const origProfileFindOne = FacebookProfile.findOne;
        const origUpdateOne = FacebookAccount.updateOne;
        const origProfileFindOneAndUpdate = CreatorProfile.findOneAndUpdate;

        let healedFlagCleared = false;
        let profileSyncUrl = null;

        FacebookAccount.find = () => ({
            select: () => ({ sort: () => ({
                        lean: async () => ([{
                            creator: creatorId,
                            pageId: "page_healed_1",
                            pageName: "Healed Page",
                            username: "healedpage",
                            pageUrl: "https://facebook.com/healedpage",
                            status: "CONNECTED",
                            needsProfileSync: true,
                            syncVersion: 2
                        }])
                    }) })
        });
        FacebookProfile.findOne = () => ({ select: () => ({ lean: async () => null }) });

        FacebookAccount.updateOne = async (filter, update) => {
            if (update.$set?.needsProfileSync === false) {
                healedFlagCleared = true;
            }
            return { modifiedCount: 1 };
        };

        CreatorProfile.findOneAndUpdate = async (filter, update) => {
            profileSyncUrl = update.$set?.["socialLinks.facebook"];
            return { user: creatorId, ...update.$set };
        };

        try {
            const result = await getConnectedFacebookAccount(creatorId);
            assert.strictEqual(result.isConnected, true);
            assert.strictEqual(result.account.needsProfileSync, false, "needsProfileSync flag should be healed to false");
            assert.strictEqual(profileSyncUrl, "https://facebook.com/healedpage");
            assert.strictEqual(healedFlagCleared, true, "FacebookAccount needsProfileSync should be updated in DB");
        } finally {
            FacebookAccount.findOne = origFindOne;
            FacebookAccount.find = origFind;
            FacebookProfile.findOne = origProfileFindOne;
            FacebookAccount.updateOne = origUpdateOne;
            CreatorProfile.findOneAndUpdate = origProfileFindOneAndUpdate;
        }
    });

    // 11. OAuth Callback: Ticket Generation Failure Handling
    await t.test("11. processFacebookOAuthCallback: Persists multiple authorized Pages in one unified OAuth flow", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const origFetch = global.fetch;
        const origFindOne = FacebookOAuthState.findOne;
        const origFindOneAndUpdate = FacebookOAuthState.findOneAndUpdate;
        const origCreate = FacebookOAuthState.create;
        const origProfileUpsert = FacebookProfile.findOneAndUpdate;
        const origAccountFindOne = FacebookAccount.findOne;
        const origAccountUpdateOne = FacebookAccount.updateOne;
        const origAccountUpsert = FacebookAccount.findOneAndUpdate;
        const origCreatorProfileUpsert = CreatorProfile.findOneAndUpdate;
        const origCreatorProfileUpdateOne = CreatorProfile.updateOne;

        FacebookOAuthState.create = async (doc) => doc;
        FacebookOAuthState.findOne = async () => null;
        const state = await generateOAuthState(creatorId, "onboarding");

        FacebookOAuthState.findOneAndUpdate = async () => ({
            creator: creatorId,
            origin: "onboarding"
        });
        FacebookProfile.findOneAndUpdate = async (_filter, update) => update.$set;

        const savedPages = [];
        FacebookAccount.findOne = async () => null;
        FacebookAccount.updateOne = async () => ({ modifiedCount: 1 });
        FacebookAccount.findOneAndUpdate = async (filter, update) => {
            const doc = { ...filter, ...update.$set, syncVersion: 1 };
            savedPages.push(doc);
            return doc;
        };
        CreatorProfile.findOneAndUpdate = async () => ({ user: creatorId });
        CreatorProfile.updateOne = async () => ({ modifiedCount: 1 });

        global.fetch = async (url) => {
            const u = url.toString();
            if (u.includes("oauth/access_token")) {
                return {
                    ok: true,
                    json: async () => ({ access_token: "USER_TOK", token_type: "bearer", expires_in: 3600 })
                };
            }
            if (u.includes("debug_token")) {
                return { ok: true, json: async () => ({ data: { is_valid: true, type: "USER", scopes: ["public_profile", "pages_show_list"] } }) };
            }
            if (u.includes("me/permissions")) {
                return { ok: true, json: async () => ({ data: [{ permission: "public_profile", status: "granted" }, { permission: "pages_show_list", status: "granted" }] }) };
            }
            if (u.includes("/me?")) {
                return { ok: true, json: async () => ({ id: "u1", name: "Test Creator", picture: { data: { url: "https://example.test/u.jpg" } } }) };
            }
            if (u.includes("me/accounts")) {
                return {
                    ok: true,
                    json: async () => ({
                        data: [
                            { id: "p1", name: "Page 1", access_token: "T1", link: "https://facebook.com/p1" },
                            { id: "p2", name: "Page 2", access_token: "T2", link: "https://facebook.com/p2" }
                        ]
                    })
                };
            }
            if (u.includes("/p1?") || u.includes("/p2?")) {
                const pid = u.includes("/p1?") ? "p1" : "p2";
                return { ok: true, json: async () => ({ id: pid, name: `Page ${pid}`, link: `https://facebook.com/${pid}`, followers_count: 100, fan_count: 80 }) };
            }
            return { ok: false };
        };

        try {
            const result = await processFacebookOAuthCallback({
                code: "valid_code_test",
                state
            });

            assert.strictEqual(result.success, true);
            assert.strictEqual(result.connectedPagesCount, 2);
            assert.strictEqual(savedPages.length, 2);
            assert.ok(result.redirectUrl.includes("/creator/onboarding?facebook=connected"));
            assert.ok(!result.redirectUrl.includes("facebook=multiple_pages"));
        } finally {
            global.fetch = origFetch;
            FacebookOAuthState.findOne = origFindOne;
            FacebookOAuthState.findOneAndUpdate = origFindOneAndUpdate;
            FacebookOAuthState.create = origCreate;
            FacebookProfile.findOneAndUpdate = origProfileUpsert;
            FacebookAccount.findOne = origAccountFindOne;
            FacebookAccount.updateOne = origAccountUpdateOne;
            FacebookAccount.findOneAndUpdate = origAccountUpsert;
            CreatorProfile.findOneAndUpdate = origCreatorProfileUpsert;
            CreatorProfile.updateOne = origCreatorProfileUpdateOne;
        }
    });

    await t.test("12. OAuth connects personal profile when Page discovery is validly empty", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const previousFetch = global.fetch;
        const previousStateCreate = FacebookOAuthState.create;
        const previousStateFindOneAndUpdate = FacebookOAuthState.findOneAndUpdate;
        const previousProfileUpsert = FacebookProfile.findOneAndUpdate;
        FacebookOAuthState.create = async (doc) => doc;
        FacebookOAuthState.findOneAndUpdate = async () => ({ creator: creatorId, origin: "profile" });
        let profileWrite = null;
        FacebookProfile.findOneAndUpdate = async (_filter, update) => { profileWrite = update.$set; return update.$set; };
        const state = await generateOAuthState(creatorId, "profile");
        global.fetch = async (url) => {
            const target = String(url);
            if (target.includes("oauth/access_token")) return { ok: true, json: async () => ({ access_token: "PERSONAL_TOKEN", expires_in: 3600 }) };
            if (target.includes("debug_token")) return { ok: true, json: async () => ({ data: { is_valid: true, type: "USER", scopes: ["public_profile"] } }) };
            if (target.includes("me/permissions")) return { ok: true, json: async () => ({ data: [{ permission: "public_profile", status: "granted" }] }) };
            if (target.includes("/me?")) return { ok: true, json: async () => ({ id: "user_profile_only", name: "Profile Only", picture: { data: { url: "https://example.test/profile.png" } } }) };
            if (target.includes("/me/accounts")) return { ok: true, json: async () => ({ data: [] }) };
            return { ok: false, json: async () => ({}) };
        };
        try {
            const result = await processFacebookOAuthCallback({ code: "temporary_test_code", state });
            assert.equal(result.success, true);
            assert.equal(result.profileOnly, true);
            assert.match(result.redirectUrl, /facebook=profile_connected/);
            assert.equal(profileWrite.facebookUserId, "user_profile_only");
            assert.equal(decryptToken(profileWrite.encryptedUserAccessToken), "PERSONAL_TOKEN");
        } finally {
            global.fetch = previousFetch;
            FacebookOAuthState.create = previousStateCreate;
            FacebookOAuthState.findOneAndUpdate = previousStateFindOneAndUpdate;
            FacebookProfile.findOneAndUpdate = previousProfileUpsert;
        }
    });

    await t.test("Personal Profile disconnect clears its token and leaves Page records alone", async () => {
        const creatorId = new mongoose.Types.ObjectId();
        const previousFindOne = FacebookProfile.findOne;
        const profile = { status: "CONNECTED", encryptedUserAccessToken: encryptToken("profile_token"), save: async () => {} };
        FacebookProfile.findOne = async () => profile;
        try {
            const result = await disconnectFacebookProfile(creatorId);
            assert.equal(result.success, true);
            assert.equal(profile.status, "DISCONNECTED");
            assert.equal(profile.encryptedUserAccessToken, null);
        } finally { FacebookProfile.findOne = previousFindOne; }
    });
});
