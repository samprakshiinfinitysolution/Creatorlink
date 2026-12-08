import express from "express";
import authenticateUser from "../../../middleware/auth.middleware.js";
import authorizeRoles from "../../../middleware/role.middleware.js";
import {
    socialOAuthLimiter,
    socialCallbackLimiter
} from "../../../middleware/rateLimiter.middleware.js";
import {
    initiateYouTubeConnect,
    handleYouTubeCallback,
    getPendingYouTubeChannelsHandler,
    selectYouTubeChannelsHandler,
    getConnectedYouTubeAccountDetails,
    refreshYouTubeAccount,
    disconnectYouTubeChannelHandler,
    disconnectYouTubeConnectionHandler
} from "./youtube.controller.js";

const router = express.Router();

// Authenticated creator routes
router.get(
    "/connect",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    initiateYouTubeConnect
);

router.get(
    "/account",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    getConnectedYouTubeAccountDetails
);

router.post(
    "/refresh",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    refreshYouTubeAccount
);

router.post(
    "/sync",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    refreshYouTubeAccount
);

router.post(
    "/channels/:channelId/refresh",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    refreshYouTubeAccount
);

router.delete(
    "/channels/:channelId",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    disconnectYouTubeChannelHandler
);

router.delete(
    "/connection",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    disconnectYouTubeConnectionHandler
);

router.post(
    "/pending-channels",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    getPendingYouTubeChannelsHandler
);

router.post(
    "/select-channels",
    authenticateUser,
    authorizeRoles("creator"),
    socialOAuthLimiter,
    selectYouTubeChannelsHandler
);

// Public Google OAuth callback (state-verified, rate-limited by IP)
router.get(
    "/callback",
    socialCallbackLimiter,
    handleYouTubeCallback
);

export default router;
