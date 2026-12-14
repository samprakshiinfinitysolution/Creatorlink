import express from "express";
import authenticateUser from "../../middleware/auth.middleware.js";
import authorizeRoles from "../../middleware/role.middleware.js";
import {
    getCurrentSubscription,
    getSubscriptionStatus,
    getBrandTrialConfig,
    activateBrandTrial,
    getAvailablePlans,
    getSubscriptionUsage,
    getSubscriptionHistory,
    getSubscriptionBilling,
    getSubscriptionPayments,
    checkCreatorUnlockStatus,
    unlockCreatorContact,
    getBrandUnlockedCreators,
    getCreatorAvailablePlans,
    getCreatorCurrentSubscription,
    activateCreatorTrial,
    getCreatorTrialConfig,
    getCreatorSubscriptionPayments,
    getCreatorCreditTransactions,
    getBrandCreditWallet,
    getBrandCreditTransactions
} from "./subscription.controller.js";

import {
    createSubscriptionOrder,
    recordSubscriptionCheckoutAttempt,
    verifySubscriptionPayment,
    handleSubscriptionWebhook
} from "./subscriptionPayment.controller.js";

const router = express.Router();

// Publicly viewable active subscription plans (optional ?role=creator or ?role=brand filter)
router.get("/plans", getAvailablePlans);

// Creator-protected subscription endpoints
router.get("/creator/plans", authenticateUser, authorizeRoles("creator"), getCreatorAvailablePlans);
router.get("/creator/current", authenticateUser, authorizeRoles("creator"), getCreatorCurrentSubscription);
router.get("/creator/trial-config", authenticateUser, authorizeRoles("creator"), getCreatorTrialConfig);
router.get("/creator/payments", authenticateUser, authorizeRoles("creator"), getCreatorSubscriptionPayments);
router.get("/creator/credits/transactions", authenticateUser, authorizeRoles("creator"), getCreatorCreditTransactions);
router.post("/creator/trial", authenticateUser, authorizeRoles("creator"), activateCreatorTrial);
// Brand-protected subscription endpoints
router.get("/brand/trial-config", authenticateUser, authorizeRoles("brand"), getBrandTrialConfig);
router.post("/brand/trial", authenticateUser, authorizeRoles("brand"), activateBrandTrial);
router.get("/current", authenticateUser, authorizeRoles("brand"), getCurrentSubscription);
router.get("/status", authenticateUser, authorizeRoles("brand"), getSubscriptionStatus);
router.get("/usage", authenticateUser, authorizeRoles("brand"), getSubscriptionUsage);
router.get("/history", authenticateUser, authorizeRoles("brand"), getSubscriptionHistory);
router.get("/billing", authenticateUser, authorizeRoles("brand"), getSubscriptionBilling);
router.get("/payments", authenticateUser, authorizeRoles("brand"), getSubscriptionPayments);
router.get("/brand/credits", authenticateUser, authorizeRoles("brand"), getBrandCreditWallet);
router.get("/brand/credits/transactions", authenticateUser, authorizeRoles("brand"), getBrandCreditTransactions);

// Brand Contact Unlock endpoints
router.get("/unlocks", authenticateUser, authorizeRoles("brand"), getBrandUnlockedCreators);
router.get("/unlocks/check/:creatorId", authenticateUser, authorizeRoles("brand"), checkCreatorUnlockStatus);
router.post("/unlocks/:creatorId", authenticateUser, authorizeRoles("brand"), unlockCreatorContact);

// Razorpay Subscription Payment endpoints
router.post("/payment/order", authenticateUser, authorizeRoles("brand", "creator"), createSubscriptionOrder);
router.post("/payment/attempt", authenticateUser, authorizeRoles("brand", "creator"), recordSubscriptionCheckoutAttempt);
router.post("/payment/verify", authenticateUser, authorizeRoles("brand", "creator"), verifySubscriptionPayment);
router.post("/payment/webhook", handleSubscriptionWebhook);

export default router;
