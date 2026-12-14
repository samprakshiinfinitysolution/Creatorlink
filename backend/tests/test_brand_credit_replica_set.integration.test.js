import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import BrandCreditBalance from "../src/modules/subscriptions/brandCreditBalance.model.js";
import BrandCreditTransaction from "../src/modules/subscriptions/brandCreditTransaction.model.js";
import Auth from "../src/modules/auth/auth.model.js";
import AuditLog from "../src/modules/admin/audit/audit.model.js";
import Notification from "../src/modules/notifications/notification.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import SubscriptionPlan from "../src/modules/subscriptions/plan.model.js";
import { grantComplimentarySubscriptionService } from "../src/modules/subscriptions/adminSubscription.service.js";
import {
    grantBrandSubscriptionCreditsService,
    deductBrandCreditService,
    expireDueBrandCreditBucketsService,
    adjustBrandCreditsAdminService
} from "../src/modules/subscriptions/brandCredit.service.js";

const MONGODB_TEST_URI = process.env.MONGODB_TEST_URI || "";

test(
    "Brand Credit Replica Set Integration Tests",
    { skip: !MONGODB_TEST_URI ? "MONGODB_TEST_URI is not set" : false },
    async (t) => {
        await mongoose.connect(MONGODB_TEST_URI);
        await Promise.all([BrandCreditTransaction.init(), AuditLog.init(), Notification.init()]);

        t.after(async () => {
            await mongoose.disconnect();
        });

        await t.test("rejects missing or non-transactional session", async () => {
            const brandId = new mongoose.Types.ObjectId();
            const session = await mongoose.startSession();
            try {
                await assert.rejects(
                    () =>
                        grantBrandSubscriptionCreditsService({
                            brandId,
                            allocationType: "monthly",
                            credits: 5,
                            idempotencyKey: `rs_no_tx_${Date.now()}`,
                            session
                        }),
                    /requires an active MongoDB transaction/
                );
            } finally {
                await session.endSession();
            }
        });

        await t.test("rolls back wallet and ledger together on transaction abort", async () => {
            const brandId = new mongoose.Types.ObjectId();
            const session = await mongoose.startSession();
            try {
                await session.withTransaction(async () => {
                    await grantBrandSubscriptionCreditsService({
                        brandId,
                        allocationType: "monthly",
                        credits: 10,
                        idempotencyKey: `rs_rollback_${brandId}`,
                        session
                    });
                    throw new Error("Simulated failure after grant");
                });
            } catch {
                // expected abort
            } finally {
                await session.endSession();
            }

            const wallet = await BrandCreditBalance.findOne({ brand: brandId });
            const txs = await BrandCreditTransaction.find({ brand: brandId });
            assert.equal(wallet, null);
            assert.equal(txs.length, 0);
        });

        await t.test("Brand complimentary retries validate fingerprints, remain atomic, and grant once", async () => {
            const brandId = new mongoose.Types.ObjectId();
            const otherBrandId = new mongoose.Types.ObjectId();
            const adminId = new mongoose.Types.ObjectId();
            const base = `brand_comp_${brandId}`;
            const firstPlanId = new mongoose.Types.ObjectId();
            const secondPlanId = new mongoose.Types.ObjectId();
            const originalAuditCreate = AuditLog.create;

            try {
                await Auth.create([
                    { _id: brandId, name: "Brand A", email: `${brandId}@example.test`, password: "test", role: "brand" },
                    { _id: otherBrandId, name: "Brand B", email: `${otherBrandId}@example.test`, password: "test", role: "brand" },
                    { _id: adminId, name: "Admin", email: `${adminId}@example.test`, password: "test", role: "admin" }
                ]);
                await SubscriptionPlan.create([
                    { _id: firstPlanId, name: "Brand Plan A", slug: `${base}-a`, targetRole: "brand", priceMonthly: 0, priceYearly: 0, monthlyCredits: 10 },
                    { _id: secondPlanId, name: "Brand Plan B", slug: `${base}-b`, targetRole: "brand", priceMonthly: 0, priceYearly: 0, monthlyCredits: 20 }
                ]);

                const args = { brandId, planId: firstPlanId, durationDays: 30, reason: "Support grant", idempotencyKey: `${base}-exact` };
                const first = await grantComplimentarySubscriptionService(adminId, args);
                const datesAfterFirst = [first.currentPeriodStart.getTime(), first.currentPeriodEnd.getTime()];
                const quotaAfterFirst = first.quotaState.toObject ? first.quotaState.toObject() : { ...first.quotaState };
                const exactRetry = await grantComplimentarySubscriptionService(adminId, args);
                assert.equal(exactRetry._id.toString(), first._id.toString());
                assert.deepEqual([exactRetry.currentPeriodStart.getTime(), exactRetry.currentPeriodEnd.getTime()], datesAfterFirst);
                assert.deepEqual(exactRetry.quotaState.toObject ? exactRetry.quotaState.toObject() : { ...exactRetry.quotaState }, quotaAfterFirst);
                assert.equal(exactRetry.planSnapshot.monthlyCredits, 10);
                assert.equal((await BrandCreditBalance.findOne({ brand: brandId })).currentBalance, 10);
                assert.equal(await AuditLog.countDocuments({ targetId: first._id, action: "SUBSCRIPTION_GRANT_COMPLIMENTARY" }), 1);
                assert.equal(await Notification.countDocuments({ idempotencyKey: `brand_complimentary_${args.idempotencyKey}` }), 1);

                const conflictArgs = [
                    { ...args, brandId: otherBrandId },
                    { ...args, planId: secondPlanId },
                    { ...args, durationDays: 45 },
                    { ...args, reason: "Different reason" }
                ];
                for (const conflicting of conflictArgs) {
                    await assert.rejects(
                        () => grantComplimentarySubscriptionService(adminId, conflicting),
                        (error) => error.statusCode === 409
                    );
                }
                await SubscriptionPlan.updateOne({ _id: firstPlanId }, { $set: { monthlyCredits: 11 } });
                await assert.rejects(
                    () => grantComplimentarySubscriptionService(adminId, args),
                    (error) => error.statusCode === 409
                );
                await SubscriptionPlan.updateOne({ _id: firstPlanId }, { $set: { monthlyCredits: 10 } });
                assert.equal((await BrandCreditBalance.findOne({ brand: brandId })).currentBalance, 10);

                const concurrentKey = `${base}-concurrent`;
                const concurrentArgs = { ...args, idempotencyKey: concurrentKey };
                const concurrent = await Promise.all([
                    grantComplimentarySubscriptionService(adminId, concurrentArgs),
                    grantComplimentarySubscriptionService(adminId, concurrentArgs)
                ]);
                assert.equal(concurrent[0]._id.toString(), concurrent[1]._id.toString());
                const concurrentTxs = await BrandCreditTransaction.find({ idempotencyKey: concurrentKey });
                assert.equal(concurrentTxs.length, 1);
                assert.equal(await AuditLog.countDocuments({ "metadata.idempotencyKey": `brand_complimentary_${concurrentKey}` }), 1);
                assert.equal(await Notification.countDocuments({ idempotencyKey: `brand_complimentary_${concurrentKey}` }), 1);

                const rollbackKey = `${base}-rollback`;
                const beforeRollback = {
                    subscriptionCount: await Subscription.countDocuments({ brand: brandId }),
                    transactionCount: await BrandCreditTransaction.countDocuments({ brand: brandId }),
                    auditCount: await AuditLog.countDocuments({ admin: adminId, action: "SUBSCRIPTION_GRANT_COMPLIMENTARY" }),
                    notificationCount: await Notification.countDocuments({ recipient: brandId, type: "subscription_activated" }),
                    balance: (await BrandCreditBalance.findOne({ brand: brandId })).currentBalance
                };
                assert.equal(beforeRollback.balance, 20);
                AuditLog.create = async () => { throw new Error("Simulated audit failure"); };
                await assert.rejects(() => grantComplimentarySubscriptionService(adminId, {
                    ...args,
                    idempotencyKey: rollbackKey,
                    reason: "Rollback test"
                }), /Simulated audit failure/);
                assert.equal(await Subscription.countDocuments({ brand: brandId }), beforeRollback.subscriptionCount);
                assert.equal(await BrandCreditTransaction.countDocuments({ brand: brandId }), beforeRollback.transactionCount);
                assert.equal(await AuditLog.countDocuments({ admin: adminId, action: "SUBSCRIPTION_GRANT_COMPLIMENTARY" }), beforeRollback.auditCount);
                assert.equal(await Notification.countDocuments({ recipient: brandId, type: "subscription_activated" }), beforeRollback.notificationCount);
                assert.equal((await BrandCreditBalance.findOne({ brand: brandId })).currentBalance, 20);
                assert.equal(await BrandCreditTransaction.countDocuments({ idempotencyKey: rollbackKey }), 0);
                assert.equal(await AuditLog.countDocuments({ "metadata.idempotencyKey": `brand_complimentary_${rollbackKey}` }), 0);
                assert.equal(await Notification.countDocuments({ idempotencyKey: `brand_complimentary_${rollbackKey}` }), 0);
            } finally {
                AuditLog.create = originalAuditCreate;
                await Promise.all([
                    Subscription.deleteMany({ brand: { $in: [brandId, otherBrandId] } }),
                    BrandCreditBalance.deleteMany({ brand: { $in: [brandId, otherBrandId] } }),
                    BrandCreditTransaction.deleteMany({ brand: { $in: [brandId, otherBrandId] } }),
                    AuditLog.deleteMany({ admin: adminId }),
                    Notification.deleteMany({ recipient: { $in: [brandId, otherBrandId] } }),
                    SubscriptionPlan.deleteMany({ _id: { $in: [firstPlanId, secondPlanId] } }),
                    Auth.deleteMany({ _id: { $in: [brandId, otherBrandId, adminId] } })
                ]);
            }
        });

        await t.test("handles concurrent deductions and duplicate idempotency keys safely", async () => {
            const brandId = new mongoose.Types.ObjectId();
            const refId = new mongoose.Types.ObjectId();

            const grantSession = await mongoose.startSession();
            try {
                await grantSession.withTransaction(async () => {
                    await grantBrandSubscriptionCreditsService({
                        brandId,
                        allocationType: "monthly",
                        credits: 1,
                        idempotencyKey: `rs_conc_grant_${brandId}`,
                        session: grantSession
                    });
                });
            } finally {
                await grantSession.endSession();
            }

            const runDeduct = async (key) => {
                const s = await mongoose.startSession();
                try {
                    let result;
                    await s.withTransaction(async () => {
                        result = await deductBrandCreditService({
                            brandId,
                            referenceType: "campaign",
                            referenceId: refId,
                            type: "campaign_deduction",
                            idempotencyKey: key,
                            session: s
                        });
                    });
                    return { key, result };
                } finally {
                    await s.endSession();
                }
            };

            const key1 = `rs_conc_d1_${brandId}`;
            const key2 = `rs_conc_d2_${brandId}`;
            const results = await Promise.allSettled([runDeduct(key1), runDeduct(key2)]);
            const fulfilled = results.filter((r) => r.status === "fulfilled");
            assert.equal(fulfilled.length, 1);

            const winningKey = fulfilled[0].value.key;
            const dup = await runDeduct(winningKey);
            assert.equal(dup.result.idempotent, true);

            const wallet = await BrandCreditBalance.findOne({ brand: brandId });
            assert.equal(wallet.currentBalance, 0);

            const deductionTxCount = await BrandCreditTransaction.countDocuments({
                brand: brandId,
                type: "campaign_deduction"
            });
            assert.equal(deductionTxCount, 1);
        });

        await t.test("rolls back expiry transaction on failure", async () => {
            const brandId = new mongoose.Types.ObjectId();
            const past = new Date(Date.now() - 60000);

            const s1 = await mongoose.startSession();
            try {
                await s1.withTransaction(async () => {
                    await grantBrandSubscriptionCreditsService({
                        brandId,
                        allocationType: "trial",
                        credits: 5,
                        expiresAt: past,
                        idempotencyKey: `rs_exp_grant_${brandId}`,
                        session: s1
                    });
                });
            } finally {
                await s1.endSession();
            }

            const s2 = await mongoose.startSession();
            try {
                await s2.withTransaction(async () => {
                    await expireDueBrandCreditBucketsService({ brandId, session: s2 });
                    throw new Error("Simulated expiry failure");
                });
            } catch {
                // expected abort
            } finally {
                await s2.endSession();
            }

            const wallet = await BrandCreditBalance.findOne({ brand: brandId });
            assert.equal(wallet.currentBalance, 5);
            assert.equal(wallet.buckets[0].status, "active");

            const expiredTxCount = await BrandCreditTransaction.countDocuments({
                brand: brandId,
                type: "subscription_expired"
            });
            assert.equal(expiredTxCount, 0);
        });
    }
);
