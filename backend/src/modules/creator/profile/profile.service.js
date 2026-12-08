import CreatorProfile from "./profile.model.js";
import Auth from "../../auth/auth.model.js";
import InstagramAccount from "../instagram/instagram.model.js";
import FacebookAccount from "../facebook/facebook.model.js";
import YouTubeConnection from "../youtube/youtubeConnection.model.js";
import YouTubeAccount from "../youtube/youtube.model.js";
import FacebookProfile from "../facebook/facebookProfile.model.js";
import createApiError from "../../../utils/ApiError.js";
import Portfolio from "../portfolio/portfolio.model.js";
import CreatorService from "../services/services.model.js";
import Workspace from "../../workspace/workspace.model.js";
import Booking from "../../booking/booking.model.js";
import { getUserVerificationStatusService } from "../../admin/verification/verification.service.js";
import { emitVerificationEventToAdmins } from "../../../socket/socket.js";

const resolveVerifiedInstagramUrl = (igAccount) => {
    if (!igAccount || typeof igAccount !== "object") return "";
    const username = typeof igAccount.username === "string" ? igAccount.username.trim() : "";
    return username ? `https://instagram.com/${username}` : "";
};

const resolveVerifiedFacebookUrl = (fbAccount) => {
    if (!fbAccount || typeof fbAccount !== "object") return "";
    if (typeof fbAccount.pageUrl === "string" && fbAccount.pageUrl.trim()) {
        return fbAccount.pageUrl.trim();
    }
    if (typeof fbAccount.username === "string" && fbAccount.username.trim()) {
        return `https://facebook.com/${fbAccount.username.trim()}`;
    }
    if (typeof fbAccount.pageId === "string" && fbAccount.pageId.trim()) {
        return `https://facebook.com/${fbAccount.pageId.trim()}`;
    }
    return "";
};

const formatInstagramConnection = (igAccount) => {
    if (!igAccount) return null;
    const isConnected = igAccount.status ? igAccount.status === "CONNECTED" : true;
    const isExpired = igAccount.status === "EXPIRED";
    return {
        isConnected,
        isExpired,
        status: igAccount.status || "CONNECTED",
        username: igAccount.username
    };
};

const selectPrimaryFacebookPage = (fbAccounts = []) => {
    if (!Array.isArray(fbAccounts) || fbAccounts.length === 0) return null;
    const connectedPage = fbAccounts.find((page) => !page?.status || page.status === "CONNECTED");
    return connectedPage || fbAccounts[0] || null;
};

const formatFacebookConnection = (fbAccount) => {
    if (!fbAccount) return null;
    const isConnected = fbAccount.status ? fbAccount.status === "CONNECTED" : true;
    const isExpired = fbAccount.status === "EXPIRED";
    return {
        isConnected,
        isExpired,
        status: fbAccount.status || "CONNECTED",
        pageId: fbAccount.pageId || "",
        pageName: fbAccount.pageName || "",
        username: fbAccount.username || "",
        pageUrl: resolveVerifiedFacebookUrl(fbAccount)
    };
};

const formatFacebookPageItem = (fbAccount) => {
    if (!fbAccount) return null;
    const isConnected = fbAccount.status ? fbAccount.status === "CONNECTED" : true;
    const isExpired = fbAccount.status === "EXPIRED";
    return {
        isConnected,
        isExpired,
        status: fbAccount.status || "CONNECTED",
        pageId: fbAccount.pageId || "",
        pageName: fbAccount.pageName || "",
        username: fbAccount.username || "",
        category: fbAccount.category || "",
        pageUrl: resolveVerifiedFacebookUrl(fbAccount),
        followersCount: typeof fbAccount.followersCount === "number" ? fbAccount.followersCount : 0,
        fanCount: typeof fbAccount.fanCount === "number" ? fbAccount.fanCount : 0,
        profilePictureUrl: fbAccount.profilePictureUrl || "",
        lastSyncedAt: fbAccount.lastSyncedAt || null,
        disconnectionReason: fbAccount.disconnectionReason || ""
    };
};

