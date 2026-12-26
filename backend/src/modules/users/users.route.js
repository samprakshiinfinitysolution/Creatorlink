import { Router } from "express";
import Auth from "../auth/auth.model.js";

const router = Router();

const ALLOWED_PLATFORMS = new Set(["android", "ios", "web"]);

/**
 * POST /api/users/fcm-token
 * Saves or updates an FCM device token for the logged-in user (no duplicates).
 */
router.post("/fcm-token", async (req, res, next) => {
    try {
        const userId = req.user?._id || req.user?.userId || req.user?.id;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const rawToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
        if (!rawToken) {
            return res.status(400).json({ success: false, message: "FCM token is required" });
        }

        const rawPlatform = typeof req.body?.platform === "string" ? req.body.platform.trim().toLowerCase() : "android";
        const platform = ALLOWED_PLATFORMS.has(rawPlatform) ? rawPlatform : "android";

        // Remove any existing entry for this token first, then push the updated one (prevents duplicates)
        await Auth.updateOne(
            { _id: userId },
            { $pull: { fcmTokens: { token: rawToken } } }
        );

        await Auth.updateOne(
            { _id: userId },
            {
                $push: {
                    fcmTokens: {
                        token: rawToken,
                        platform,
                        updatedAt: new Date()
                    }
                }
            }
        );

        return res.status(200).json({
            success: true,
            message: "FCM token saved successfully"
        });
    } catch (error) {
        return next(error);
    }
});

/**
 * DELETE /api/users/fcm-token
 * Removes a device's FCM token on logout.
 */
router.delete("/fcm-token", async (req, res, next) => {
    try {
        const userId = req.user?._id || req.user?.userId || req.user?.id;
        if (!userId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const rawToken = typeof req.body?.token === "string" ? req.body.token.trim() : "";
        if (!rawToken) {
            return res.status(400).json({ success: false, message: "FCM token is required" });
        }

        await Auth.updateOne(
            { _id: userId },
            { $pull: { fcmTokens: { token: rawToken } } }
        );

        return res.status(200).json({
            success: true,
            message: "FCM token removed successfully"
        });
    } catch (error) {
        return next(error);
    }
});

export default router;
