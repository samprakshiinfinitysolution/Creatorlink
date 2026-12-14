import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";

import BrandCreditBalance from "../src/modules/subscriptions/brandCreditBalance.model.js";
import BrandCreditTransaction from "../src/modules/subscriptions/brandCreditTransaction.model.js";
import CreatorCreditBalance from "../src/modules/subscriptions/creatorCreditBalance.model.js";
import CreditTransaction from "../src/modules/subscriptions/creditTransaction.model.js";
import {
    grantBrandSubscriptionCreditsService,
    deductBrandCreditService,
    expireDueBrandCreditBucketsService,
    adjustBrandCreditsAdminService,
    getBrandCreditTransactionsService
} from "../src/modules/subscriptions/brandCredit.service.js";

const mockSession = { inTransaction: () => true };

const createMockQuery = (result) => ({
    session() {
        return this;
    },
    sort() {
        return this;
    },
    skip() {
        return this;
    },
    limit() {
        return this;
    },
    lean() {
        return Promise.resolve(result);
    },
    then(resolve, reject) {
        return Promise.resolve(result).then(resolve, reject);
    }
});

const restoreMocks = (originals) => {
    for (const [obj, key, fn] of originals) {
        obj[key] = fn;
    }
};

test("BrandCreditBalance model validates bucket credit consistency and complimentary allocation", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const validDoc = new BrandCreditBalance({
        brand: brandId,
        currentBalance: 10,
        lifetimeIssued: 10,
        buckets: [
            {
                allocationType: "complimentary",
                grantedCredits: 10,
                usedCredits: 0,
                remainingCredits: 10,
                idempotencyKey: "comp_1"
            }
        ]
    });
    await validDoc.validate();

    const invalidDoc = new BrandCreditBalance({
        brand: brandId,
        currentBalance: 10,
        buckets: [
            {
                allocationType: "monthly",
                grantedCredits: 10,
                usedCredits: 6,
                remainingCredits: 6,
                idempotencyKey: "bad_1"
            }
        ]
    });
    await assert.rejects(() => invalidDoc.validate(), /usedCredits \+ remainingCredits/);
});

test("BrandCreditTransaction model validates sign consistency and complimentary_grant", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const refId = new mongoose.Types.ObjectId();

    const validTx = new BrandCreditTransaction({
        brand: brandId,
        type: "complimentary_grant",
        amount: 5,
        balanceAfter: 5,
        referenceType: "subscription",
        referenceId: refId,
        idempotencyKey: "tx_comp_1"
    });
    await validTx.validate();

    const invalidGrant = new BrandCreditTransaction({
        brand: brandId,
        type: "trial_grant",
        amount: -5,
        balanceAfter: 0,
        referenceType: "subscription",
        referenceId: refId,
        idempotencyKey: "tx_bad_1"
    });
    await assert.rejects(() => invalidGrant.validate(), /must be positive/);

    const invalidDebit = new BrandCreditTransaction({
        brand: brandId,
        type: "campaign_deduction",
        amount: 1,
        balanceAfter: 1,
        referenceType: "campaign",
        referenceId: refId,
        idempotencyKey: "tx_bad_2"
    });
    await assert.rejects(() => invalidDebit.validate(), /must be negative/);
});

