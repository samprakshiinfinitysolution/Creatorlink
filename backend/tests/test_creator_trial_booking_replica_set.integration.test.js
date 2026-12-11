import test from "node:test";
import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
dotenv.config();

import Auth from "../src/modules/auth/auth.model.js";
import Subscription from "../src/modules/subscriptions/subscription.model.js";
import CreatorCreditBalance from "../src/modules/subscriptions/creatorCreditBalance.model.js";
import CreditTransaction from "../src/modules/subscriptions/creditTransaction.model.js";
import CreatorService from "../src/modules/creator/services/services.model.js";
import Campaign from "../src/modules/brand/campaigns/campaign.model.js";
import Booking from "../src/modules/booking/booking.model.js";
import { createCreatorTrialSubscriptionService } from "../src/modules/subscriptions/trial.service.js";
import { createBookingService, updateBrandBookingStatusService } from "../src/modules/booking/booking.service.js";

test("Creator Free Trial Campaign Application — Real MongoDB Replica Set Integration Tests", async (t) => {
    const testUri = process.env.MONGODB_TEST_URI || process.env.MONGO_URI_TEST || process.env.TEST_MONGO_URI;

    if (!testUri) {
        console.log("--------------------------------------------------------------------------------");
        console.log("[SKIP] Creator trial booking replica-set integration test skipped:");
        console.log("       No dedicated MONGODB_TEST_URI configured in environment.");
        console.log("       To run real integration tests against a live replica set, set MONGODB_TEST_URI.");
        console.log("--------------------------------------------------------------------------------");
        t.skip("MONGODB_TEST_URI not configured");
        return;
    }

    if (process.env.NODE_ENV === "production" || testUri === process.env.MONGO_URI || testUri === process.env.MONGODB_URI) {
        throw new Error("Refusing to run integration tests against a production or primary database URI.");
    }

    const dbNameMatch = testUri.match(/\/([^/?]+)(\?|$)/);
    const dbName = dbNameMatch ? dbNameMatch[1] : "";
    const ALLOWED_TEST_DB_NAMES = new Set([
        "creatorlink_test",
        "creatorlink-test",
        "creatorlink_integration_test",
        "test"
    ]);
    if (!dbName || !ALLOWED_TEST_DB_NAMES.has(dbName.toLowerCase())) {
        throw new Error(`Refusing to run integration tests against non-allowlisted database: "${dbName}".`);
    }

    await mongoose.connect(testUri);
    const createdIds = { auths: [], services: [], campaigns: [], bookings: [] };

    const cleanup = async () => {
        try {
            await Booking.deleteMany({
                $or: [
                    { _id: { $in: createdIds.bookings } },
                    { creator: { $in: createdIds.auths } }
                ]
            });
            await CreditTransaction.deleteMany({ creator: { $in: createdIds.auths } });
            await CreatorCreditBalance.deleteMany({ creator: { $in: createdIds.auths } });
            await Subscription.deleteMany({ subscriber: { $in: createdIds.auths } });
            await CreatorService.deleteMany({ _id: { $in: createdIds.services } });
            await Campaign.deleteMany({ _id: { $in: createdIds.campaigns } });
            await Auth.deleteMany({ _id: { $in: createdIds.auths } });
        } finally {
            await mongoose.disconnect();
        }
    };

    try {
        const brand = await Auth.create({
            name: "RS Test Brand",
            email: `rs_brand_${Date.now()}@test.local`,
            password: "Password123!",
            role: "brand",
            isVerified: true
        });
        const creator = await Auth.create({
            name: "RS Test Creator",
            email: `rs_creator_${Date.now()}@test.local`,
            password: "Password123!",
            role: "creator",
            isVerified: true
        });
        createdIds.auths.push(brand._id, creator._id);

        const service = await CreatorService.create({
            creator: creator._id,
            title: "RS Test Service",
            category: "video",
            price: 1000,
            deliveryDays: 5,
            isActive: true
        });
        createdIds.services.push(service._id);

        const campaign1 = await Campaign.create({
            brand: brand._id,
            title: "RS Test Campaign 1",
            description: "Test",
            budget: 5000,
            status: "published",
            deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });
        const campaign2 = await Campaign.create({
            brand: brand._id,
            title: "RS Test Campaign 2",
            description: "Test",
            budget: 5000,
            status: "published",
            deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });
        const campaign3 = await Campaign.create({
            brand: brand._id,
            title: "RS Test Campaign 3",
            description: "Test",
            budget: 5000,
            status: "published",
            deadline: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
        });
        createdIds.campaigns.push(campaign1._id, campaign2._id, campaign3._id);

        // 1. Activate 5-day / 5-credit trial
        const trialRes = await createCreatorTrialSubscriptionService(creator._id);
        assert.equal(trialRes.creditBalance.currentBalance, 5);

        // 2. Valid trial + 5 credits -> apply succeeds, balance becomes 4
        const b1 = await createBookingService(creator._id, {
            campaignId: campaign1._id,
            serviceId: service._id,
            proposedPrice: 1000,
            message: "Applying 1"
        });
        createdIds.bookings.push(b1._id);
        let bal = await CreatorCreditBalance.findOne({ creator: creator._id });
        assert.equal(bal.currentBalance, 4);
        const b1TxCount = await CreditTransaction.countDocuments({
            creator: creator._id,
            type: "application_deduction",
            referenceId: b1._id
        });
        assert.equal(b1TxCount, 1);

        // 3. Duplicate application -> rejected, balance stays 4
        await assert.rejects(
            () => createBookingService(creator._id, { campaignId: campaign1._id, serviceId: service._id, proposedPrice: 1000 }),
            (err) => err.statusCode === 400
        );
        bal = await CreatorCreditBalance.findOne({ creator: creator._id });
        assert.equal(bal.currentBalance, 4);

        // 4. Booking creation failure (invalid serviceId after entitlement passes) -> no credit deduction
        const txCountBeforeFail = await CreditTransaction.countDocuments({ creator: creator._id });
        await assert.rejects(
            () => createBookingService(creator._id, { campaignId: campaign2._id, serviceId: new mongoose.Types.ObjectId(), proposedPrice: 1000 }),
            (err) => err.statusCode === 404
        );
        bal = await CreatorCreditBalance.findOne({ creator: creator._id });
        assert.equal(bal.currentBalance, 4);
        assert.equal(await CreditTransaction.countDocuments({ creator: creator._id }), txCountBeforeFail);

        // 5. Rejected booking via actual brand service -> no credit refund
        await updateBrandBookingStatusService(brand._id, b1._id, "rejected");
        bal = await CreatorCreditBalance.findOne({ creator: creator._id });
        assert.equal(bal.currentBalance, 4);

        // 6. Concurrent applications with only 1 credit -> at most one succeeds, balance becomes 0
        await CreatorCreditBalance.updateOne({ creator: creator._id }, { $set: { currentBalance: 1 } });
        const concurrentResults = await Promise.allSettled([
            createBookingService(creator._id, { campaignId: campaign2._id, serviceId: service._id, proposedPrice: 1000 }),
            createBookingService(creator._id, { campaignId: campaign3._id, serviceId: service._id, proposedPrice: 1000 })
        ]);
        const fulfilled = concurrentResults.filter((r) => r.status === "fulfilled");
        const rejected = concurrentResults.filter((r) => r.status === "rejected");
        assert.equal(fulfilled.length, 1);
        assert.equal(rejected.length, 1);
        assert.equal(rejected[0].reason?.statusCode, 403);
        const concurrentBookingId = fulfilled[0].value._id;
        createdIds.bookings.push(concurrentBookingId);
        bal = await CreatorCreditBalance.findOne({ creator: creator._id });
        assert.equal(bal.currentBalance, 0);
        const concurrentTxCount = await CreditTransaction.countDocuments({
            creator: creator._id,
            type: "application_deduction",
            referenceId: concurrentBookingId
        });
        assert.equal(concurrentTxCount, 1);
        const totalDeductionCount = await CreditTransaction.countDocuments({
            creator: creator._id,
            type: "application_deduction"
        });
        assert.equal(totalDeductionCount, 2);

        // 6b. Real MongoDB credit deduction failure -> booking and balance rolled back
        const rejectedIndex = concurrentResults.findIndex((r) => r.status === "rejected");
        assert.notEqual(rejectedIndex, -1);
        const rollbackCampaign = rejectedIndex === 0 ? campaign2 : campaign3;
        assert.equal(await Booking.countDocuments({ creator: creator._id, campaign: rollbackCampaign._id }), 0);

        await CreatorCreditBalance.updateOne({ creator: creator._id }, { $set: { currentBalance: 2 } });
        const bookingsBeforeRollback = await Booking.countDocuments({ creator: creator._id });
        const txBeforeRollback = await CreditTransaction.countDocuments({ creator: creator._id, type: "application_deduction" });

        const colInfos = await mongoose.connection.db.listCollections({ name: CreditTransaction.collection.name }).toArray();
        const originalOptions = colInfos[0]?.options || {};
        const originalValidator = originalOptions.validator || {};
        const originalValidationLevel = originalOptions.validationLevel || "strict";
        const originalValidationAction = originalOptions.validationAction || "error";

        await mongoose.connection.db.command({
            collMod: CreditTransaction.collection.name,
            validator: { type: { $ne: "application_deduction" } },
            validationLevel: "strict",
            validationAction: "error"
        });
        try {
            await assert.rejects(
                () =>
                    createBookingService(creator._id, {
                        campaignId: rollbackCampaign._id,
                        serviceId: service._id,
                        proposedPrice: 1000
                    }),
                (err) => err?.code === 121 || /validation/i.test(String(err?.message || ""))
            );
        } finally {
            await mongoose.connection.db.command({
                collMod: CreditTransaction.collection.name,
                validator: originalValidator,
                validationLevel: originalValidationLevel,
                validationAction: originalValidationAction
            });
        }
        assert.equal(await Booking.countDocuments({ creator: creator._id }), bookingsBeforeRollback);
        assert.equal((await CreatorCreditBalance.findOne({ creator: creator._id })).currentBalance, 2);
        assert.equal(await CreditTransaction.countDocuments({ creator: creator._id, type: "application_deduction" }), txBeforeRollback);

        // 7. Valid trial + 0 credits -> blocked before duplicate check
        await assert.rejects(
            () => createBookingService(creator._id, { campaignId: campaign1._id, serviceId: service._id, proposedPrice: 1000 }),
            (err) => err.statusCode === 403
        );

        // 8. Expired trial + remaining credits -> blocked before duplicate check
        await CreatorCreditBalance.updateOne({ creator: creator._id }, { $set: { currentBalance: 3 } });
        await Subscription.updateOne(
            { subscriber: creator._id, subscriberRole: "creator" },
            { $set: { trialEndDate: new Date(Date.now() - 1000), currentPeriodEnd: new Date(Date.now() - 1000) } }
        );
        await assert.rejects(
            () => createBookingService(creator._id, { campaignId: campaign1._id, serviceId: service._id, proposedPrice: 1000 }),
            (err) => err.statusCode === 403
        );
    } finally {
        await cleanup();
    }
});
