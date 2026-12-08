import asyncHandler from "../../../utils/asyncHandler.js";
import sendResponse from "../../../utils/response.js";
import createApiError from "../../../utils/ApiError.js";
import {
    generateYouTubeConnectUrl,
    processYouTubeOAuthCallback,
    getPendingYouTubeChannels,
    selectAndPersistYouTubeChannels,
    getConnectedYouTubeAccount,
    refreshYouTubeAccountMetrics,
    disconnectYouTubeChannel,
    disconnectYouTubeConnection
} from "./youtube.service.js";
import { normalizeOAuthOrigin } from "./youtubeOAuthState.helper.js";

const SELECTION_TICKET_COOKIE = "yt_selection_ticket";

const getSelectionTicketCookieOptions = () => ({
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: 15 * 60 * 1000,
    path: "/api/creator/youtube"
});

const initiateYouTubeConnect = asyncHandler(async (req, res) => {
    const origin = normalizeOAuthOrigin(req.query?.origin);
    const { authUrl } = await generateYouTubeConnectUrl(req.user.userId, origin);

    return sendResponse(res, 200, "YouTube authorization URL generated successfully", {
        authUrl
    });
});

const getClearSelectionTicketCookieOptions = () => ({
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api/creator/youtube"
});

const handleYouTubeCallback = asyncHandler(async (req, res) => {
    const { code, state, error } = req.query;
    const result = await processYouTubeOAuthCallback({ code, state, error });

    if (result?.selectionTicket) {
        res.cookie(SELECTION_TICKET_COOKIE, result.selectionTicket, getSelectionTicketCookieOptions());
    } else {
        res.clearCookie(SELECTION_TICKET_COOKIE, getClearSelectionTicketCookieOptions());
    }

    return res.redirect(result.redirectUrl);
});

const getPendingYouTubeChannelsHandler = asyncHandler(async (req, res) => {
    const ticket = req.cookies?.[SELECTION_TICKET_COOKIE] || req.body?.ticket;
    if (!ticket || typeof ticket !== "string") {
        throw createApiError(400, "Channel selection ticket is required.");
    }

    const result = await getPendingYouTubeChannels({
        creatorId: req.user.userId,
        ticket
    });

    return sendResponse(res, 200, "Pending YouTube channels retrieved successfully", result);
});

const selectYouTubeChannelsHandler = asyncHandler(async (req, res) => {
    const ticket = req.cookies?.[SELECTION_TICKET_COOKIE] || req.body?.ticket;
    const { selectedChannelIds } = req.body || {};

    if (!ticket || typeof ticket !== "string") {
        throw createApiError(400, "Channel selection ticket is required.");
    }
    if (!Array.isArray(selectedChannelIds) || selectedChannelIds.length === 0) {
        throw createApiError(400, "Please select at least one YouTube channel.");
    }

    const result = await selectAndPersistYouTubeChannels({
        creatorId: req.user.userId,
        ticket,
        selectedChannelIds
    });

    res.clearCookie(SELECTION_TICKET_COOKIE, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/api/creator/youtube"
    });

    return sendResponse(res, 200, "YouTube channels connected successfully", result);
});

const getConnectedYouTubeAccountDetails = asyncHandler(async (req, res) => {
    const data = await getConnectedYouTubeAccount(req.user.userId);
    return sendResponse(res, 200, "YouTube account details retrieved successfully", data);
});

const refreshYouTubeAccount = asyncHandler(async (req, res) => {
    const channelId = req.params?.channelId || null;
    const channels = await refreshYouTubeAccountMetrics(req.user.userId, channelId);

    return sendResponse(res, 200, "YouTube channel metrics refreshed successfully", {
        channels
    });
});

const disconnectYouTubeChannelHandler = asyncHandler(async (req, res) => {
    const { channelId } = req.params;
    if (!channelId || typeof channelId !== "string" || !channelId.trim()) {
        throw createApiError(400, "Valid YouTube channelId is required.");
    }

    const channel = await disconnectYouTubeChannel(req.user.userId, channelId);
    return sendResponse(res, 200, "YouTube channel disconnected successfully", { channel });
});

const disconnectYouTubeConnectionHandler = asyncHandler(async (req, res) => {
    const result = await disconnectYouTubeConnection(req.user.userId);
    return sendResponse(res, 200, "YouTube Google connection disconnected successfully", result);
});

export {
    initiateYouTubeConnect,
    handleYouTubeCallback,
    getPendingYouTubeChannelsHandler,
    selectYouTubeChannelsHandler,
    getConnectedYouTubeAccountDetails,
    refreshYouTubeAccount,
    disconnectYouTubeChannelHandler,
    disconnectYouTubeConnectionHandler
};