const formatFacebookProfileConnection = (fbProfile) => {
    if (!fbProfile || fbProfile.status === "DISCONNECTED") return null;
    const isConnected = fbProfile.status ? fbProfile.status === "CONNECTED" : true;
    const isExpired = fbProfile.status === "EXPIRED";
    return {
        isConnected,
        isExpired,
        status: fbProfile.status || "CONNECTED",
        facebookUserId: fbProfile.facebookUserId || "",
        name: fbProfile.name || "",
        profilePictureUrl: fbProfile.profilePictureUrl || "",
        disconnectionReason: fbProfile.disconnectionReason || ""
    };
};

const fetchLinkedFacebookState = async (userId) => {
    const [fbPages, fbProfile] = await Promise.all([
        FacebookAccount.find({
            creator: userId,
            status: { $ne: "DISCONNECTED" }
        })
            .sort({ createdAt: 1 })
            .select("status pageId pageName username pageUrl category followersCount fanCount profilePictureUrl lastSyncedAt disconnectionReason syncVersion createdAt updatedAt")
            .lean(),
        FacebookProfile.findOne({ creator: userId })
            .select("facebookUserId name profilePictureUrl status disconnectionReason")
            .lean()
    ]);

    const pages = Array.isArray(fbPages) ? fbPages : [];
    const primaryPage = selectPrimaryFacebookPage(pages);

    return {
        fbPages: pages,
        primaryPage,
        fbProfile
    };
};


// Create a creator profile for the authenticated user.
const createProfileService = async (userId, profileData) => {

    // Check whether this Auth user already has a creator profile.
    const existingProfile = await CreatorProfile.findOne({
        user: userId
    });

    if (existingProfile) {
        throw createApiError(
            409,
            "Creator profile already exists"
        );
    }

    // Defense-in-depth: strip protected/system fields and ensure authenticated userId cannot be overridden
    const sanitizedData = { ...profileData };
    if (
        sanitizedData.socialLinks &&
        typeof sanitizedData.socialLinks === "object" &&
        !Array.isArray(sanitizedData.socialLinks)
    ) {
        sanitizedData.socialLinks = { ...sanitizedData.socialLinks };
    }
    delete sanitizedData.user;
    delete sanitizedData.isDemo;
    delete sanitizedData.isVerifiedBadge;
    delete sanitizedData.isOnboarded;

    // Check for linked Instagram and Facebook accounts (CONNECTED or EXPIRED) to protect verified fields
    const [linkedInstagram, facebookState] = await Promise.all([
        InstagramAccount.findOne({
            creator: userId,
            status: { $ne: "DISCONNECTED" }
        }).select("username followersCount engagementRate status").lean(),
        fetchLinkedFacebookState(userId)
    ]);
    const linkedFacebook = facebookState.primaryPage;

    if (linkedInstagram) {
        // Protect verified metrics: populate from Instagram and ignore client-supplied input
        sanitizedData.followerCount = typeof linkedInstagram.followersCount === "number" ? linkedInstagram.followersCount : null;
        sanitizedData.engagementRate = typeof linkedInstagram.engagementRate === "number" ? linkedInstagram.engagementRate : null;

        const verifiedIgUrl = resolveVerifiedInstagramUrl(linkedInstagram);
        if (verifiedIgUrl) {
            sanitizedData.socialLinks = {
                ...(sanitizedData.socialLinks && typeof sanitizedData.socialLinks === "object" ? sanitizedData.socialLinks : {}),
                instagram: verifiedIgUrl
            };
        } else if (sanitizedData.socialLinks && typeof sanitizedData.socialLinks === "object") {
            delete sanitizedData.socialLinks.instagram;
        }
        delete sanitizedData["socialLinks.instagram"];
    } else {
        // Manual input handling for non-connected creators
        if (sanitizedData.followerCount !== undefined && sanitizedData.followerCount !== null && sanitizedData.followerCount !== "") {
            sanitizedData.followerCount = Math.round(Number(sanitizedData.followerCount));
        } else if (sanitizedData.followerCount === "") {
            sanitizedData.followerCount = null;
        }

        if (sanitizedData.engagementRate !== undefined && sanitizedData.engagementRate !== null && sanitizedData.engagementRate !== "") {
            sanitizedData.engagementRate = Number(parseFloat(sanitizedData.engagementRate).toFixed(2));
        } else if (sanitizedData.engagementRate === "") {
            sanitizedData.engagementRate = null;
        }
    }

    if (linkedFacebook) {
        const verifiedFbUrl = resolveVerifiedFacebookUrl(linkedFacebook);
        if (verifiedFbUrl) {
            sanitizedData.socialLinks = {
                ...(sanitizedData.socialLinks && typeof sanitizedData.socialLinks === "object" ? sanitizedData.socialLinks : {}),
                facebook: verifiedFbUrl
            };
        } else if (sanitizedData.socialLinks && typeof sanitizedData.socialLinks === "object") {
            delete sanitizedData.socialLinks.facebook;
        }
        delete sanitizedData["socialLinks.facebook"];
    }


    // Synchronize Auth user full name if provided
    if (sanitizedData.name !== undefined) {
        const trimmedName = typeof sanitizedData.name === "string" ? sanitizedData.name.trim() : "";
        if (trimmedName.length >= 2 && trimmedName.length <= 70) {
            await Auth.findByIdAndUpdate(userId, { name: trimmedName });
        }
        delete sanitizedData.name;
    }

    // Create the profile using Auth._id.
    const profile = await CreatorProfile.create({
        ...sanitizedData,
        user: userId
    });

    await profile.populate(
        "user",
        "name email role"
    );

    return profile;
};


