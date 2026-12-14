import mongoose from "mongoose";
import Subscription from "./subscription.model.js";
import SubscriptionPayment from "./subscriptionPayment.model.js";
import BrandCreditBalance from "./brandCreditBalance.model.js";
import BrandCreditTransaction from "./brandCreditTransaction.model.js";
import createApiError from "../../utils/ApiError.js";

const id = (value) => value == null ? "" : String(value._id || value);
const validCount = (value) => Number.isSafeInteger(Number(value)) && Number(value) >= 0;

/** Reports legacy quota evidence without mutating any collection. */
export const getBrandWalletMigrationReportService = async ({ brandId, now = new Date() } = {}) => {
    const [subscriptions, balances, transactions, payments] = await Promise.all([
        Subscription.find({
            $and: [
                { $or: [
                    { subscriberRole: "brand" },
                    { "planSnapshot.targetRole": "brand" },
                    { brand: { $exists: true } }
                ] },
                ...(brandId ? [{ $or: [{ brand: brandId }, { subscriber: brandId }] }] : [])
            ]
        }).lean(),
        BrandCreditBalance.find(brandId ? { brand: brandId } : {}).lean(),
        BrandCreditTransaction.find(brandId ? { brand: brandId } : {}).lean(),
        SubscriptionPayment.find({ status: "captured", ...(brandId ? { $or: [{ brand: brandId }, { subscriber: brandId }] } : {}) }).lean()
    ]);
    const balanceByBrand = new Map(balances.map((balance) => [id(balance.brand), balance]));
    const subsByBrand = new Map();
    for (const subscription of subscriptions) {
        const key = id(subscription.brand || subscription.subscriber);
        if (!key) continue;
        if (!subsByBrand.has(key)) subsByBrand.set(key, []);
        subsByBrand.get(key).push(subscription);
    }
    const txByBrand = new Map();
    const keyCounts = new Map();
    for (const tx of transactions) {
        const key = id(tx.brand);
        if (!txByBrand.has(key)) txByBrand.set(key, []);
        txByBrand.get(key).push(tx);
        if (tx.idempotencyKey) keyCounts.set(`${key}:${tx.idempotencyKey}`, (keyCounts.get(`${key}:${tx.idempotencyKey}`) || 0) + 1);
    }
    const paymentsBySubscription = new Map();
    for (const payment of payments) {
        const key = id(payment.subscription);
        if (!paymentsBySubscription.has(key)) paymentsBySubscription.set(key, []);
        paymentsBySubscription.get(key).push(payment);
    }
    const brandIds = new Set([...balanceByBrand.keys(), ...subsByBrand.keys(), ...txByBrand.keys()]);
    return [...brandIds].map((brand) => {
        const wallet = balanceByBrand.get(brand) || null;
        const brandTx = txByBrand.get(brand) || [];
        const subs = subsByBrand.get(brand) || [];
        const totalLedger = brandTx.reduce((sum, tx) => sum + Number(tx.amount || 0), 0);
        const migrationTransaction = brandTx.find((tx) => tx.type === "legacy_migration") || null;
        const duplicateTransactionKeys = brandTx.filter((tx) => tx.idempotencyKey && keyCounts.get(`${brand}:${tx.idempotencyKey}`) > 1).map((tx) => tx.idempotencyKey);
        const walletLedgerMatches = wallet
            ? totalLedger === Number(wallet.currentBalance || 0)
            : brandTx.length === 0;
        const activePaidSubs = subs.filter((sub) => sub.status === "active" && sub.billingCycle !== "trial" && !sub.isComplimentary && new Date(sub.currentPeriodEnd) > now);
        let legacy = null;
        let reason = "No migratable legacy quota evidence found.";
        let migratable = false;
        if (!wallet && subs.length === 1 && activePaidSubs.length === 1) {
            const sub = activePaidSubs[0];
            const limit = Number(sub.quotaState?.monthlyQuotaLimit);
            const used = Number(sub.quotaState?.monthlyQuotaUsed);
            const snapshotCredits = Number(sub.planSnapshot?.monthlyCredits);
            const matchingPayment = (paymentsBySubscription.get(id(sub._id)) || []).some((payment) =>
                id(payment.brand || payment.subscriber) === brand && payment.razorpayPaymentId &&
                payment.razorpayPaymentId === sub.razorpayPaymentId
            );
            legacy = {
                subscriptionId: id(sub._id),
                oldQuotaLimit: validCount(limit) ? limit : null,
                oldQuotaUsed: validCount(used) ? used : null,
                remainingQuotaUnits: validCount(limit) && validCount(used) && used <= limit ? limit - used : null,
                snapshotMonthlyCredits: validCount(snapshotCredits) ? snapshotCredits : null,
                expiresAt: sub.currentPeriodEnd
            };
            if (brandTx.length) reason = "Brand credit ledger exists without a wallet; manual reconciliation is required.";
            else if (!matchingPayment) reason = "No matching captured payment evidence; active status alone is insufficient to migrate.";
            else if (!validCount(limit) || !validCount(used) || used > limit) reason = "Legacy quota counters contain invalid values.";
            else if (new Date(sub.currentPeriodEnd) <= now) reason = "Legacy quota period has ended; expired quota will not be restored.";
            else if (limit - used <= 0) reason = "Legacy quota has no remaining units.";
            else reason = "Ambiguous conversion: current subscription and payment records do not prove that historical quota units equal credit units.";
        } else if (wallet) {
            reason = "Wallet already exists; no migration will be applied.";
        } else if (subs.length > 1) {
            reason = "Multiple Brand subscription records make the legacy quota source ambiguous.";
        } else if (subs.some((sub) => sub.billingCycle === "trial" || sub.isComplimentary)) {
            reason = "Trial or complimentary subscription quota is not migrated from legacy plan fields.";
        } else if (!wallet && subs.length && !activePaidSubs.length) {
            reason = "No active paid subscription with a future expiry; historical quota will not be restored.";
        } else if (!wallet && activePaidSubs.length > 1) {
            reason = "Multiple active paid subscription records make the legacy quota source ambiguous.";
        }
        return {
            brandId: brand,
            walletExists: Boolean(wallet),
            walletBalance: Number(wallet?.currentBalance || 0),
            legacySubscriptions: subs.map((sub) => ({
                subscriptionId: id(sub._id),
                status: sub.status,
                billingCycle: sub.billingCycle,
                isComplimentary: Boolean(sub.isComplimentary),
                oldQuotaLimit: validCount(sub.quotaState?.monthlyQuotaLimit) ? Number(sub.quotaState.monthlyQuotaLimit) : null,
                oldQuotaUsed: validCount(sub.quotaState?.monthlyQuotaUsed) ? Number(sub.quotaState.monthlyQuotaUsed) : null,
                legacyPlanContactQuota: validCount(sub.planSnapshot?.monthlyContactQuota) ? Number(sub.planSnapshot.monthlyContactQuota) : null,
                remainingQuotaUnits: validCount(sub.quotaState?.monthlyQuotaLimit) && validCount(sub.quotaState?.monthlyQuotaUsed)
                    ? Math.max(0, Number(sub.quotaState.monthlyQuotaLimit) - Number(sub.quotaState.monthlyQuotaUsed))
                    : null,
                expiresAt: sub.currentPeriodEnd || sub.trialEndDate || null,
                hasCreditWallet: Boolean(wallet)
            })),
            ledgerNet: totalLedger,
            walletLedgerMatches,
            duplicateTransactionKeys: [...new Set(duplicateTransactionKeys)],
            alreadyMigrated: Boolean(migrationTransaction),
            migrationTransactionId: migrationTransaction ? id(migrationTransaction._id) : null,
            legacy,
            migratable,
            reason,
            expectedConversionCredits: migratable ? legacy.expectedConversionCredits : null,
            expectedAfter: migratable ? legacy.expectedConversionCredits : null
        };
    });
};