test("grantBrandSubscriptionCreditsService supports monthly, yearly, trial, complimentary and duplicate grants", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const subId = new mongoose.Types.ObjectId();
    const originals = [
        [BrandCreditTransaction, "findOne", BrandCreditTransaction.findOne],
        [BrandCreditTransaction, "create", BrandCreditTransaction.create],
        [BrandCreditBalance, "findOneAndUpdate", BrandCreditBalance.findOneAndUpdate]
    ];

    try {
        const createdTxs = [];
        BrandCreditTransaction.findOne = ({ idempotencyKey }) =>
            createMockQuery(createdTxs.find((t) => t.idempotencyKey === idempotencyKey) || null);

        let runningBalance = 0;
        BrandCreditBalance.findOneAndUpdate = async (_filter, update) => {
            runningBalance += update.$inc.currentBalance;
            return { brand: brandId, currentBalance: runningBalance };
        };
        BrandCreditTransaction.create = async (docs) => {
            const doc = { ...docs[0], _id: new mongoose.Types.ObjectId() };
            createdTxs.push(doc);
            return [doc];
        };

        const monthly = await grantBrandSubscriptionCreditsService({
            brandId,
            subscriptionId: subId,
            allocationType: "monthly",
            credits: 15,
            idempotencyKey: "grant_monthly_1",
            session: mockSession
        });
        assert.equal(monthly.granted, true);
        assert.equal(monthly.transaction.type, "subscription_grant");
        assert.equal(monthly.balance.currentBalance, 15);

        const yearly = await grantBrandSubscriptionCreditsService({
            brandId,
            subscriptionId: subId,
            allocationType: "yearly",
            credits: 180,
            idempotencyKey: "grant_yearly_1",
            session: mockSession
        });
        assert.equal(yearly.granted, true);
        assert.equal(yearly.transaction.type, "subscription_grant");
        assert.equal(yearly.balance.currentBalance, 195);

        const trial = await grantBrandSubscriptionCreditsService({
            brandId,
            subscriptionId: subId,
            allocationType: "trial",
            credits: 5,
            idempotencyKey: "grant_trial_1",
            session: mockSession
        });
        assert.equal(trial.granted, true);
        assert.equal(trial.transaction.type, "trial_grant");

        const comp = await grantBrandSubscriptionCreditsService({
            brandId,
            subscriptionId: subId,
            allocationType: "complimentary",
            credits: 10,
            idempotencyKey: "grant_comp_1",
            session: mockSession
        });
        assert.equal(comp.granted, true);
        assert.equal(comp.transaction.type, "complimentary_grant");

        const dup = await grantBrandSubscriptionCreditsService({
            brandId,
            subscriptionId: subId,
            allocationType: "monthly",
            credits: 15,
            idempotencyKey: "grant_monthly_1",
            session: mockSession
        });
        assert.equal(dup.granted, false);
        assert.equal(dup.idempotent, true);
        assert.equal(dup.transaction, monthly.transaction);

        const conflictRequests = [
            { brandId: new mongoose.Types.ObjectId() },
            { allocationType: "yearly" },
            { credits: 16 },
            { subscriptionId: new mongoose.Types.ObjectId() },
            { requestPlanId: new mongoose.Types.ObjectId() },
            { requestDurationDays: 31 },
            { reason: "different reason" }
        ];
        for (const conflictingRequest of conflictRequests) {
            await assert.rejects(
                () => grantBrandSubscriptionCreditsService({
                    brandId,
                    subscriptionId: subId,
                    allocationType: "monthly",
                    credits: 15,
                    idempotencyKey: "grant_monthly_1",
                    session: mockSession,
                    ...conflictingRequest
                }),
                (error) => error.statusCode === 409
            );
        }
    } finally {
        restoreMocks(originals);
    }
});

