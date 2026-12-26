import { getApps } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";
import { isFirebaseInitialized } from "../config/firebaseAdmin.js";
import Auth from "../modules/auth/auth.model.js";

const INVALID_TOKEN_CODES = new Set([
    "messaging/invalid-registration-token",
    "messaging/registration-token-not-registered",
    "messaging/invalid-argument"
]);

/**
 * Send an FCM push notification to all saved device tokens of a user.
 * Automatically removes invalid or unregistered tokens from the user document.
 *
 * @param {string|import("mongoose").Types.ObjectId} userId
 * @param {{ title: string, body: string, data?: Record<string, unknown> }} payload
 */
export const sendPushNotification = async (userId, { title, body, data = {} } = {}) => {
    if (!isFirebaseInitialized || getApps().length === 0) {
        return { success: false, reason: "firebase_not_initialized" };
    }

    if (!userId || !title || !body) {
        return { success: false, reason: "missing_parameters" };
    }

    const user = await Auth.findById(userId).select("fcmTokens");
    if (!user || !Array.isArray(user.fcmTokens) || user.fcmTokens.length === 0) {
        return { success: true, sentCount: 0, failureCount: 0 };
    }

    const tokens = [...new Set(user.fcmTokens.map((entry) => entry?.token).filter(Boolean))];
    if (tokens.length === 0) {
        return { success: true, sentCount: 0, failureCount: 0 };
    }

    // FCM data payload values must be strings
    const stringifiedData = {};
    if (data && typeof data === "object") {
        for (const [key, value] of Object.entries(data)) {
            if (value !== undefined && value !== null) {
                stringifiedData[key] = typeof value === "string" ? value : JSON.stringify(value);
            }
        }
    }

    const message = {
        tokens,
        notification: {
            title: String(title),
            body: String(body)
        },
        data: stringifiedData
    };

    try {
        const response = await getMessaging().sendEachForMulticast(message);

        const invalidTokens = [];
        response.responses.forEach((res, index) => {
            if (!res.success) {
                const code = res.error?.code;
                if (code && INVALID_TOKEN_CODES.has(code)) {
                    invalidTokens.push(tokens[index]);
                }
            }
        });

        if (invalidTokens.length > 0) {
            await Auth.updateOne(
                { _id: userId },
                { $pull: { fcmTokens: { token: { $in: invalidTokens } } } }
            );
        }

        return {
            success: true,
            sentCount: response.successCount,
            failureCount: response.failureCount,
            removedTokensCount: invalidTokens.length
        };
    } catch (error) {
        console.error("[sendPushNotification] Error sending multicast:", error?.message || error);
        return { success: false, error: error?.message || "Failed to send push notification" };
    }
};

export default sendPushNotification;
