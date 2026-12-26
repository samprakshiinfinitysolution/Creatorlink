import mongoose from "mongoose";
import createApiError from "../../utils/ApiError.js";

// Validates send message request payload.
// bookingId and campaignId are optional for unified direct messaging; when supplied,
// they must be valid ObjectIds and are strictly validated server-side.
const validateSendMessage = (req, res, next) => {
    const { recipientId, bookingId, message, attachments, campaignId } = req.body;

    if (!recipientId || !mongoose.Types.ObjectId.isValid(recipientId)) {
        throw createApiError(
            400,
            "Valid recipientId is required"
        );
    }

    if (bookingId !== undefined && bookingId !== null && bookingId !== "" && !mongoose.Types.ObjectId.isValid(bookingId)) {
        throw createApiError(
            400,
            "Invalid bookingId format"
        );
    }

    if (campaignId !== undefined && campaignId !== null && campaignId !== "" && !mongoose.Types.ObjectId.isValid(campaignId)) {
        throw createApiError(
            400,
            "Invalid campaignId format"
        );
    }

    const hasMessage = typeof message === "string" && message.trim().length > 0;
    const hasAttachments = Array.isArray(attachments) && attachments.length > 0;

    if (attachments !== undefined && !Array.isArray(attachments)) {
        throw createApiError(
            400,
            "Attachments must be an array of file URLs"
        );
    }

    if (!hasMessage && !hasAttachments) {
        throw createApiError(
            400,
            "Message content is required and cannot be empty"
        );
    }

    next();
};

// Validates conversation ID parameter
const validateConversationIdParam = (req, res, next) => {
    const { id } = req.params;

    if (!id || !mongoose.Types.ObjectId.isValid(id)) {
        throw createApiError(
            400,
            "Valid conversation ID is required"
        );
    }

    next();
};

// Validates query parameters for fetching conversations list
const validateGetConversationsQuery = (req, res, next) => {
    const { page, limit } = req.query;

    if (page !== undefined) {
        const parsedPage = Number(page);
        if (!Number.isInteger(parsedPage) || parsedPage < 1) {
            throw createApiError(
                400,
                "Page must be a valid positive integer"
            );
        }
    }

    if (limit !== undefined) {
        const parsedLimit = Number(limit);
        if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
            throw createApiError(
                400,
                "Limit must be a valid positive integer"
            );
        }
    }

    next();
};

export {
    validateSendMessage,
    validateConversationIdParam,
    validateGetConversationsQuery
};
