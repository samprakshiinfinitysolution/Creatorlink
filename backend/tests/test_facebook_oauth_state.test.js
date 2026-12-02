import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import mongoose from "mongoose";

// Set test environment variables
process.env.NODE_ENV = "test";
process.env.ACCESS_TOKEN_SECRET = "test-secret-key-at-least-32-chars-long-12345";
process.env.TOKEN_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";

test("Facebook OAuth State Complete Lifecycle & Fencing Suite", async (t) => {
    const FacebookOAuthState = (await import("../src/modules/creator/facebook/facebookOAuthState.model.js")).default;
    const {
        generateOAuthState: generateFbOAuthState,
        consumeOAuthState: consumeFbOAuthState,
        getVerifiedOriginFromState: getVerifiedOriginFromFbState,
        acquireOAuthStateClaim,
        verifyActiveClaim,
        releaseOAuthStateClaim,
        finalizeOAuthState,
        generateAccountSelectionTicket,
        parseAndVerifySelectionTicket
    } = await import("../src/modules/creator/facebook/facebookOAuthState.helper.js");

    const InstagramOAuthState = (await import("../src/modules/creator/instagram/instagramOAuthState.model.js")).default;
    const {
        generateOAuthState: generateIgOAuthState,
        consumeOAuthState: consumeIgOAuthState
    } = await import("../src/modules/creator/instagram/instagramOAuthState.helper.js");

    // 1. Schema and Index Verification
    await t.test("1. Schema & Index Deduplication Verification", () => {
        const schema = FacebookOAuthState.schema;
        assert.strictEqual(FacebookOAuthState.modelName, "FacebookOAuthState");
        assert.ok(schema.path("creator"), "creator field missing");
        assert.ok(schema.path("nonceHash"), "nonceHash field missing");
        assert.ok(schema.path("expiresAt"), "expiresAt field missing");
        assert.ok(schema.path("isConsumed"), "isConsumed field missing");
        assert.ok(schema.path("consumedAt"), "consumedAt field missing");
        assert.ok(schema.path("claimId"), "claimId field missing");
        assert.ok(schema.path("claimExpiresAt"), "claimExpiresAt field missing");
        assert.ok(schema.path("isCompleted"), "isCompleted field missing");
        assert.ok(schema.path("completedAt"), "completedAt field missing");

        const indexes = schema.indexes();
        const ttlIndex = indexes.find(idx => idx[0].expiresAt === 1 && idx[1]?.expireAfterSeconds === 0);
        assert.ok(ttlIndex, "TTL index on expiresAt with expireAfterSeconds: 0 is missing");

        assert.strictEqual(schema.path("nonceHash").options.unique, true, "nonceHash must be unique");
    });

    // 2. Strict Input Validation & Edge Cases
    await t.test("2. Strict Input Validations", async () => {
        const validCreatorId = new mongoose.Types.ObjectId().toString();

        await assert.rejects(
            () => generateFbOAuthState("not_a_valid_id"),
            /Invalid creatorId: creatorId must be a valid MongoDB ObjectId/
        );
        await assert.rejects(
            () => generateFbOAuthState(""),
            /creatorId is required/
        );

        const originalSecret = process.env.ACCESS_TOKEN_SECRET;
        delete process.env.ACCESS_TOKEN_SECRET;
        delete process.env.FACEBOOK_OAUTH_STATE_SECRET;
        delete process.env.OAUTH_STATE_SECRET;

        let errorThrown = false;
        try {
            await generateFbOAuthState(validCreatorId);
        } catch (err) {
            assert.match(err.message, /ACCESS_TOKEN_SECRET is missing/);
            errorThrown = true;
        }
        assert.strictEqual(errorThrown, true);
        process.env.ACCESS_TOKEN_SECRET = originalSecret;

        await assert.rejects(
            () => consumeFbOAuthState("a".repeat(513)),
            /exceeds maximum allowed length/
        );

        await assert.rejects(
            () => consumeFbOAuthState("not_base64_json!@#$"),
            /Malformed OAuth state parameter/
        );

        const nonObjectJson = Buffer.from(JSON.stringify(["an", "array"]), "utf8").toString("base64url");
        await assert.rejects(
            () => consumeFbOAuthState(nonObjectJson),
            /state payload must be a JSON object/
        );
    });

    // 3. Cross-Provider Cryptographic Isolation
    await t.test("3. Cross-Provider Cryptographic Isolation (Facebook vs Instagram)", async () => {
        const testCreatorId = new mongoose.Types.ObjectId();
        const fbDocs = new Map();
        const igDocs = new Map();

        const origFbCreate = FacebookOAuthState.create;
        const origFbFindOneAndUpdate = FacebookOAuthState.findOneAndUpdate;
        const origFbFindOne = FacebookOAuthState.findOne;

        FacebookOAuthState.create = async (doc) => {
            fbDocs.set(doc.nonceHash, { ...doc, _id: new mongoose.Types.ObjectId() });
            return doc;
        };
        FacebookOAuthState.findOneAndUpdate = async (filter, update) => {
            const doc = fbDocs.get(filter.nonceHash);
            if (doc && !doc.isConsumed && doc.creator === filter.creator) {
                doc.isConsumed = true;
                doc.consumedAt = new Date();
                return doc;
            }
            return null;
        };
        FacebookOAuthState.findOne = async (filter) => fbDocs.get(filter.nonceHash) || null;

        const origIgCreate = InstagramOAuthState.create;
        const origIgFindOneAndUpdate = InstagramOAuthState.findOneAndUpdate;
        const origIgFindOne = InstagramOAuthState.findOne;

        InstagramOAuthState.create = async (doc) => {
            igDocs.set(doc.nonceHash, { ...doc, _id: new mongoose.Types.ObjectId() });
            return doc;
        };
        InstagramOAuthState.findOneAndUpdate = async (filter, update) => {
            const doc = igDocs.get(filter.nonceHash);
            if (doc && !doc.isConsumed && doc.creator === filter.creator) {
                doc.isConsumed = true;
                doc.consumedAt = new Date();
                return doc;
            }
            return null;
        };
        InstagramOAuthState.findOne = async (filter) => igDocs.get(filter.nonceHash) || null;

        try {
            // Generate Facebook state
            const fbState = await generateFbOAuthState(testCreatorId, "settings");

            // Attempt to consume Facebook state on Instagram endpoint -> MUST FAIL
            await assert.rejects(
                () => consumeIgOAuthState(fbState),
                /Invalid OAuth state signature\. Potential CSRF or tampering detected\./,
                "Instagram must reject Facebook OAuth state due to distinct HMAC purpose tag"
            );

            // Generate Instagram state
            const igState = await generateIgOAuthState(testCreatorId, "settings");

            // Attempt to consume Instagram state on Facebook endpoint -> MUST FAIL
            await assert.rejects(
                () => consumeFbOAuthState(igState),
                /Invalid OAuth state signature\. Potential CSRF or tampering detected\./,
                "Facebook must reject Instagram OAuth state due to distinct HMAC purpose tag"
            );

            // Verify Facebook state consumed successfully by Facebook
            const fbConsumed = await consumeFbOAuthState(fbState);
            assert.strictEqual(fbConsumed.creatorId, testCreatorId.toString());

            // Verify Instagram state consumed successfully by Instagram
            const igConsumed = await consumeIgOAuthState(igState);
            assert.strictEqual(igConsumed.creatorId, testCreatorId.toString());
        } finally {
            FacebookOAuthState.create = origFbCreate;
            FacebookOAuthState.findOneAndUpdate = origFbFindOneAndUpdate;
            FacebookOAuthState.findOne = origFbFindOne;

            InstagramOAuthState.create = origIgCreate;
            InstagramOAuthState.findOneAndUpdate = origIgFindOneAndUpdate;
            InstagramOAuthState.findOne = origIgFindOne;
        }
    });

    // 4. In-Memory Mocked Lifecycle Tests: Atomic Claiming, Leases, and Crash Recovery
    await t.test("4. [Mocked] Atomic Claiming, Lease Expiry, and Crash Recovery", async () => {
        const testCreatorId = new mongoose.Types.ObjectId().toString();
        const nonceHash = "a".repeat(64);
        let mockDoc = {
            creator: testCreatorId,
            nonceHash,
            expiresAt: new Date(Date.now() + 600000),
            isConsumed: false,
            claimId: null,
            consumedAt: null,
            claimExpiresAt: null,
            isCompleted: false,
            completedAt: null
        };

        const origFindOneAndUpdate = FacebookOAuthState.findOneAndUpdate;
        const origFindOne = FacebookOAuthState.findOne;

        FacebookOAuthState.findOneAndUpdate = async (filter, update) => {
            const now = new Date();
            if (filter.nonceHash !== mockDoc.nonceHash) return null;
            if (filter.creator !== mockDoc.creator) return null;
            if (filter.expiresAt?.$gt && mockDoc.expiresAt <= filter.expiresAt.$gt) return null;
            if (filter.isCompleted?.$ne && mockDoc.isCompleted === true) return null;

            // Fencing filter check (for finalize/verify)
            if (filter.claimId && filter.claimId !== mockDoc.claimId) return null;
            if (filter.claimExpiresAt?.$gt && (!mockDoc.claimExpiresAt || mockDoc.claimExpiresAt <= now)) return null;

            // $or filter check (for acquireClaim)
            if (filter.$or) {
                const matchesOr = filter.$or.some(clause => {
                    if (clause.isConsumed === false && mockDoc.isConsumed === false) return true;
                    if (clause.isConsumed === true && mockDoc.isConsumed === true && mockDoc.claimExpiresAt <= now) return true;
                    return false;
                });
                if (!matchesOr) return null;
            }

            Object.assign(mockDoc, update.$set);
            return { ...mockDoc };
        };

        FacebookOAuthState.findOne = async (filter) => {
            const now = new Date();
            if (filter.nonceHash !== mockDoc.nonceHash) return null;
            if (filter.creator && filter.creator !== mockDoc.creator) return null;
            if (filter.claimId && filter.claimId !== mockDoc.claimId) return null;
            if (filter.claimExpiresAt?.$gt && (!mockDoc.claimExpiresAt || mockDoc.claimExpiresAt <= now)) return null;
            if (filter.expiresAt?.$gt && mockDoc.expiresAt <= filter.expiresAt.$gt) return null;
            if (filter.isCompleted?.$ne && mockDoc.isCompleted === true) return null;
            return { ...mockDoc };
        };

        try {
            // A. Acquire Claim 1 (Request A)
            const claimA = await acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId, leaseDurationMs: 50 });
            assert.strictEqual(claimA.success, true);
            assert.strictEqual(typeof claimA.claimId, "string");
            assert.strictEqual(mockDoc.isConsumed, true);
            assert.strictEqual(mockDoc.claimId, claimA.claimId);

            // B. Request B attempts to claim while lease A is active -> MUST BE REJECTED
            await assert.rejects(
                () => acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId }),
                /currently being processed by another request/
            );

            // C. Wait for lease A to expire (simulating slow server or crash)
            await new Promise(r => setTimeout(r, 60));

            // D. Request B reclaims expired lease -> SUCCEEDS (Crash Recovery)
            const claimB = await acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId, leaseDurationMs: 60000 });
            assert.strictEqual(claimB.success, true);
            assert.notStrictEqual(claimB.claimId, claimA.claimId);
            assert.strictEqual(mockDoc.claimId, claimB.claimId);

            // E. Stale Request A checks its active lease -> FAILS / returns null
            const activeLeaseA = await verifyActiveClaim({ nonceHash, creatorId: testCreatorId, claimId: claimA.claimId });
            assert.strictEqual(activeLeaseA, null, "Stale claimId must be rejected by fencing check");

            // F. Active Request B checks its lease -> SUCCEEDS
            const activeLeaseB = await verifyActiveClaim({ nonceHash, creatorId: testCreatorId, claimId: claimB.claimId });
            assert.ok(activeLeaseB, "Active claimId must be confirmed");

        } finally {
            FacebookOAuthState.findOneAndUpdate = origFindOneAndUpdate;
            FacebookOAuthState.findOne = origFindOne;
        }
    });

    // 5. In-Memory Mocked Lifecycle Tests: Stale Claim Fencing, Release, and Completion Protection
    await t.test("5. [Mocked] Stale Claim Fencing, Release Protection, and Completion", async () => {
        const testCreatorId = new mongoose.Types.ObjectId().toString();
        const nonceHash = "b".repeat(64);
        let mockDoc = {
            creator: testCreatorId,
            nonceHash,
            expiresAt: new Date(Date.now() + 600000),
            isConsumed: true,
            claimId: "claim_B_active",
            consumedAt: new Date(),
            claimExpiresAt: new Date(Date.now() + 60000),
            isCompleted: false,
            completedAt: null
        };

        const origUpdateOne = FacebookOAuthState.updateOne;
        const origFindOneAndUpdate = FacebookOAuthState.findOneAndUpdate;
        const origFindOne = FacebookOAuthState.findOne;

        FacebookOAuthState.updateOne = async (filter, update) => {
            const now = new Date();
            if (filter.nonceHash !== mockDoc.nonceHash) return { modifiedCount: 0 };
            if (filter.creator !== mockDoc.creator) return { modifiedCount: 0 };
            if (filter.claimId && filter.claimId !== mockDoc.claimId) return { modifiedCount: 0 };
            if (filter.isCompleted?.$ne && mockDoc.isCompleted === true) return { modifiedCount: 0 };
            if (filter.expiresAt?.$gt && mockDoc.expiresAt <= now) return { modifiedCount: 0 };

            Object.assign(mockDoc, update.$set);
            return { modifiedCount: 1 };
        };

        FacebookOAuthState.findOneAndUpdate = async (filter, update) => {
            const now = new Date();
            if (filter.nonceHash !== mockDoc.nonceHash) return null;
            if (filter.creator !== mockDoc.creator) return null;
            if (filter.claimId && filter.claimId !== mockDoc.claimId) return null;
            if (filter.isCompleted?.$ne && mockDoc.isCompleted === true) return null;
            if (filter.claimExpiresAt?.$gt && (!mockDoc.claimExpiresAt || mockDoc.claimExpiresAt <= now)) return null;
            if (filter.expiresAt?.$gt && mockDoc.expiresAt <= now) return null;

            Object.assign(mockDoc, update.$set);
            return { ...mockDoc };
        };

        FacebookOAuthState.findOne = async () => ({ ...mockDoc });

        try {
            // A. Stale Request A with "claim_A_expired" attempts to release the claim -> FAILS
            const releasedByStale = await releaseOAuthStateClaim({
                nonceHash,
                creatorId: testCreatorId,
                claimId: "claim_A_expired"
            });
            assert.strictEqual(releasedByStale, false, "Stale request cannot release new request's claim");
            assert.strictEqual(mockDoc.claimId, "claim_B_active", "Active claimId must not be cleared");

            // B. Stale Request A attempts to finalize -> THROWS 403
            await assert.rejects(
                () => finalizeOAuthState({
                    nonceHash,
                    creatorId: testCreatorId,
                    claimId: "claim_A_expired"
                }),
                /Failed to finalize Facebook OAuth state: claim lease expired, completed, or was superseded/
            );

            // C. Active Request B finalizes -> SUCCEEDS
            const finalized = await finalizeOAuthState({
                nonceHash,
                creatorId: testCreatorId,
                claimId: "claim_B_active"
            });
            assert.strictEqual(finalized.isCompleted, true);
            assert.ok(mockDoc.isCompleted === true);

            // D. Once completed, a new claim attempt CAN NEVER SUCCEED
            await assert.rejects(
                () => acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId }),
                /has already been used/
            );

        } finally {
            FacebookOAuthState.updateOne = origUpdateOne;
            FacebookOAuthState.findOneAndUpdate = origFindOneAndUpdate;
            FacebookOAuthState.findOne = origFindOne;
        }
    });

    // 6. Facebook Selection Ticket Generation and Cryptographic Verification
    await t.test("6. [Mocked] Facebook Selection Ticket Generation & Verification", async () => {
        const testCreatorId = new mongoose.Types.ObjectId();
        const rawNonce = crypto.randomBytes(32).toString("hex");
        const nonceHash = crypto.createHash("sha256").update(rawNonce).digest("hex");

        let mockDoc = {
            creator: testCreatorId.toString(),
            nonceHash,
            expiresAt: new Date(Date.now() + 600000),
            isConsumed: false,
            isCompleted: false
        };

        const origCreate = FacebookOAuthState.create;
        const origFindOne = FacebookOAuthState.findOne;

        FacebookOAuthState.create = async (doc) => { mockDoc = { ...doc }; return mockDoc; };
        FacebookOAuthState.findOne = async () => ({ ...mockDoc });

        try {
            const accounts = [
                { id: "page_123", name: "Fashion Brand Page", category: "Apparel" },
                { id: "page_456", name: "Creator Studio", category: "Media" }
            ];

            const ticket = await generateAccountSelectionTicket({
                creatorId: testCreatorId,
                accessToken: "EAAB_test_facebook_token_12345",
                accounts,
                rawNonce,
                origin: "settings"
            });

            assert.strictEqual(typeof ticket, "string");

            // Successful parse and verification
            const { payload, nonceHash: parsedNonceHash } = await parseAndVerifySelectionTicket(ticket, testCreatorId);
            assert.strictEqual(parsedNonceHash, nonceHash);
            assert.strictEqual(payload.c, testCreatorId.toString());
            assert.strictEqual(payload.t, "EAAB_test_facebook_token_12345");
            assert.deepStrictEqual(payload.acc, accounts);

            // Creator mismatch rejected
            const otherCreatorId = new mongoose.Types.ObjectId();
            await assert.rejects(
                () => parseAndVerifySelectionTicket(ticket, otherCreatorId),
                /Selection ticket was issued to a different creator/
            );

            // Tampered signature rejected
            const decoded = Buffer.from(ticket, "base64url").toString("utf8");
            const parsed = JSON.parse(decoded);
            parsed.s = "f".repeat(64); // Tampered signature
            const tamperedTicket = Buffer.from(JSON.stringify(parsed), "utf8").toString("base64url");

            await assert.rejects(
                () => parseAndVerifySelectionTicket(tamperedTicket, testCreatorId),
                /Invalid or tampered selection ticket signature/
            );

        } finally {
            FacebookOAuthState.create = origCreate;
            FacebookOAuthState.findOne = origFindOne;
        }
    });

    // 7. Concurrency Race on Claim Acquisition
    await t.test("7. [Mocked] Simultaneous Concurrent Claim Acquisition", async () => {
        const testCreatorId = new mongoose.Types.ObjectId().toString();
        const nonceHash = "c".repeat(64);
        let mockDoc = {
            creator: testCreatorId,
            nonceHash,
            expiresAt: new Date(Date.now() + 600000),
            isConsumed: false,
            claimId: null,
            claimExpiresAt: null,
            isCompleted: false
        };

        const origFindOneAndUpdate = FacebookOAuthState.findOneAndUpdate;
        const origFindOne = FacebookOAuthState.findOne;

        // Atomic compare-and-swap simulation
        FacebookOAuthState.findOneAndUpdate = async (filter, update) => {
            const now = new Date();
            if (filter.nonceHash !== mockDoc.nonceHash) return null;
            if (filter.creator !== mockDoc.creator) return null;
            if (filter.isCompleted?.$ne && mockDoc.isCompleted === true) return null;

            // Atomic condition: only one can claim unconsumed state
            if (mockDoc.isConsumed === true && (!mockDoc.claimExpiresAt || mockDoc.claimExpiresAt > now)) {
                return null;
            }

            Object.assign(mockDoc, update.$set);
            return { ...mockDoc };
        };

        FacebookOAuthState.findOne = async () => ({ ...mockDoc });

        try {
            // 5 simultaneous requests attempting to claim
            const attempts = await Promise.allSettled([
                acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId }),
                acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId }),
                acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId }),
                acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId }),
                acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId })
            ]);

            const fulfilled = attempts.filter(a => a.status === "fulfilled");
            const rejected = attempts.filter(a => a.status === "rejected");

            assert.strictEqual(fulfilled.length, 1, "Exactly one request must acquire the claim");
            assert.strictEqual(rejected.length, 4, "All 4 other concurrent requests must be rejected");
            for (const r of rejected) {
                assert.match(r.reason.message, /currently being processed by another request/);
            }

        } finally {
            FacebookOAuthState.findOneAndUpdate = origFindOneAndUpdate;
            FacebookOAuthState.findOne = origFindOne;
        }
    });

    // 8. Real MongoDB Replica Set Integration Test (Only executes when MONGODB_TEST_URI is configured)
    await t.test("8. [Real MongoDB Replica Set] Live Transaction & Fencing Integration", async (subT) => {
        const testUri = process.env.MONGODB_TEST_URI || process.env.MONGO_URI_TEST || process.env.TEST_MONGO_URI;

        if (!testUri) {
            subT.skip("Real MongoDB replica set integration skipped: MONGODB_TEST_URI is not configured in environment");
            return;
        }

        let isConnected = false;
        const testCreatorId = new mongoose.Types.ObjectId();
        const nonceHash = crypto.randomBytes(32).toString("hex");

        try {
            await mongoose.connect(testUri);
            isConnected = true;

            // Check if connected instance supports transactions
            let supportsTransactions = false;
            let session = null;
            try {
                session = await mongoose.startSession();
                session.startTransaction();
                supportsTransactions = true;
            } catch {
                supportsTransactions = false;
            } finally {
                if (session) {
                    await session.abortTransaction().catch(() => {});
                    session.endSession();
                }
            }

            if (!supportsTransactions) {
                subT.skip("Target MongoDB instance does not support replica set multi-document transactions");
                return;
            }

            // Create live state in real MongoDB
            const expiresAt = new Date(Date.now() + 600000);
            await FacebookOAuthState.create({
                creator: testCreatorId,
                nonceHash,
                expiresAt,
                isConsumed: false,
                isCompleted: false
            });

            // 1. Acquire live claim
            const claim = await acquireOAuthStateClaim({ nonceHash, creatorId: testCreatorId });
            assert.strictEqual(claim.success, true);
            assert.ok(claim.claimId);

            // 2. Perform transactional finalize
            const txSession = await mongoose.startSession();
            try {
                txSession.startTransaction();

                const verified = await verifyActiveClaim({
                    nonceHash,
                    creatorId: testCreatorId,
                    claimId: claim.claimId,
                    session: txSession
                });
                assert.ok(verified, "Claim must be active within live transaction");

                const finalized = await finalizeOAuthState({
                    nonceHash,
                    creatorId: testCreatorId,
                    claimId: claim.claimId,
                    session: txSession
                });
                assert.strictEqual(finalized.isCompleted, true);

                await txSession.commitTransaction();
            } catch (txErr) {
                await txSession.abortTransaction().catch(() => {});
                throw txErr;
            } finally {
                txSession.endSession();
            }

            // Verify finalized state in database
            const docInDb = await FacebookOAuthState.findOne({ nonceHash });
            assert.strictEqual(docInDb.isCompleted, true);

        } finally {
            try {
                if (isConnected) {
                    await FacebookOAuthState.deleteMany({ creator: testCreatorId });
                    await mongoose.disconnect();
                }
            } catch (cleanErr) {
                console.error("[Test Cleanup Error]:", cleanErr.message);
            }
        }
    });
});
