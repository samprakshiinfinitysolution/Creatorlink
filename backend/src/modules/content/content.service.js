import PageContent from "./content.model.js";

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const isValidPageSlug = (slug) =>
    typeof slug === "string" && SLUG_REGEX.test(slug.trim().toLowerCase());

export const getPublishedContent = async (pageSlug) => {
    const cleanSlug = pageSlug.trim().toLowerCase();
    return PageContent.findOne({ pageSlug: cleanSlug, status: "published" }).lean();
};

export const getAdminContent = async (pageSlug) => {
    const cleanSlug = pageSlug.trim().toLowerCase();
    return PageContent.findOne({ pageSlug: cleanSlug }).lean();
};

export const upsertContent = async (pageSlug, { title, status, sections }, userId = null) => {
    const cleanSlug = pageSlug.trim().toLowerCase();
    const updatePayload = {
        pageSlug: cleanSlug,
        title: typeof title === "string" && title.trim() ? title.trim() : cleanSlug,
        status: status === "published" ? "published" : "draft",
        sections: sections && typeof sections === "object" && !Array.isArray(sections) ? sections : {},
        updatedBy: userId || null,
    };

    return PageContent.findOneAndUpdate(
        { pageSlug: cleanSlug },
        { $set: updatePayload },
        { upsert: true, returnDocument: "after", runValidators: true }
    ).lean();
};
