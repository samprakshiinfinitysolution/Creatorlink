import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import SubscriptionPayment from "../src/modules/subscriptions/subscriptionPayment.model.js";
import BrandCreditBalance from "../src/modules/subscriptions/brandCreditBalance.model.js";
import BrandCreditTransaction from "../src/modules/subscriptions/brandCreditTransaction.model.js";
import {
    getBrandWalletMigrationReportService,
    migrateLegacyBrandWalletService
} from "../src/modules/subscriptions/brandWalletMigration.service.js";

const query = (value) => ({
    lean: async () => value,
    session() { return this; },
    then(resolve, reject) { return Promise.resolve(value).then(resolve, reject); }
});

test("Brand wallet migration dry-run reports quota units and wallet inconsistencies", async () => {
    const ids = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];
    const now = new Date("2026-12-11T00:00:00.000Z");
    const sub = {
        _id: new mongoose.Types.ObjectId(), brand: ids[0], subscriberRole: "brand", status: "active", billingCycle: "monthly",
        currentPeriodEnd: new Date("2026-12-31T00:00:00.000Z"), razorpayPaymentId: "pay_verified",
        quotaState: { monthlyQuotaLimit: 10, monthlyQuotaUsed: 6 }, planSnapshot: { monthlyCredits: 10 }
    };
    const originals = [
        [Subscription, "find", Subscription.find], [SubscriptionPayment, "find", SubscriptionPayment.find],
        [BrandCreditBalance, "find", BrandCreditBalance.find], [BrandCreditTransaction, "find", BrandCreditTransaction.find]
    ];
    try {
        Subscription.find = () => query([sub]);
        SubscriptionPayment.find = () => query([{ brand: ids[0], subscriber: ids[0], subscription: sub._id, status: "captured", razorpayPaymentId: "pay_verified" }]);
        BrandCreditBalance.find = () => query([
            { brand: ids[1], currentBalance: 3 },
            { brand: ids[2], currentBalance: 2, buckets: [{ idempotencyKey: `brand_legacy_wallet_migration_${ids[2]}_sub` }] }
        ]);
        BrandCreditTransaction.find = () => query([
            { brand: ids[1], amount: 4, idempotencyKey: "old-grant" },
            { brand: ids[1], amount: 4, idempotencyKey: "old-grant" },
            { brand: ids[2], amount: 2, type: "legacy_migration", idempotencyKey: `brand_legacy_wallet_migration_${ids[2]}_sub` }
        ]);
        const report = await getBrandWalletMigrationReportService({ now });
        const legacyRow = report.find((row) => row.brandId === String(ids[0]));
        const walletRow = report.find((row) => row.brandId === String(ids[1]));
        const migratedRow = report.find((row) => row.brandId === String(ids[2]));
        assert.equal(legacyRow.migratable, false, "quota units are not converted without immutable credit allocation evidence");
        assert.equal(legacyRow.legacy.oldQuotaLimit, 10);
        assert.equal(legacyRow.legacy.oldQuotaUsed, 6);
        assert.equal(legacyRow.legacy.remainingQuotaUnits, 4);
        assert.equal(legacyRow.expectedConversionCredits, null);
        assert.match(legacyRow.reason, /Ambiguous conversion/);
        assert.equal(walletRow.walletExists, true);
        assert.equal(walletRow.walletLedgerMatches, false);
        assert.deepEqual(walletRow.duplicateTransactionKeys, ["old-grant"]);
        assert.equal(walletRow.migratable, false);
        assert.equal(migratedRow.alreadyMigrated, true);
    } finally {
        for (const [object, key, original] of originals) object[key] = original;
    }
});

test("Brand wallet migration refuses to convert an ambiguous legacy quota", async () => {
    const brand = new mongoose.Types.ObjectId();
    const sub = {
        _id: new mongoose.Types.ObjectId(), brand, subscriberRole: "brand", status: "active", billingCycle: "monthly",
        currentPeriodEnd: new Date(Date.now() + 86400000), razorpayPaymentId: "pay_1",
        quotaState: { monthlyQuotaLimit: 8, monthlyQuotaUsed: 3 }, planSnapshot: { monthlyCredits: 8 }
    };
    const originals = [
        [Subscription, "find", Subscription.find], [SubscriptionPayment, "find", SubscriptionPayment.find],
        [BrandCreditBalance, "find", BrandCreditBalance.find], [BrandCreditTransaction, "find", BrandCreditTransaction.find]
    ];
    Subscription.find = () => query([sub]);
    SubscriptionPayment.find = () => query([{ brand, subscriber: brand, subscription: sub._id, status: "captured", razorpayPaymentId: "pay_1" }]);
    BrandCreditBalance.find = () => query([]);
    BrandCreditTransaction.find = () => query([]);
    try {
        await assert.rejects(() => migrateLegacyBrandWalletService({ brandId: brand }), /backup/);
        await assert.rejects(() => migrateLegacyBrandWalletService({ brandId: brand, backupConfirmed: true }), /Ambiguous conversion/);
    } finally {
        for (const [object, key, original] of originals) object[key] = original;
    }
});

test("Brand legacy migration allocation type passes actual Mongoose schema validation", async () => {
    const transaction = new BrandCreditTransaction({
        brand: new mongoose.Types.ObjectId(),
        type: "legacy_migration",
        allocationType: "legacy_migration",
        amount: 4,
        balanceAfter: 4,
        referenceType: "subscription",
        referenceId: new mongoose.Types.ObjectId(),
        idempotencyKey: `legacy-validation-${new mongoose.Types.ObjectId()}`
    });
    await assert.doesNotReject(() => transaction.validate());
});