// Get the creator profile of the authenticated user.
const getMyProfileService = async (userId) => {

    const profile = await CreatorProfile.findOne({
        user: userId
    }).populate(
        "user",
        "name email role"
    );

    if (!profile) {
        throw createApiError(
            404,
            "Creator profile not found"
        );
    }

    const profileObj = profile.toObject();

    try {
        profileObj.verification = await getUserVerificationStatusService(userId);
    } catch (verifErr) {
        console.error("Failed to attach verification status to creator profile:", verifErr);
    }

    try {
        const [wsCount, bookingCount] = await Promise.all([
            Workspace.countDocuments({ creator: userId }),
            Booking.countDocuments({ creator: userId, status: { $in: ["accepted", "completed"] } })
        ]);
        profileObj.collaborationsCount = Math.max(wsCount, bookingCount);
        profileObj.completedCampaignsCount = await Workspace.countDocuments({ creator: userId, status: "completed" });
    } catch (collabErr) {
        console.error("Failed to attach collaborationsCount to creator profile:", collabErr);
    }

    try {
        const instagramAccount = await InstagramAccount.findOne({
            creator: userId,
            status: { $ne: "DISCONNECTED" }
        }).select("status username followersCount engagementRate syncVersion").lean();

        const isConnected = instagramAccount ? (instagramAccount.status ? instagramAccount.status === "CONNECTED" : true) : false;
        const isExpired = instagramAccount ? instagramAccount.status === "EXPIRED" : false;

        profileObj.instagramConnection = instagramAccount ? {
            isConnected,
            isExpired,
            status: instagramAccount.status || "CONNECTED",
            username: instagramAccount.username
        } : null;

        // Auto-heal orphaned Instagram snapshots:
        // If profile has instagramSyncVersion set, but no active connected/expired InstagramAccount exists for this creator,
        // it means the connection was transferred, deleted, or orphaned. Clean up stale verified metrics so ghost followers/ER
        // are not displayed while Settings says "Ready to Connect".
        if (!instagramAccount && profileObj.instagramSyncVersion) {
            profileObj.followerCount = null;
            profileObj.engagementRate = null;
            profileObj.instagramSyncVersion = null;
            CreatorProfile.updateOne(
                { user: userId, instagramSyncVersion: { $ne: null } },
                { $set: { followerCount: null, engagementRate: null, instagramSyncVersion: null } }
            ).catch((err) => console.error("Failed to clean up orphaned creator profile Instagram metrics:", err));
        }

        // Active connection synchronization:
        // If an active CONNECTED Instagram account exists, ensure the returned profile response contains
        // verified follower count, engagement rate, and the official Instagram profile URL.
        if (isConnected) {
            let needsDbSync = false;
            const dbUpdate = {};

            // 1. Follower Count synchronization
            if (typeof instagramAccount.followersCount === "number") {
                if (profileObj.followerCount === null || profileObj.followerCount === undefined || profileObj.followerCount !== instagramAccount.followersCount) {
                    profileObj.followerCount = instagramAccount.followersCount;
                    dbUpdate.followerCount = instagramAccount.followersCount;
                    needsDbSync = true;
                }
            }

            // 2. Engagement Rate synchronization
            if (typeof instagramAccount.engagementRate === "number") {
                if (profileObj.engagementRate === null || profileObj.engagementRate === undefined || profileObj.engagementRate !== instagramAccount.engagementRate) {
                    profileObj.engagementRate = instagramAccount.engagementRate;
                    dbUpdate.engagementRate = instagramAccount.engagementRate;
                    needsDbSync = true;
                }
            }

            // 3. Instagram Profile URL synchronization from verified username
            const expectedIgUrl = (instagramAccount.username && typeof instagramAccount.username === "string" && instagramAccount.username.trim())
                ? `https://instagram.com/${instagramAccount.username.trim()}`
                : "";
            if (expectedIgUrl) {
                if (!profileObj.socialLinks) {
                    profileObj.socialLinks = {};
                }
                const currentIgUrl = typeof profileObj.socialLinks.instagram === "string"
                    ? profileObj.socialLinks.instagram.trim()
                    : "";
                if (currentIgUrl !== expectedIgUrl) {
                    profileObj.socialLinks.instagram = expectedIgUrl;
                    dbUpdate["socialLinks.instagram"] = expectedIgUrl;
                    needsDbSync = true;
                }
            }

            // 4. Sync version tracking
            if (typeof instagramAccount.syncVersion === "number") {
                if (profileObj.instagramSyncVersion !== instagramAccount.syncVersion) {
                    profileObj.instagramSyncVersion = instagramAccount.syncVersion;
                    dbUpdate.instagramSyncVersion = instagramAccount.syncVersion;
                    needsDbSync = true;
                }
            }

            if (needsDbSync && Object.keys(dbUpdate).length > 0) {
                CreatorProfile.updateOne(
                    { user: userId },
                    { $set: dbUpdate }
                ).catch((err) => console.error("Failed to synchronize CreatorProfile Instagram snapshot:", err));
            }
        }
    } catch (igErr) {
        console.error("Failed to attach instagramConnection status to creator profile:", igErr);
    }

    try {
        const { fbPages, primaryPage: facebookAccount, fbProfile } = await fetchLinkedFacebookState(userId);

        const isFbConnected = facebookAccount ? (facebookAccount.status ? facebookAccount.status === "CONNECTED" : true) : false;

        profileObj.facebookConnection = formatFacebookConnection(facebookAccount);
        profileObj.facebookPages = fbPages.map(formatFacebookPageItem).filter(Boolean);
        profileObj.facebookProfileConnection = formatFacebookProfileConnection(fbProfile);

        // Auto-heal orphaned Facebook snapshots:
        // If profile has facebookSyncVersion set, but no active connected/expired FacebookAccount exists,
        // clean up the stale Meta-synced URL snapshot without touching manually added URLs (where facebookSyncVersion is null).
        if (!facebookAccount && profileObj.facebookSyncVersion) {
            profileObj.facebookSyncVersion = null;
            if (profileObj.socialLinks) {
                profileObj.socialLinks.facebook = "";
            }
            CreatorProfile.updateOne(
                { user: userId, facebookSyncVersion: { $ne: null } },
                { $set: { "socialLinks.facebook": "", facebookSyncVersion: null } }
            ).catch((err) => console.error("Failed to clean up orphaned creator profile Facebook link:", err));
        }

        // Active connection synchronization:
        // If an active CONNECTED Facebook account exists, ensure the returned profile response contains
        // the verified Facebook Page URL and sync version.
        if (isFbConnected) {
            let needsFbSync = false;
            const fbDbUpdate = {};

            const expectedFbUrl = resolveVerifiedFacebookUrl(facebookAccount);
            if (expectedFbUrl) {
                if (!profileObj.socialLinks) {
                    profileObj.socialLinks = {};
                }
                const currentFbUrl = typeof profileObj.socialLinks.facebook === "string"
                    ? profileObj.socialLinks.facebook.trim()
                    : "";
                if (currentFbUrl !== expectedFbUrl) {
                    profileObj.socialLinks.facebook = expectedFbUrl;
                    fbDbUpdate["socialLinks.facebook"] = expectedFbUrl;
                    needsFbSync = true;
                }
            }

            if (typeof facebookAccount.syncVersion === "number") {
                if (profileObj.facebookSyncVersion !== facebookAccount.syncVersion) {
                    profileObj.facebookSyncVersion = facebookAccount.syncVersion;
                    fbDbUpdate.facebookSyncVersion = facebookAccount.syncVersion;
                    needsFbSync = true;
                }
            }

            if (needsFbSync && Object.keys(fbDbUpdate).length > 0) {
                CreatorProfile.updateOne(
                    { user: userId },
                    { $set: fbDbUpdate }
                ).catch((err) => console.error("Failed to synchronize CreatorProfile Facebook snapshot:", err));
            }
        }
    } catch (fbErr) {
        console.error("Failed to attach facebookConnection status to creator profile:", fbErr);
    }

    return profileObj;
};