test("deductBrandCreditService enforces FIFO, excludes expired buckets, handles duplicates, concurrency, and insufficient balance", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const refId = new mongoose.Types.ObjectId();
    const originals = [
        [BrandCreditTransaction, "findOne", BrandCreditTransaction.findOne],
        [BrandCreditTransaction, "create", BrandCreditTransaction.create],
        [BrandCreditBalance, "findOne", BrandCreditBalance.findOne],
        [BrandCreditBalance, "findOneAndUpdate", BrandCreditBalance.findOneAndUpdate]
    ];

    try {
        const past = new Date(Date.now() - 86400000);
        const soon = new Date(Date.now() + 86400000);
        const later = new Date(Date.now() + 86400000 * 10);

        const expiredBucketId = new mongoose.Types.ObjectId();
        const soonBucketId = new mongoose.Types.ObjectId();
        const laterBucketId = new mongoose.Types.ObjectId();

        let wallet = {
            brand: brandId,
            currentBalance: 4,
            lifetimeConsumed: 0,
            buckets: [
                { _id: expiredBucketId, status: "active", remainingCredits: 5, usedCredits: 0, expiresAt: past },
                { _id: laterBucketId, status: "active", remainingCredits: 2, usedCredits: 0, expiresAt: later },
                { _id: soonBucketId, status: "active", remainingCredits: 2, usedCredits: 0, expiresAt: soon }
            ]
        };

        const txs = [];
        BrandCreditTransaction.findOne = ({ idempotencyKey }) =>
            createMockQuery(txs.find((t) => t.idempotencyKey === idempotencyKey) || null);
        BrandCreditBalance.findOne = () => createMockQuery(wallet);

        let capturedFilter = null;
        BrandCreditBalance.findOneAndUpdate = async (filter) => {
            capturedFilter = filter;
            wallet.currentBalance -= 1;
            return { ...wallet };
        };
        BrandCreditTransaction.create = async (docs) => {
            const doc = { ...docs[0], _id: new mongoose.Types.ObjectId() };
            txs.push(doc);
            return [doc];
        };

        // 1. FIFO selects soonBucketId, excludes expiredBucketId, and includes $or expiry check in atomic filter
        const res1 = await deductBrandCreditService({
            brandId,
            referenceType: "campaign",
            referenceId: refId,
            type: "campaign_deduction",
            idempotencyKey: "deduct_1",
            session: mockSession
        });
        assert.equal(res1.deducted, true);
        assert.equal(String(capturedFilter.buckets.$elemMatch._id), String(soonBucketId));
        assert.ok(Array.isArray(capturedFilter.buckets.$elemMatch.$or));

        // 2. Duplicate deduction returns existing tx
        const dup = await deductBrandCreditService({
            brandId,
            referenceType: "campaign",
            referenceId: refId,
            type: "campaign_deduction",
            idempotencyKey: "deduct_1",
            session: mockSession
        });
        assert.equal(dup.deducted, false);
        assert.equal(dup.idempotent, true);

        // 3. Concurrent deduction conflict (findOneAndUpdate returns null)
        BrandCreditBalance.findOneAndUpdate = async () => null;
        await assert.rejects(
            () =>
                deductBrandCreditService({
                    brandId,
                    referenceType: "campaign",
                    referenceId: refId,
                    type: "campaign_deduction",
                    idempotencyKey: "deduct_concurrent",
                    session: mockSession
                }),
            /Concurrent credit deduction conflict/
        );

        // 4. Insufficient balance
        wallet.currentBalance = 0;
        await assert.rejects(
            () =>
                deductBrandCreditService({
                    brandId,
                    referenceType: "campaign",
                    referenceId: refId,
                    type: "campaign_deduction",
                    idempotencyKey: "deduct_empty",
                    session: mockSession
                }),
            /Insufficient Brand credits/
        );
    } finally {
        restoreMocks(originals);
    }
});

test("adjustBrandCreditsAdminService requires idempotencyKey and prevents duplicate positive/negative adjustments", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const adminId = new mongoose.Types.ObjectId();
    const originals = [
        [BrandCreditTransaction, "findOne", BrandCreditTransaction.findOne],
        [BrandCreditTransaction, "create", BrandCreditTransaction.create],
        [BrandCreditBalance, "findOne", BrandCreditBalance.findOne],
        [BrandCreditBalance, "findOneAndUpdate", BrandCreditBalance.findOneAndUpdate]
    ];

    try {
        await assert.rejects(
            () =>
                adjustBrandCreditsAdminService({
                    brandId,
                    adminId,
                    amount: 5,
                    reason: "Support grant",
                    session: mockSession
                }),
            /idempotencyKey is required/
        );

        const txs = [];
        BrandCreditTransaction.findOne = ({ idempotencyKey }) =>
            createMockQuery(txs.find((t) => t.idempotencyKey === idempotencyKey) || null);
        BrandCreditBalance.findOneAndUpdate = async (_f, update) => ({
            brand: brandId,
            currentBalance: update.$inc.currentBalance
        });
        BrandCreditTransaction.create = async (docs) => {
            const doc = { ...docs[0], _id: new mongoose.Types.ObjectId() };
            txs.push(doc);
            return [doc];
        };

        const pos1 = await adjustBrandCreditsAdminService({
            brandId,
            adminId,
            amount: 10,
            reason: "Bonus",
            idempotencyKey: "adj_pos_1",
            session: mockSession
        });
        assert.equal(pos1.transaction.amount, 10);

        const posDup = await adjustBrandCreditsAdminService({
            brandId,
            adminId,
            amount: 10,
            reason: "Bonus",
            idempotencyKey: "adj_pos_1",
            session: mockSession
        });
        assert.equal(posDup.idempotent, true);

        const walletDoc = {
            brand: brandId,
            currentBalance: 10,
            lifetimeConsumed: 0,
            buckets: [{ _id: new mongoose.Types.ObjectId(), status: "active", remainingCredits: 10, usedCredits: 0 }],
            save: async () => {}
        };
        BrandCreditBalance.findOne = () => createMockQuery(walletDoc);

        const neg1 = await adjustBrandCreditsAdminService({
            brandId,
            adminId,
            amount: -4,
            reason: "Correction",
            idempotencyKey: "adj_neg_1",
            session: mockSession
        });
        assert.equal(neg1.transaction.amount, -4);
        assert.equal(walletDoc.currentBalance, 6);

        const negDup = await adjustBrandCreditsAdminService({
            brandId,
            adminId,
            amount: -4,
            reason: "Correction",
            idempotencyKey: "adj_neg_1",
            session: mockSession
        });
        assert.equal(negDup.idempotent, true);
    } finally {
        restoreMocks(originals);
    }
});

