import SavedCreator from "./savedCreator.model.js";
import mongoose from "mongoose";
import CreatorProfile from "../../creator/profile/profile.model.js";
import Auth from "../../auth/auth.model.js";
import CreatorService from "../../creator/services/services.model.js";
import Portfolio from "../../creator/portfolio/portfolio.model.js";
import Review from "../../reviews/reviews.model.js";
import InstagramAccount from "../../creator/instagram/instagram.model.js";
import FacebookAccount from "../../creator/facebook/facebook.model.js";
import YouTubeAccount from "../../creator/youtube/youtube.model.js";
import createApiError from "../../../utils/ApiError.js";
import {
    getPagination,
    getPaginationData
} from "../../../utils/pagination.js";

// Helper to escape regex special characters for literal text searches
const escapeRegex = (str) => {
    if (typeof str !== "string") return "";
    return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

// Platforms defined in CreatorProfile.socialLinks schema
const profileSocialPlatforms = new Set([
    "instagram",
    "facebook",
    "youtube",
    "tiktok",
    "website"
]);

const toNonNegativeMetric = (value) =>
    typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : null;

const sanitizeInstagramSocialPresence = (igAccount) => {
    if (!igAccount || typeof igAccount !== "object" || igAccount.status === "DISCONNECTED") {
        return null;
    }

    const cleanUsername = typeof igAccount.username === "string" ? igAccount.username.trim() : "";
    const hasSyncedMetrics = Boolean(igAccount.lastSyncedAt);
    const rawFollowers = toNonNegativeMetric(igAccount.followersCount);
    const rawMedia = toNonNegativeMetric(igAccount.mediaCount);

    return {
        username: cleanUsername,
        profilePictureUrl: typeof igAccount.profilePictureUrl === "string" ? igAccount.profilePictureUrl.trim() : "",
        profileUrl: cleanUsername ? `https://instagram.com/${cleanUsername}` : "",
        followersCount: rawFollowers !== null && (hasSyncedMetrics || rawFollowers > 0) ? rawFollowers : null,
        mediaCount: rawMedia !== null && (hasSyncedMetrics || rawMedia > 0) ? rawMedia : null,
        averageLikes: toNonNegativeMetric(igAccount.averageLikes),
        averageComments: toNonNegativeMetric(igAccount.averageComments),
        engagementRate: toNonNegativeMetric(igAccount.engagementRate),
        engagementPostCount: toNonNegativeMetric(igAccount.engagementPostCount),
        status: igAccount.status === "EXPIRED" ? "EXPIRED" : "CONNECTED",
        lastSyncedAt: igAccount.lastSyncedAt || null
    };
};

const sanitizeFacebookSocialPresence = (fbAccount) => {
    if (!fbAccount || typeof fbAccount !== "object" || fbAccount.status === "DISCONNECTED") {
        return null;
    }

    const hasSyncedMetrics = Boolean(fbAccount.lastSyncedAt);
    const rawFollowers = toNonNegativeMetric(fbAccount.followersCount);
    const rawFanCount = toNonNegativeMetric(fbAccount.fanCount);

    return {
        pageId: typeof fbAccount.pageId === "string" ? fbAccount.pageId.trim() : "",
        pageName: typeof fbAccount.pageName === "string" ? fbAccount.pageName.trim() : "",
        username: typeof fbAccount.username === "string" ? fbAccount.username.trim() : "",
        profilePictureUrl: typeof fbAccount.profilePictureUrl === "string" ? fbAccount.profilePictureUrl.trim() : "",
        pageUrl: typeof fbAccount.pageUrl === "string" ? fbAccount.pageUrl.trim() : "",
        followersCount: rawFollowers !== null && (hasSyncedMetrics || rawFollowers > 0) ? rawFollowers : null,
        fanCount: rawFanCount !== null && (hasSyncedMetrics || rawFanCount > 0) ? rawFanCount : null,
        category: typeof fbAccount.category === "string" ? fbAccount.category.trim() : "",
        status: fbAccount.status === "EXPIRED" ? "EXPIRED" : "CONNECTED",
        lastSyncedAt: fbAccount.lastSyncedAt || null
    };
};

const sanitizeYouTubeRecentVideo = (vid) => {
    if (!vid || typeof vid !== "object" || !vid.videoId) return null;
    return {
        videoId: vid.videoId,
        title: typeof vid.title === "string" ? vid.title : "",
        thumbnailUrl: typeof vid.thumbnailUrl === "string" ? vid.thumbnailUrl : "",
        publishedAt: vid.publishedAt || null,
        viewCount: toNonNegativeMetric(vid.viewCount),
        likeCount: toNonNegativeMetric(vid.likeCount),
        commentCount: toNonNegativeMetric(vid.commentCount)
    };
};

const sanitizeYouTubeSocialPresence = (yt) => {
    if (!yt || typeof yt !== "object" || yt.status !== "CONNECTED" || !yt.channelId) {
        return null;
    }

    const recentVideos = Array.isArray(yt.recentVideos)
        ? yt.recentVideos.slice(0, 10).map(sanitizeYouTubeRecentVideo).filter(Boolean)
        : [];

    return {
        channelId: yt.channelId,
        channelTitle: typeof yt.channelTitle === "string" ? yt.channelTitle : "",
        customUrl: typeof yt.customUrl === "string" ? yt.customUrl : "",
        profilePictureUrl: typeof yt.profilePictureUrl === "string" ? yt.profilePictureUrl : "",
        subscriberCount: toNonNegativeMetric(yt.subscriberCount),
        videoCount: toNonNegativeMetric(yt.videoCount),
        viewCount: toNonNegativeMetric(yt.viewCount),
        recentVideos,
        status: yt.status,
        lastSyncedAt: yt.lastSyncedAt || null,
        updatedAt: yt.updatedAt || null
    };
};

const formatBrandCreatorRecord = (creator) => {
    if (!creator || typeof creator !== "object") {
        return creator;
    }

    const {
        activeInstagram,
        activeFacebook,
        facebookAccounts,
        youtubeAccounts,
        instagramSyncVersion,
        facebookSyncVersion: _fbSyncVer,
        ...publicFields
    } = creator;

    const instagram = sanitizeInstagramSocialPresence(activeInstagram);
    const rawFacebookPages = Array.isArray(facebookAccounts) && facebookAccounts.length > 0
        ? facebookAccounts
        : activeFacebook
        ? [activeFacebook]
        : [];
    const facebookPages = rawFacebookPages.map(sanitizeFacebookSocialPresence).filter(Boolean);
    const facebook = facebookPages[0] || sanitizeFacebookSocialPresence(activeFacebook);
    const youtubeChannels = (Array.isArray(youtubeAccounts) ? youtubeAccounts : [])
        .map(sanitizeYouTubeSocialPresence)
        .filter(Boolean);
    const youtube = youtubeChannels[0] || null;

    let resolvedFollowerCount = toNonNegativeMetric(publicFields.followerCount);
    let resolvedEngagementRate = toNonNegativeMetric(publicFields.engagementRate);

    if (instagram) {
        if (instagram.followersCount !== null) {
            resolvedFollowerCount = instagram.followersCount;
        }
        if (instagram.engagementRate !== null) {
            resolvedEngagementRate = instagram.engagementRate;
        }
    } else if (instagramSyncVersion) {
        // Guard against orphaned Instagram snapshot on CreatorProfile
        resolvedFollowerCount = null;
        resolvedEngagementRate = null;
    }

    return {
        ...publicFields,
        followerCount: resolvedFollowerCount,
        engagementRate: resolvedEngagementRate,
        socialPresence: {
            instagram,
            facebook,
            facebookPages,
            youtube,
            youtubeChannels
        }
    };
};

const buildCreatorEnrichmentStages = () => [
    {
        $lookup: {
            from: Auth.collection.name,
            localField: "user",
            foreignField: "_id",
            as: "user"
        }
    },
    {
        $unwind: "$user"
    },
    {
        $match: {
            "user.role": "creator"
        }
    },
    {
        $lookup: {
            from: CreatorService.collection.name,
            let: { creatorAuthId: "$user._id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$creator", "$$creatorAuthId"] },
                                { $eq: ["$isActive", true] }
                            ]
                        }
                    }
                },
                { $sort: { price: 1, createdAt: -1 } }
            ],
            as: "services"
        }
    },
    {
        $lookup: {
            from: Portfolio.collection.name,
            let: { creatorAuthId: "$user._id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$creator", "$$creatorAuthId"] },
                                { $eq: ["$isPublic", true] }
                            ]
                        }
                    }
                },
                { $sort: { createdAt: -1 } }
            ],
            as: "portfolio"
        }
    },
    {
        $lookup: {
            from: Review.collection.name,
            let: { creatorAuthId: "$user._id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $eq: ["$reviewee", "$$creatorAuthId"]
                        }
                    }
                },
                {
                    $group: {
                        _id: "$reviewee",
                        averageRating: { $avg: "$rating" },
                        reviewCount: { $sum: 1 }
                    }
                }
            ],
            as: "reviewStats"
        }
    },
    {
        $lookup: {
            from: InstagramAccount.collection.name,
            let: { creatorAuthId: "$user._id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$creator", "$$creatorAuthId"] },
                                { $ne: ["$status", "DISCONNECTED"] }
                            ]
                        }
                    }
                },
                { $sort: { updatedAt: -1 } },
                { $limit: 1 },
                {
                    $project: {
                        _id: 0,
                        username: 1,
                        profilePictureUrl: 1,
                        followersCount: 1,
                        mediaCount: 1,
                        engagementRate: 1,
                        averageLikes: 1,
                        averageComments: 1,
                        engagementPostCount: 1,
                        status: 1,
                        lastSyncedAt: 1
                    }
                }
            ],
            as: "instagramAccounts"
        }
    },
    {
        $lookup: {
            from: YouTubeAccount.collection.name,
            let: { creatorAuthId: "$user._id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$creator", "$$creatorAuthId"] },
                                { $eq: ["$status", "CONNECTED"] }
                            ]
                        }
                    }
                },
                { $sort: { createdAt: 1 } },
                {
                    $project: {
                        _id: 0,
                        channelId: 1,
                        channelTitle: 1,
                        customUrl: 1,
                        profilePictureUrl: 1,
                        subscriberCount: 1,
                        videoCount: 1,
                        viewCount: 1,
                        recentVideos: 1,
                        status: 1,
                        lastSyncedAt: 1,
                        updatedAt: 1
                    }
                }
            ],
            as: "youtubeAccounts"
        }
    },
    {
        $lookup: {
            from: FacebookAccount.collection.name,
            let: { creatorAuthId: "$user._id" },
            pipeline: [
                {
                    $match: {
                        $expr: {
                            $and: [
                                { $eq: ["$creator", "$$creatorAuthId"] },
                                { $ne: ["$status", "DISCONNECTED"] }
                            ]
                        }
                    }
                },
                { $sort: { status: 1, createdAt: 1 } },
                {
                    $project: {
                        _id: 0,
                        pageId: 1,
                        pageName: 1,
                        username: 1,
                        category: 1,
                        pageUrl: 1,
                        profilePictureUrl: 1,
                        followersCount: 1,
                        fanCount: 1,
                        status: 1,
                        lastSyncedAt: 1
                    }
                }
            ],
            as: "facebookAccounts"
        }
    },
    {
        $addFields: {
            reviewStats: { $arrayElemAt: ["$reviewStats", 0] },
            activeInstagram: { $arrayElemAt: ["$instagramAccounts", 0] },
            activeFacebook: { $arrayElemAt: ["$facebookAccounts", 0] },
            minPrice: {
                $cond: {
                    if: { $gt: [{ $size: "$services" }, 0] },
                    then: { $min: "$services.price" },
                    else: null
                }
            }
        }
    },
    {
        $addFields: {
            rating: {
                $cond: {
                    if: {
                        $and: [
                            { $ne: ["$reviewStats", null] },
                            { $gt: ["$reviewStats.reviewCount", 0] }
                        ]
                    },
                    then: { $round: ["$reviewStats.averageRating", 1] },
                    else: null
                }
            },
            reviewCount: {
                $ifNull: ["$reviewStats.reviewCount", 0]
            }
        }
    }
];

