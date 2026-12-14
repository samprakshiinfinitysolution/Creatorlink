import asyncHandler from "../../utils/asyncHandler.js";
import sendResponse from "../../utils/response.js";
import {
    getAdminSubscriptionAnalyticsService,
    createSubscriptionPlanAdminService,
    updateSubscriptionPlanAdminService,
    togglePlanStatusAdminService,
    getAllPlansAdminService,
    getAllSubscribersAdminService,
    getSubscriberDetailAdminService,
    grantComplimentarySubscriptionService,
    extendTrialAdminService,
    suspendSubscriptionAdminService,
    reinstateSubscriptionAdminService,
    cancelSubscriptionAdminService,
    adjustCreatorCreditsAdminService,
    adjustBrandCreditsAdminWrapperService,
    getCreatorTrialConfigAdminService,
    updateCreatorTrialConfigAdminService,
    getBrandTrialConfigAdminService,
    updateBrandTrialConfigAdminService
} from "./adminSubscription.service.js";
import {
    listSubscriptionPaymentReconciliationCasesService,
    recordSubscriptionPaymentAdminReviewService,
    getSubscriptionPaymentReviewHistoryService
} from "./subscriptionPaymentReconciliation.service.js";

export const getAdminSubscriptionAnalytics = asyncHandler(async (req, res) => {
    const data = await getAdminSubscriptionAnalyticsService(req.query.subscriberRole || "brand");
    return sendResponse(res, 200, "Subscription analytics fetched successfully", data);
});

export const createSubscriptionPlanAdmin = asyncHandler(async (req, res) => {
    const adminId = req.user.userId || req.user._id;
    const plan = await createSubscriptionPlanAdminService(adminId, req.body);
    return sendResponse(res, 201, "Subscription plan created successfully", plan);
});

export const updateSubscriptionPlanAdmin = asyncHandler(async (req, res) => {
    const adminId = req.user.userId || req.user._id;
    const { planId } = req.params;
    const { reason, ...updateData } = req.body;
    const plan = await updateSubscriptionPlanAdminService(adminId, planId, updateData, reason);
    return sendResponse(res, 200, "Subscription plan updated successfully", plan);
});

export const togglePlanStatusAdmin = asyncHandler(async (req, res) => {
    const adminId = req.user.userId || req.user._id;
    const { planId } = req.params;
    const { isActive, reason } = req.body;
    const plan = await togglePlanStatusAdminService(adminId, planId, isActive, reason);
    return sendResponse(res, 200, "Subscription plan status toggled successfully", plan);
});

export const getAllPlansAdmin = asyncHandler(async (req, res) => {
    const plans = await getAllPlansAdminService(req.query.targetRole || null);
    return sendResponse(res, 200, "All subscription plans fetched successfully", plans);
});

export const getAllSubscribersAdmin = asyncHandler(async (req, res) => {
    const result = await getAllSubscribersAdminService(req.query);
    return sendResponse(res, 200, "Subscribers list fetched successfully", result);
});

export const getSubscriberDetailAdmin = asyncHandler(async (req, res) => {
    const { subscriptionId } = req.params;
    const detail = await getSubscriberDetailAdminService(subscriptionId);
    return sendResponse(res, 200, "Subscriber detail fetched successfully", detail);
});

export const grantComplimentarySubscription = asyncHandler(async (req, res) => {
    const adminId = req.user.userId || req.user._id;
    const sub = await grantComplimentarySubscriptionService(adminId, req.body);
    return sendResponse(res, 200, "Complimentary subscription granted successfully", sub);
});

export const extendTrialAdmin = asyncHandler(async (req, res) => {
    const adminId = req.user.userId || req.user._id;
    const sub = await extendTrialAdminService(adminId, req.body);
    return sendResponse(res, 200, "Trial extended successfully", sub);
});

export const suspendSubscriptionAdmin = asyncHandler(async (req, res) => {
    const adminId = req.user.userId || req.user._id;
    const sub = await suspendSubscriptionAdminService(adminId, req.body);
    return sendResponse(res, 200, "Subscription suspended successfully", sub);
});

export const reinstateSubscriptionAdmin = asyncHandler(async (req, res) => {
    const adminId = req.user.userId || req.user._id;
    const sub = await reinstateSubscriptionAdminService(adminId, req.body);
    return sendResponse(res, 200, "Subscription reinstated successfully", sub);
});

export const cancelSubscriptionAdmin = asyncHandler(async (req, res) => {
    const adminId = req.user.userId || req.user._id;
    const sub = await cancelSubscriptionAdminService(adminId, req.body);
    return sendResponse(res, 200, "Subscription canceled successfully", sub);
});

export const adjustCreatorCreditsAdmin = asyncHandler(async (req, res) => {
    const result = await adjustCreatorCreditsAdminService(req.user.userId || req.user._id, req.body);
    return sendResponse(res, 200, "Creator credits adjusted successfully", result);
});

export const adjustBrandCreditsAdmin = asyncHandler(async (req, res) => {
    const result = await adjustBrandCreditsAdminWrapperService(req.user.userId || req.user._id, req.body);
    return sendResponse(res, 200, "Brand credits adjusted successfully", result);
});

export const getCreatorTrialConfigAdmin = asyncHandler(async (req, res) => {
    const config = await getCreatorTrialConfigAdminService();
    return sendResponse(res, 200, "Creator trial configuration retrieved successfully", config);
});

export const updateCreatorTrialConfigAdmin = asyncHandler(async (req, res) => {
    const config = await updateCreatorTrialConfigAdminService(req.user.userId || req.user._id, req.body);
    return sendResponse(res, 200, "Creator trial configuration updated successfully", config);
});

export const getBrandTrialConfigAdmin = asyncHandler(async (_req, res) => {
    const config = await getBrandTrialConfigAdminService();
    return sendResponse(res, 200, "Brand trial configuration retrieved successfully", config);
});

export const updateBrandTrialConfigAdmin = asyncHandler(async (req, res) => {
    const config = await updateBrandTrialConfigAdminService(req.user.userId || req.user._id, req.body);
    return sendResponse(res, 200, "Brand trial configuration updated successfully", config);
});

export const listSubscriptionPaymentReconciliationCases = asyncHandler(async (req, res) => {
    const result = await listSubscriptionPaymentReconciliationCasesService(req.query);
    return sendResponse(res, 200, "Subscription payment reconciliation cases fetched", result);
});

export const recordSubscriptionPaymentAdminReview = asyncHandler(async (req, res) => {
    const result = await recordSubscriptionPaymentAdminReviewService(
        req.user.userId || req.user._id,
        req.params.paymentId,
        req.body
    );
    return sendResponse(res, 201, "Payment review decision recorded; no financial action was performed", result);
});

export const getSubscriptionPaymentReviewHistory = asyncHandler(async (req, res) => {
    const result = await getSubscriptionPaymentReviewHistoryService(req.params.paymentId);
    return sendResponse(res, 200, "Subscription payment review history fetched", result);
});

export default {
    getAdminSubscriptionAnalytics,
    createSubscriptionPlanAdmin,
    updateSubscriptionPlanAdmin,
    togglePlanStatusAdmin,
    getAllPlansAdmin,
    getAllSubscribersAdmin,
    getSubscriberDetailAdmin,
    grantComplimentarySubscription,
    extendTrialAdmin,
    suspendSubscriptionAdmin,
    reinstateSubscriptionAdmin,
    cancelSubscriptionAdmin,
    adjustCreatorCreditsAdmin,
    listSubscriptionPaymentReconciliationCases,
    recordSubscriptionPaymentAdminReview,
    getSubscriptionPaymentReviewHistory
};