test("expireDueBrandCreditBucketsService expires only due active buckets idempotently", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const originals = [
        [BrandCreditBalance, "findOne", BrandCreditBalance.findOne],
        [BrandCreditBalance, "findOneAndUpdate", BrandCreditBalance.findOneAndUpdate],
        [BrandCreditTransaction, "findOne", BrandCreditTransaction.findOne],
        [BrandCreditTransaction, "create", BrandCreditTransaction.create]
    ];

    try {
        const dueId = new mongoose.Types.ObjectId();
        const futureId = new mongoose.Types.ObjectId();
        const wallet = {
            brand: brandId,
            currentBalance: 12,
            buckets: [
                {
                    _id: dueId,
                    allocationType: "trial",
                    status: "active",
                    remainingCredits: 4,
                    expiresAt: new Date(Date.now() - 1000)
                },
                {
                    _id: futureId,
                    allocationType: "monthly",
                    status: "active",
                    remainingCredits: 8,
                    expiresAt: new Date(Date.now() + 86400000)
                }
            ]
        };

        BrandCreditBalance.findOne = () => createMockQuery(wallet);
        BrandCreditTransaction.findOne = () => createMockQuery(null);
        BrandCreditBalance.findOneAndUpdate = async () => ({ currentBalance: 8 });
        BrandCreditTransaction.create = async (docs) => docs;

        const res = await expireDueBrandCreditBucketsService({ brandId, session: mockSession });
        assert.equal(res.expiredCredits, 4);
        assert.equal(res.expiredBuckets, 1);
    } finally {
        restoreMocks(originals);
    }
});

test("Brand credit ledger and models remain isolated from Creator models", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const originals = [
        [BrandCreditTransaction, "find", BrandCreditTransaction.find],
        [BrandCreditTransaction, "countDocuments", BrandCreditTransaction.countDocuments]
    ];

    try {
        let capturedFind = null;
        BrandCreditTransaction.find = (filter) => {
            capturedFind = filter;
            return createMockQuery([]);
        };
        BrandCreditTransaction.countDocuments = async () => 0;

        await getBrandCreditTransactionsService(brandId, { page: 1, limit: 100 });
        assert.deepEqual(capturedFind, { brand: brandId });
        assert.notEqual(BrandCreditBalance.modelName, CreatorCreditBalance.modelName);
        assert.notEqual(BrandCreditTransaction.modelName, CreditTransaction.modelName);
    } finally {
        restoreMocks(originals);
    }
});

test("Balance-changing Brand credit services reject missing or non-transactional sessions", async () => {
    const brandId = new mongoose.Types.ObjectId();
    const refId = new mongoose.Types.ObjectId();
    const inactiveSession = { inTransaction: () => false };

    await assert.rejects(
        () =>
            grantBrandSubscriptionCreditsService({
                brandId,
                allocationType: "monthly",
                credits: 10,
                idempotencyKey: "no_sess_grant"
            }),
        /requires a valid MongoDB ClientSession/
    );
    await assert.rejects(
        () =>
            deductBrandCreditService({
                brandId,
                referenceType: "campaign",
                referenceId: refId,
                type: "campaign_deduction",
                idempotencyKey: "no_sess_deduct",
                session: inactiveSession
            }),
        /requires an active MongoDB transaction/
    );
    await assert.rejects(
        () => expireDueBrandCreditBucketsService({ brandId }),
        /requires a valid MongoDB ClientSession/
    );
    await assert.rejects(
        () =>
            adjustBrandCreditsAdminService({
                brandId,
                amount: 5,
                reason: "Test",
                idempotencyKey: "no_sess_adj",
                session: inactiveSession
            }),
        /requires an active MongoDB transaction/
    );
});