const PUBLIC_CREATOR_PROJECT_STAGE = {
    $project: {
        _id: 1,
        user: {
            _id: "$user._id",
            name: "$user.name",
            role: "$user.role",
            isVerified: "$user.isVerified"
        },
        bio: 1,
        title: 1,
        category: 1,
        keywords: 1,
        location: 1,
        profileImage: 1,
        socialLinks: 1,
        followerCount: 1,
        engagementRate: 1,
        instagramSyncVersion: 1,
        isPublic: 1,
        isVerifiedBadge: 1,
        createdAt: 1,
        updatedAt: 1,
        services: 1,
        portfolio: 1,
        rating: 1,
        reviewCount: 1,
        minPrice: 1,
        activeInstagram: 1,
        activeFacebook: 1,
        facebookAccounts: 1,
        youtubeAccounts: 1
    }
};

// Fetches discoverable creators for brands by combining CreatorProfile, Auth,
// active CreatorService offerings, public Portfolio items, and verified Review ratings.
const getDiscoverCreatorsService = async (query = {}) => {
    const {
        page = 1,
        limit = 10,
        search,
        category,
        platform,
        location,
        minFollowers,
        maxFollowers,
        minEngagement,
        maxPrice,
        sortBy = "followerCount",
        sortOrder = "desc"
    } = query;

    const {
        page: currentPage,
        limit: itemsPerPage,
        skip
    } = getPagination(page, limit);

    const pipeline = [];

    // Stage 1: Enforce public profile visibility and profile-level numeric/location filters
    const profileMatch = {
        isPublic: true
    };

    if (minFollowers !== undefined && minFollowers !== "") {
        const parsedMin = Number(minFollowers);
        if (!Number.isNaN(parsedMin)) {
            profileMatch.followerCount = profileMatch.followerCount || {};
            profileMatch.followerCount.$gte = parsedMin;
        }
    }

    if (maxFollowers !== undefined && maxFollowers !== "") {
        const parsedMax = Number(maxFollowers);
        if (!Number.isNaN(parsedMax)) {
            profileMatch.followerCount = profileMatch.followerCount || {};
            profileMatch.followerCount.$lte = parsedMax;
        }
    }

    if (minEngagement !== undefined && minEngagement !== "") {
        const parsedEngagement = Number(minEngagement);
        if (!Number.isNaN(parsedEngagement)) {
            profileMatch.engagementRate = { $gte: parsedEngagement };
        }
    }

    if (location && typeof location === "string" && location.trim()) {
        const safeLocation = escapeRegex(location.trim());
        profileMatch.location = { $regex: safeLocation, $options: "i" };
    }

    pipeline.push({ $match: profileMatch });

    // Stages 2-7: Auth, active services, public portfolio, review stats, Instagram & Facebook Social Presence
    pipeline.push(...buildCreatorEnrichmentStages());

    // Stage 8: Post-lookup filters (search, category, platform, maxPrice)
    if (search && typeof search === "string" && search.trim()) {
        const safeSearch = escapeRegex(search.trim());
        pipeline.push({
            $match: {
                $or: [
                    { "user.name": { $regex: safeSearch, $options: "i" } },
                    { bio: { $regex: safeSearch, $options: "i" } },
                    { category: { $regex: safeSearch, $options: "i" } },
                    { location: { $regex: safeSearch, $options: "i" } },
                    { "services.title": { $regex: safeSearch, $options: "i" } }
                ]
            }
        });
    }

    if (category && typeof category === "string" && category.trim()) {
        const safeCategory = escapeRegex(category.trim());
        pipeline.push({
            $match: {
                category: { $regex: `^${safeCategory}$`, $options: "i" }
            }
        });
    }

    if (platform && typeof platform === "string" && platform.trim()) {
        const plat = platform.trim().toLowerCase();
        const platformOrConditions = [
            { "services.platform": plat },
            { "portfolio.contents.platform": plat }
        ];

        // Include verified connected Social Presence accounts when filtering by Instagram or Facebook
        if (plat === "instagram") {
            platformOrConditions.push({ activeInstagram: { $ne: null } });
        } else if (plat === "facebook") {
            platformOrConditions.push({ activeFacebook: { $ne: null } });
        } else if (plat === "youtube") {
            platformOrConditions.push({ "youtubeAccounts.0": { $exists: true } });
        }

        // Only query socialLinks if the platform key exists in CreatorProfile schema
        if (profileSocialPlatforms.has(plat)) {
            platformOrConditions.push({ [`socialLinks.${plat}`]: { $exists: true, $ne: "" } });
        }

        pipeline.push({
            $match: {
                $or: platformOrConditions
            }
        });
    }

    if (maxPrice !== undefined && maxPrice !== "") {
        const parsedMaxPrice = Number(maxPrice);
        if (!Number.isNaN(parsedMaxPrice) && parsedMaxPrice >= 0) {
            pipeline.push({
                $match: {
                    minPrice: { $lte: parsedMaxPrice, $ne: null }
                }
            });
        }
    }

    // Stage 9: Sorting
    const normalizedSortBy = typeof sortBy === "string" && sortBy.trim()
        ? sortBy.trim()
        : "followerCount";
    const normalizedSortOrder = typeof sortOrder === "string" && sortOrder.trim().toLowerCase() === "asc"
        ? "asc"
        : "desc";

    const sortDirection = normalizedSortOrder === "asc" ? 1 : -1;
    const sortStages = {};

    if (normalizedSortBy === "rating") {
        sortStages.rating = sortDirection;
        sortStages.followerCount = -1;
    } else if (normalizedSortBy === "minPrice" || normalizedSortBy === "price") {
        if (sortDirection === 1) {
            // In ascending price sorting, creators with active prices come first
            pipeline.push({
                $addFields: {
                    sortPriceHelper: {
                        $cond: {
                            if: { $ne: ["$minPrice", null] },
                            then: "$minPrice",
                            else: Number.MAX_SAFE_INTEGER
                        }
                    }
                }
            });
            sortStages.sortPriceHelper = 1;
        } else {
            sortStages.minPrice = -1;
        }
        sortStages.followerCount = -1;
    } else if (normalizedSortBy === "name") {
        sortStages["user.name"] = sortDirection;
    } else if (normalizedSortBy === "engagementRate") {
        sortStages.engagementRate = sortDirection;
        sortStages.followerCount = -1;
    } else if (normalizedSortBy === "createdAt") {
        sortStages.createdAt = sortDirection;
    } else {
        // Default sort by followerCount
        sortStages.followerCount = sortDirection;
        sortStages.createdAt = -1;
    }

    pipeline.push({ $sort: sortStages });

    // Stage 10: Projection of safe public properties (private user.email and credentials omitted)
    pipeline.push(PUBLIC_CREATOR_PROJECT_STAGE);

    // Stage 11: Faceted pagination to prevent duplicate results and calculate totalItems
    pipeline.push({
        $facet: {
            data: [
                { $skip: skip },
                { $limit: itemsPerPage }
            ],
            totalCount: [
                { $count: "count" }
            ]
        }
    });

    const [aggregateResult] = await CreatorProfile.aggregate(pipeline);
    const creators = (aggregateResult?.data || []).map(formatBrandCreatorRecord);
    const totalItems = aggregateResult?.totalCount?.[0]?.count || 0;
    const pagination = getPaginationData(currentPage, itemsPerPage, totalItems);

    return {
        creators,
        pagination
    };
};

