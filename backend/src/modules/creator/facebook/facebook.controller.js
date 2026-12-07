import asyncHandler from "../../../utils/asyncHandler.js";
import sendResponse from "../../../utils/response.js";
import createApiError from "../../../utils/ApiError.js";
import {
    generateFacebookConnectUrl,
    processFacebookOAuthCallback,
    getConnectedFacebookAccount,
    refreshFacebookAccountMetrics,
    disconnectFacebookAccount,
    selectAndPersistFacebookAccount,
    getEligibleAccountsFromSelectionTicket,
    disconnectFacebookProfile
} from "./facebook.service.js";
import {
    getVerifiedOriginFromState,
    normalizeOAuthOrigin
} from "./facebookOAuthState.helper.js";

// Initiates the Meta Facebook Pages Unified Login OAuth flow for the authenticated creator.
const initiateFacebookConnect = asyncHandler(async (req, res) => {
    const origin = normalizeOAuthOrigin(req.query?.origin);
    const authUrl = await generateFacebookConnectUrl(req.user.userId, origin);

    return sendResponse(
        res,
        200,
        "Facebook authorization URL generated successfully",
        {
            authUrl
        }
    );
});

// Handles the Meta Facebook OAuth callback.
// Public endpoint: Creator identity is verified cryptographically via single-use OAuth state.
// Tokens and credentials are stored strictly server-side and never exposed in responses or redirects.
const handleFacebookCallback = asyncHandler(async (req, res) => {
    const { code, state, error, error_reason, error_description } = req.query;

    const fallbackRoute = getVerifiedOriginFromState(state);

    const result = await processFacebookOAuthCallback({
        code,
        state,
        error,
        errorReason: error_reason,
        errorDescription: error_description
    });

    const fallbackUrl = `${(process.env.FRONTEND_URL || "http://localhost:3000").replace(/\/+$/, "")}/creator/${fallbackRoute}?facebook=error`;
    const targetRedirect = result && typeof result.redirectUrl === "string" && result.redirectUrl.length > 0
        ? result.redirectUrl
        : fallbackUrl;

    return res.redirect(targetRedirect);
});

// Retrieves the connected Facebook Page details for the authenticated creator.
const getConnectedFacebookAccountDetails = asyncHandler(async (req, res) => {
    const data = await getConnectedFacebookAccount(req.user.userId);

    return sendResponse(
        res,
        200,
        data.isConnected
            ? "Connected Facebook Page retrieved successfully"
            : "No Facebook Page connected for this creator",
        data
    );
});

// Manually refreshes Facebook Page metrics for the authenticated creator.
const refreshFacebookAccount = asyncHandler(async (req, res) => {
    const data = await refreshFacebookAccountMetrics(req.user.userId, req.params?.pageId || null);

    return sendResponse(
        res,
        200,
        data.message || "Facebook Page metrics refreshed successfully",
        data
    );
});

// Disconnects the Facebook Page for the authenticated creator and resets social link.
const disconnectFacebookAccountHandler = asyncHandler(async (req, res) => {
    const data = await disconnectFacebookAccount(req.user.userId, req.params?.pageId || null);

    return sendResponse(
        res,
        200,
        data.message || "Facebook Page disconnected successfully",
        data
    );
});

const disconnectFacebookProfileHandler = asyncHandler(async (req, res) => {
    const data = await disconnectFacebookProfile(req.user.userId);
    return sendResponse(res, 200, data.message, data);
});

// Retrieves eligible Facebook Pages from an encrypted selection ticket.
const getPendingFacebookAccounts = asyncHandler(async (req, res) => {
    const { ticket } = req.body;
    if (!ticket) {
        throw createApiError(400, "Selection ticket is required.");
    }

    const data = await getEligibleAccountsFromSelectionTicket({
        creatorId: req.user.userId,
        ticket
    });

    return sendResponse(
        res,
        200,
        "Eligible Facebook Pages retrieved successfully",
        data
    );
});

// Selects and binds a specific Facebook Page from an encrypted selection ticket.
const selectFacebookAccount = asyncHandler(async (req, res) => {
    const { ticket, selectedPageId, selectedAccountId, origin } = req.body;

    const pageId = selectedPageId || selectedAccountId;
    if (!ticket || !pageId) {
        throw createApiError(400, "Selection ticket and selected Facebook Page ID are required.");
    }

    const cleanOrigin = normalizeOAuthOrigin(origin);

    const result = await selectAndPersistFacebookAccount({
        creatorId: req.user.userId,
        ticket,
        selectedPageId: pageId,
        origin: cleanOrigin
    });

    return sendResponse(
        res,
        200,
        "Facebook Page connected successfully",
        result
    );
});

export {
    initiateFacebookConnect,
    handleFacebookCallback,
    getConnectedFacebookAccountDetails,
    refreshFacebookAccount,
    disconnectFacebookAccountHandler,
    getPendingFacebookAccounts,
    selectFacebookAccount,
    disconnectFacebookProfileHandler
};