// Update the creator profile of the authenticated user.
// Update the creator profile of the authenticated user.
const updateProfileService = async (userId, profileData) => {

    const updateOps = { ...profileData };
    if (
        updateOps.socialLinks &&
        typeof updateOps.socialLinks === "object" &&
        !Array.isArray(updateOps.socialLinks)
    ) {
        updateOps.socialLinks = { ...updateOps.socialLinks };
    }

    // Protected fields cannot be overridden by client
    delete updateOps.user;
    delete updateOps.isDemo;
    delete updateOps.isVerifiedBadge;
    delete updateOps.isOnboarded;

    // Check if creator has active/linked Instagram or Facebook accounts (CONNECTED or EXPIRED)
    const [linkedInstagram, facebookState] = await Promise.all([
        InstagramAccount.findOne({
            creator: userId,
            status: { $ne: "DISCONNECTED" }
        }).select("status username followersCount engagementRate").lean(),
        fetchLinkedFacebookState(userId)
    ]);
    const linkedFacebook = facebookState.primaryPage;

    const isInstagramLinked = Boolean(linkedInstagram);
    const isFacebookLinked = Boolean(linkedFacebook);

    if (isInstagramLinked) {
        // Protected social metrics & link: Client request CANNOT overwrite Meta-verified metrics or Instagram URL
        delete updateOps.followerCount;
        delete updateOps.engagementRate;
        if (updateOps.socialLinks && typeof updateOps.socialLinks === "object") {
            delete updateOps.socialLinks.instagram;
        }
        delete updateOps["socialLinks.instagram"];
    } else {
        // Update follower count for non-connected creators
        if (updateOps.followerCount !== undefined) {
            if (updateOps.followerCount === null || updateOps.followerCount === "") {
                updateOps.followerCount = null;
            } else {
                updateOps.followerCount = Math.round(Number(updateOps.followerCount));
            }
        }

        // Update engagement rate for non-connected creators
        if (updateOps.engagementRate !== undefined) {
            if (updateOps.engagementRate === null || updateOps.engagementRate === "") {
                updateOps.engagementRate = null;
            } else {
                updateOps.engagementRate = Number(parseFloat(updateOps.engagementRate).toFixed(2));
            }
        }
    }

    if (isFacebookLinked) {
        // Protected social link: Client request CANNOT overwrite or clear verified Facebook Page URL
        if (updateOps.socialLinks && typeof updateOps.socialLinks === "object") {
            delete updateOps.socialLinks.facebook;
        }
        delete updateOps["socialLinks.facebook"];
    }

    // Synchronize Auth user full name if provided
    if (updateOps.name !== undefined) {
        const trimmedName = typeof updateOps.name === "string" ? updateOps.name.trim() : "";
        if (trimmedName.length >= 2 && trimmedName.length <= 70) {
            await Auth.findByIdAndUpdate(userId, { name: trimmedName });
        }
        delete updateOps.name;
    }
    // Convert empty string dob or gender to null so Mongoose clears them without schema enum errors
    if (updateOps.dob === "") {
        updateOps.dob = null;
    }
    if (updateOps.gender === "") {
        updateOps.gender = null;
    }

    // Flatten socialLinks object to dot notation to preserve existing keys during partial updates
    if (
        updateOps.socialLinks &&
        typeof updateOps.socialLinks === "object" &&
        !Array.isArray(updateOps.socialLinks)
    ) {
        for (const [key, value] of Object.entries(updateOps.socialLinks)) {
            updateOps[`socialLinks.${key}`] = value;
        }
        delete updateOps.socialLinks;
    }

    // Protect verified Instagram & Facebook links from any client overwrite when linked (CONNECTED or EXPIRED)
    if (isInstagramLinked) {
        delete updateOps["socialLinks.instagram"];
    }
    if (isFacebookLinked) {
        delete updateOps["socialLinks.facebook"];
    }

    const profile = await CreatorProfile.findOneAndUpdate(
        {
            user: userId
        },
        {
            $set: updateOps
        },
        {
            new: true,
            runValidators: true
        }
    ).populate(
        "user",
        "name email role"
    );

    if (!profile) {
        throw createApiError(
            404,
            "Creator profile not found"
        );
    }

    const profileObj = profile.toObject();

    try {
        profileObj.verification = await getUserVerificationStatusService(userId);
    } catch (verifErr) {
        console.error("Failed to attach verification status to creator profile:", verifErr);
    }

    try {
        const [wsCount, bookingCount] = await Promise.all([
            Workspace.countDocuments({ creator: userId }),
            Booking.countDocuments({ creator: userId, status: { $in: ["accepted", "completed"] } })
        ]);
        profileObj.collaborationsCount = Math.max(wsCount, bookingCount);
        profileObj.completedCampaignsCount = await Workspace.countDocuments({ creator: userId, status: "completed" });
    } catch (collabErr) {
        console.error("Failed to attach collaborationsCount to creator profile:", collabErr);
    }

    // Emit live profile update to admins so open verification detail modals show fresh data
    try {
        emitVerificationEventToAdmins("verification:applicant_profile_updated", {
            userId: userId.toString(),
            role: "creator",
            profile: profileObj
        });
    } catch (socketErr) {
        console.error("Failed to emit creator profile update to admins:", socketErr);
    }

    profileObj.instagramConnection = formatInstagramConnection(linkedInstagram);
    profileObj.facebookConnection = formatFacebookConnection(linkedFacebook);
    profileObj.facebookPages = facebookState.fbPages.map(formatFacebookPageItem).filter(Boolean);
    profileObj.facebookProfileConnection = formatFacebookProfileConnection(facebookState.fbProfile);

    return profileObj;
};