// Fetches public details for a single creator by Profile ID or Auth ID
const getDiscoverCreatorByIdService = async (creatorId) => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId)) {
        throw createApiError(400, "Invalid creator ID format");
    }

    const objId = new mongoose.Types.ObjectId(creatorId);

    const pipeline = [
        {
            $match: {
                $or: [
                    { _id: objId },
                    { user: objId }
                ],
                isPublic: true
            }
        },
        ...buildCreatorEnrichmentStages(),
        PUBLIC_CREATOR_PROJECT_STAGE
    ];

    const results = await CreatorProfile.aggregate(pipeline);

    if (!results || results.length === 0) {
        throw createApiError(
            404,
            "Creator profile not found or is private"
        );
    }

    return formatBrandCreatorRecord(results[0]);
};

// Saves a creator to the brand's shortlist
const saveCreatorService = async (brandId, creatorId) => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId)) {
        throw createApiError(400, "Invalid creator ID format");
    }

    const objId = new mongoose.Types.ObjectId(creatorId);

    // Verify creator exists and is discoverable (check either profile ID or user ID)
    const creatorProfile = await CreatorProfile.findOne({
        $or: [
            { _id: objId },
            { user: objId }
        ]
    });

    if (!creatorProfile) {
        throw createApiError(404, "Creator profile not found");
    }

    // Upsert to prevent duplicate records
    await SavedCreator.findOneAndUpdate(
        {
            brand: brandId,
            creator: creatorProfile._id
        },
        {
            $setOnInsert: {
                brand: brandId,
                creator: creatorProfile._id
            }
        },
        {
            upsert: true,
            new: true
        }
    );

    return {
        saved: true,
        creatorId: creatorProfile._id.toString(),
        userId: creatorProfile.user?.toString()
    };
};

