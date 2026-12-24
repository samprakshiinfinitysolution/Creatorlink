import {
    isValidPageSlug,
    getPublishedContent,
    getAdminContent,
    upsertContent,
} from "./content.service.js";

export const getPublicPageContent = async (req, res, next) => {
    try {
        const { pageSlug } = req.params;
        if (!isValidPageSlug(pageSlug)) {
            return res.status(400).json({ success: false, message: "Invalid page slug." });
        }

        const doc = await getPublishedContent(pageSlug);
        res.setHeader("Cache-Control", "no-store");
        if (!doc) {
            return res.status(404).json({ success: false, message: "Published content not found." });
        }

        return res.status(200).json({ success: true, data: doc });
    } catch (error) {
        return next(error);
    }
};

export const getAdminPageContent = async (req, res, next) => {
    try {
        const { pageSlug } = req.params;
        if (!isValidPageSlug(pageSlug)) {
            return res.status(400).json({ success: false, message: "Invalid page slug." });
        }

        const doc = await getAdminContent(pageSlug);
        if (!doc) {
            return res.status(404).json({ success: false, message: "Page content not found." });
        }

        return res.status(200).json({ success: true, data: doc });
    } catch (error) {
        return next(error);
    }
};

export const updateAdminPageContent = async (req, res, next) => {
    try {
        const { pageSlug } = req.params;
        if (!isValidPageSlug(pageSlug)) {
            return res.status(400).json({ success: false, message: "Invalid page slug." });
        }

        const { title, status, sections } = req.body || {};
        if (!title || typeof title !== "string" || !title.trim()) {
            return res.status(400).json({ success: false, message: "Title is required." });
        }
        if (status && status !== "draft" && status !== "published") {
            return res.status(400).json({ success: false, message: "Status must be draft or published." });
        }
        if (sections !== undefined && (typeof sections !== "object" || sections === null || Array.isArray(sections))) {
            return res.status(400).json({ success: false, message: "Sections must be a plain object." });
        }

        const updated = await upsertContent(
            pageSlug,
            { title, status, sections },
            req.user?._id || req.user?.id || null
        );

        return res.status(200).json({ success: true, data: updated });
    } catch (error) {
        return next(error);
    }
};