/** Executes a single reviewed report row. Caller must first take a database backup. */
export const migrateLegacyBrandWalletService = async ({ brandId, backupConfirmed = false, now = new Date() }) => {
    if (!backupConfirmed) throw createApiError(400, "A verified database backup is required before Brand wallet migration");
    const report = await getBrandWalletMigrationReportService({ brandId, now });
    const row = report.find((item) => item.brandId === id(brandId));
    if (!row) throw createApiError(404, "Brand migration report row not found");
    const previousMigration = row.migrationTransactionId
        ? await BrandCreditTransaction.findById(row.migrationTransactionId).lean()
        : null;
    if (previousMigration) {
        const existingWallet = await BrandCreditBalance.findOne({ brand: brandId }).lean();
        if (!existingWallet || !existingWallet.buckets?.some((bucket) => bucket.idempotencyKey === previousMigration.idempotencyKey)) {
            throw createApiError(409, "Prior migration ledger exists but its wallet bucket is missing; run reconciliation before retrying");
        }
        return { migrated: false, alreadyMigrated: true, wallet: existingWallet, transaction: previousMigration };
    }
    if (!row.migratable || !row.legacy) throw createApiError(409, `Brand wallet is not safe to migrate: ${row.reason}`);
    const migrationKey = `brand_legacy_wallet_migration_${row.brandId}_${row.legacy.subscriptionId}`;
    const session = await mongoose.startSession();
    try {
        let outcome;
        await session.withTransaction(async () => {
            const existingTx = await BrandCreditTransaction.findOne({ idempotencyKey: migrationKey }).session(session);
            if (existingTx) {
                outcome = { migrated: false, alreadyMigrated: true, transaction: existingTx };
                return;
            }
            if (await BrandCreditBalance.exists({ brand: brandId }).session(session)) {
                throw createApiError(409, "Brand wallet appeared after dry-run; reconcile before migration");
            }
            const remaining = row.expectedConversionCredits;
            const granted = row.legacy.verifiedHistoricalCreditGrant;
            const used = granted - remaining;
            const [wallet] = await BrandCreditBalance.create([{
                brand: brandId,
                currentBalance: remaining,
                lifetimeIssued: granted,
                lifetimeConsumed: used,
                lifetimeExpired: 0,
                buckets: [{
                    subscriptionId: row.legacy.subscriptionId,
                    allocationType: "legacy_migration",
                    grantedCredits: granted,
                    usedCredits: used,
                    remainingCredits: remaining,
                    grantedAt: now,
                    expiresAt: row.legacy.expiresAt,
                    status: "active",
                    idempotencyKey: migrationKey
                }]
            }], { session });
            const [transaction] = await BrandCreditTransaction.create([{
                brand: brandId,
                type: "legacy_migration",
                allocationType: "legacy_migration",
                amount: remaining,
                balanceAfter: wallet.currentBalance,
                referenceType: "subscription",
                referenceId: row.legacy.subscriptionId,
                reason: `Legacy Brand quota migration: grant ${granted}, previously used ${used}, remaining ${remaining}`,
                idempotencyKey: migrationKey
            }], { session });
            outcome = { migrated: true, alreadyMigrated: false, wallet, transaction };
        });
        return outcome;
    } finally {
        await session.endSession();
    }
};