// Removes a creator from the brand's shortlist
const unsaveCreatorService = async (brandId, creatorId) => {
    if (!creatorId || !mongoose.Types.ObjectId.isValid(creatorId)) {
        throw createApiError(400, "Invalid creator ID format");
    }

    const objId = new mongoose.Types.ObjectId(creatorId);

    // Resolve creator profile ID
    const creatorProfile = await CreatorProfile.findOne({
        $or: [
            { _id: objId },
            { user: objId }
        ]
    });

    const targetCreatorId = creatorProfile ? creatorProfile._id : objId;

    await SavedCreator.findOneAndDelete({
        brand: brandId,
        creator: targetCreatorId
    });

    return {
        saved: false,
        creatorId: targetCreatorId.toString()
    };
};

// Fetches array of saved creator IDs for quick lookup in discovery cards
const getSavedCreatorIdsService = async (brandId) => {
    const savedRecords = await SavedCreator.find({ brand: brandId })
        .select("creator")
        .lean();

    const ids = savedRecords.map((r) => r.creator.toString());

    return {
        ids,
        total: ids.length
    };
};

// Fetches full rich creator details for all saved creators belonging to the brand
const getSavedCreatorsService = async (brandId) => {
    const savedRecords = await SavedCreator.find({ brand: brandId })
        .sort({ createdAt: -1 })
        .lean();

    if (!savedRecords || savedRecords.length === 0) {
        return {
            creators: [],
            total: 0
        };
    }

    const creatorIds = savedRecords.map((r) => r.creator);

    const pipeline = [
        {
            $match: {
                _id: { $in: creatorIds },
                isPublic: true
            }
        },
        ...buildCreatorEnrichmentStages(),
        PUBLIC_CREATOR_PROJECT_STAGE
    ];

    const results = await CreatorProfile.aggregate(pipeline);

    // Re-order results to match the order savedRecords was sorted (most recently saved first)
    const map = new Map();
    results.forEach((c) => {
        map.set(c._id.toString(), formatBrandCreatorRecord(c));
    });

    const sortedCreators = [];
    creatorIds.forEach((id) => {
        const item = map.get(id.toString());
        if (item) {
            sortedCreators.push(item);
        }
    });

    return {
        creators: sortedCreators,
        total: sortedCreators.length
    };
};

export {
    getDiscoverCreatorsService,
    getDiscoverCreatorByIdService,
    saveCreatorService,
    unsaveCreatorService,
    getSavedCreatorsService,
    getSavedCreatorIdsService,
    buildCreatorEnrichmentStages,
    formatBrandCreatorRecord,
    sanitizeInstagramSocialPresence,
    sanitizeFacebookSocialPresence
};
