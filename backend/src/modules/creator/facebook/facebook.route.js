import express from "express";
import authenticateUser from "../../../middleware/auth.middleware.js";
import authorizeRoles from "../../../middleware/role.middleware.js";
import {
    initiateFacebookConnect,
    handleFacebookCallback,
    getConnectedFacebookAccountDetails,
    refreshFacebookAccount,
    disconnectFacebookAccountHandler,
    selectFacebookAccount,
    getPendingFacebookAccounts,
    disconnectFacebookProfileHandler
} from "./facebook.controller.js";

const router = express.Router();

// Retrieves eligible Facebook Pages from a valid selection ticket
router.post(
    "/pending-accounts",
    authenticateUser,
    authorizeRoles("creator"),
    getPendingFacebookAccounts
);

// Alias for /pending-accounts
router.post(
    "/pending-pages",
    authenticateUser,
    authorizeRoles("creator"),
    getPendingFacebookAccounts
);

// Selects a specific Facebook Page when Meta OAuth yields multiple Pages
router.post(
    "/select-account",
    authenticateUser,
    authorizeRoles("creator"),
    selectFacebookAccount
);

// Alias for /select-account
router.post(
    "/select-page",
    authenticateUser,
    authorizeRoles("creator"),
    selectFacebookAccount
);

// Initiates Meta Facebook Unified Login OAuth for the currently authenticated creator.
router.get(
    "/connect",
    authenticateUser,
    authorizeRoles("creator"),
    initiateFacebookConnect
);

// Retrieves the connected Facebook Page details for the authenticated creator.
router.get(
    "/account",
    authenticateUser,
    authorizeRoles("creator"),
    getConnectedFacebookAccountDetails
);

// Manually refreshes Facebook Page metrics for the authenticated creator.
router.post(
    "/refresh",
    authenticateUser,
    authorizeRoles("creator"),
    refreshFacebookAccount
);

// Also provide /sync alias for convenience
router.post(
    "/sync",
    authenticateUser,
    authorizeRoles("creator"),
    refreshFacebookAccount
);

router.post("/pages/:pageId/refresh", authenticateUser, authorizeRoles("creator"), refreshFacebookAccount);
router.delete("/pages/:pageId", authenticateUser, authorizeRoles("creator"), disconnectFacebookAccountHandler);
router.post("/pages/:pageId/disconnect", authenticateUser, authorizeRoles("creator"), disconnectFacebookAccountHandler);
router.post("/profile/disconnect", authenticateUser, authorizeRoles("creator"), disconnectFacebookProfileHandler);

// Disconnects connected Facebook Page.
router.post(
    "/disconnect",
    authenticateUser,
    authorizeRoles("creator"),
    disconnectFacebookAccountHandler
);

router.delete(
    "/account",
    authenticateUser,
    authorizeRoles("creator"),
    disconnectFacebookAccountHandler
);

// Public OAuth callback invoked by Meta after creator completes or cancels authorization.
// Single-use authentication and creator identity are verified cryptographically via state.
router.get(
    "/callback",
    handleFacebookCallback
);

export default router;