// Finalizes creator onboarding after strictly verifying required profile details, at least one portfolio item, and at least one active service.
const completeOnboardingService = async (userId, data = {}) => {

    // 1. Fetch existing profile or create one if none exists yet
    let profile = await CreatorProfile.findOne({
        user: userId
    });

    // Synchronize Auth user full name if provided
    if (data.name !== undefined) {
        const trimmedName = typeof data.name === "string" ? data.name.trim() : "";
        if (trimmedName.length >= 2 && trimmedName.length <= 70) {
            await Auth.findByIdAndUpdate(userId, { name: trimmedName });
        }
    }

    // Check for linked Instagram & Facebook accounts (CONNECTED or EXPIRED) to protect verified social data
    const [linkedInstagram, facebookState] = await Promise.all([
        InstagramAccount.findOne({
            creator: userId,
            status: { $ne: "DISCONNECTED" }
        }).select("status username followersCount engagementRate").lean(),
        fetchLinkedFacebookState(userId)
    ]);
    const linkedFacebook = facebookState.primaryPage;

    const verifiedIgUrl = resolveVerifiedInstagramUrl(linkedInstagram);
    const verifiedFbUrl = resolveVerifiedFacebookUrl(linkedFacebook);

    if (!profile) {
        const sanitizedData = { ...data };
        delete sanitizedData.user;
        delete sanitizedData.isDemo;
        delete sanitizedData.isVerifiedBadge;
        delete sanitizedData.isOnboarded;
        delete sanitizedData.name;
        delete sanitizedData["socialLinks.instagram"];
        delete sanitizedData["socialLinks.facebook"];

        if (linkedInstagram) {
            // Protect verified metrics: populate from Instagram and ignore client-supplied input
            sanitizedData.followerCount = typeof linkedInstagram.followersCount === "number" ? linkedInstagram.followersCount : null;
            sanitizedData.engagementRate = typeof linkedInstagram.engagementRate === "number" ? linkedInstagram.engagementRate : null;
        } else {
            // Manual input handling for non-connected creators
            if (sanitizedData.followerCount !== undefined && sanitizedData.followerCount !== null && sanitizedData.followerCount !== "") {
                sanitizedData.followerCount = Math.round(Number(sanitizedData.followerCount));
            } else if (sanitizedData.followerCount === "") {
                sanitizedData.followerCount = null;
            }

            if (sanitizedData.engagementRate !== undefined && sanitizedData.engagementRate !== null && sanitizedData.engagementRate !== "") {
                sanitizedData.engagementRate = Number(parseFloat(sanitizedData.engagementRate).toFixed(2));
            } else if (sanitizedData.engagementRate === "") {
                sanitizedData.engagementRate = null;
            }
        }

        const hasIncomingSocial = Boolean(
            sanitizedData.socialLinks &&
            typeof sanitizedData.socialLinks === "object" &&
            !Array.isArray(sanitizedData.socialLinks)
        );
        if (hasIncomingSocial || linkedInstagram || linkedFacebook) {
            const nextSocial = hasIncomingSocial ? { ...sanitizedData.socialLinks } : {};
            if (linkedInstagram) {
                delete nextSocial.instagram;
                if (verifiedIgUrl) {
                    nextSocial.instagram = verifiedIgUrl;
                }
            }
            if (linkedFacebook) {
                delete nextSocial.facebook;
                if (verifiedFbUrl) {
                    nextSocial.facebook = verifiedFbUrl;
                }
            }
            sanitizedData.socialLinks = nextSocial;
        }

        profile = await CreatorProfile.create({
            ...sanitizedData,
            user: userId
        });
    } else {
        // Apply any freshly provided fields
        if (data.title !== undefined) profile.title = typeof data.title === "string" ? data.title.trim() : "";
        if (data.bio !== undefined) profile.bio = typeof data.bio === "string" ? data.bio.trim() : "";
        if (data.category !== undefined) profile.category = typeof data.category === "string" ? data.category.trim() : "";
        if (Array.isArray(data.keywords)) profile.keywords = data.keywords;
        if (data.location !== undefined) profile.location = typeof data.location === "string" ? data.location.trim() : "";
        if (data.profileImage !== undefined) profile.profileImage = data.profileImage;
        if (data.dob !== undefined) profile.dob = data.dob ? new Date(data.dob) : null;
        if (data.gender !== undefined) profile.gender = data.gender;
        if (Array.isArray(data.languages)) profile.languages = data.languages;
        if (data.ethnicity !== undefined) profile.ethnicity = data.ethnicity;

        const hasIncomingSocial = Boolean(
            data.socialLinks &&
            typeof data.socialLinks === "object" &&
            !Array.isArray(data.socialLinks)
        );
        if (hasIncomingSocial || linkedInstagram || linkedFacebook) {
            const existingSocial = profile.socialLinks?.toObject ? profile.socialLinks.toObject() : profile.socialLinks || {};
            const incomingSocial = hasIncomingSocial ? { ...data.socialLinks } : {};

            if (linkedInstagram) {
                delete incomingSocial.instagram;
            }
            if (linkedFacebook) {
                delete incomingSocial.facebook;
            }

            const nextSocial = {
                ...existingSocial,
                ...incomingSocial
            };

            if (linkedInstagram && verifiedIgUrl) {
                nextSocial.instagram = verifiedIgUrl;
            }
            if (linkedFacebook && verifiedFbUrl) {
                nextSocial.facebook = verifiedFbUrl;
            }

            profile.socialLinks = nextSocial;
        }
    }

    // 2. Strict backend verification of required profile fields
    const resolvedTitle = profile.title && profile.title.trim();
    const resolvedBio = profile.bio && profile.bio.trim();
    const resolvedCategory = profile.category && profile.category.trim();
    const resolvedKeywords = Array.isArray(profile.keywords) && profile.keywords.length > 0;
    const resolvedLocation = profile.location && profile.location.trim();
    const resolvedDob = profile.dob && !Number.isNaN(new Date(profile.dob).getTime());
    const resolvedGender = profile.gender && profile.gender.trim();
    const resolvedLanguages = Array.isArray(profile.languages) && profile.languages.length > 0;

    const socialObj = profile.socialLinks?.toObject ? profile.socialLinks.toObject() : profile.socialLinks || {};
    const hasValidSocial = Boolean(
        socialObj &&
        Object.values(socialObj).some(
            (link) => typeof link === "string" && link.trim().length > 0
        )
    );

    if (
        !resolvedTitle ||
        !resolvedBio ||
        !resolvedCategory ||
        !resolvedKeywords ||
        !resolvedLocation ||
        !resolvedDob ||
        !resolvedGender ||
        !resolvedLanguages ||
        !hasValidSocial
    ) {
        throw createApiError(
            400,
            "Required profile details (headline, bio, category, keywords, location, date of birth, gender, languages, social links) must be completed before finishing onboarding."
        );
    }

    // 2B. Strict backend verification of active connected Instagram and Facebook accounts
    const hasValidInstagramConnection = Boolean(
        linkedInstagram &&
        linkedInstagram.status === "CONNECTED" &&
        typeof linkedInstagram.username === "string" &&
        linkedInstagram.username.trim().length > 0
    );
    if (!hasValidInstagramConnection) {
        throw createApiError(
            400,
            linkedInstagram?.status === "EXPIRED"
                ? "Your Instagram connection has expired. Please reconnect your Instagram account before completing onboarding."
                : "An active connected Instagram account is required before completing onboarding."
        );
    }

    // Product rule: Creator onboarding strictly requires at least one active CONNECTED Facebook Page
    // (a FacebookAccount record with status === "CONNECTED" and a valid pageId).
    // A Personal Facebook Profile connection alone (FacebookProfile) does NOT satisfy onboarding.
    const hasValidFacebookConnection = Boolean(
        linkedFacebook &&
        linkedFacebook.status === "CONNECTED" &&
        typeof linkedFacebook.pageId === "string" &&
        linkedFacebook.pageId.trim().length > 0
    );
    if (!hasValidFacebookConnection) {
        throw createApiError(
            400,
            linkedFacebook?.status === "EXPIRED"
                ? "Your Facebook connection has expired. Please reconnect your Facebook account before completing onboarding."
                : "An active connected Facebook account is required before completing onboarding."
        );
    }

    const ytConnection = await YouTubeConnection.findOne({
        creator: userId,
        status: { $ne: "DISCONNECTED" }
    }).select("_id status").lean();

    const ytAccount = ytConnection && ytConnection.status === "CONNECTED"
        ? await YouTubeAccount.findOne({
              creator: userId,
              connection: ytConnection._id,
              status: "CONNECTED",
              channelId: { $type: "string", $ne: "" }
          }).select("channelId status connection").lean()
        : null;

    const hasValidYouTubeConnection = Boolean(
        ytConnection &&
        ytConnection.status === "CONNECTED" &&
        ytAccount &&
        ytAccount.status === "CONNECTED" &&
        String(ytAccount.connection) === String(ytConnection._id) &&
        typeof ytAccount.channelId === "string" &&
        ytAccount.channelId.trim().length > 0
    );

    if (!hasValidYouTubeConnection) {
        const hasExpiredChannel = ytConnection?.status === "CONNECTED"
            ? Boolean(await YouTubeAccount.exists({
                  creator: userId,
                  connection: ytConnection._id,
                  status: "EXPIRED"
              }))
            : false;
        const isYouTubeExpired = ytConnection?.status === "EXPIRED" || hasExpiredChannel;
        throw createApiError(
            400,
            isYouTubeExpired
                ? "Your YouTube connection has expired. Please reconnect your YouTube channel before completing onboarding."
                : "An active connected YouTube channel is required before completing onboarding."
        );
    }

    // 3. Verify at least one portfolio item exists
    const hasPortfolio = await Portfolio.exists({
        creator: userId
    });
    if (!hasPortfolio) {
        throw createApiError(
            400,
            "At least one portfolio project is required before completing onboarding."
        );
    }

    // 4. Verify at least one active service exists
    const hasActiveService = await CreatorService.exists({
        creator: userId,
        isActive: { $ne: false }
    });
    if (!hasActiveService) {
        throw createApiError(
            400,
            "At least one active service offering is required before completing onboarding."
        );
    }

    // 5. Mark as onboarded and persist
    profile.isOnboarded = true;
    await profile.save();

    return await profile.populate(
        "user",
        "name email role"
    );
};

export {
    createProfileService,
    getMyProfileService,
    updateProfileService,
    completeOnboardingService
};
