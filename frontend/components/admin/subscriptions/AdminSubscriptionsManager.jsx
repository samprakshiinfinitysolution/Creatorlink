"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import axiosInstance from "@/lib/axios";
import AdminAvatar from "@/components/admin/AdminAvatar";
import { getSubscriberActionPayload } from "./subscriberActionPayload.mjs";

const formatDossierDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString();
};

const createPaymentReviewIdempotencyKey = (paymentId) =>
  globalThis.crypto?.randomUUID?.() || `${paymentId}-${Date.now()}-${Math.random().toString(16).slice(2)}`;

export default function AdminSubscriptionsManager() {
  const [roleScope, setRoleScope] = useState("brand"); // "brand" | "creator"
  const [activeTab, setActiveTab] = useState("dashboard"); // dashboard, plans, subscribers, payments
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);

  // Tab 1 Data
  const [analytics, setAnalytics] = useState(null);
  const [paymentCases, setPaymentCases] = useState([]);
  const [paymentReviewForms, setPaymentReviewForms] = useState({});

  // Tab 2 Data
  const [plans, setPlans] = useState([]);
  const [trialConfig, setTrialConfig] = useState(null);
  const [brandTrialConfig, setBrandTrialConfig] = useState(null);
  const [brandTrialForm, setBrandTrialForm] = useState({ title: "Free Trial", description: "Try CreatorLink with Brand credits and campaign tools. Available once per lifetime.", durationDays: 5, credits: 5, feature1: "Brand credit allocation", feature2: "Campaign creation and publishing", feature3: "One-time lifetime eligibility" });
  const [trialConfigLoading, setTrialConfigLoading] = useState(false);
  const [trialConfigError, setTrialConfigError] = useState(null);
  const [trialConfigSaving, setTrialConfigSaving] = useState(false);
  const [isEditBrandTrialOpen, setIsEditBrandTrialOpen] = useState(false);
  const [isEditTrialOpen, setIsEditTrialOpen] = useState(false);
  const [trialForm, setTrialForm] = useState({
    isEnabled: true,
    durationDays: 5,
    credits: 5,
    title: "Free Trial",
    description: "Try CreatorLink risk-free. Available once per lifetime.",
    feature1: "Campaign Application Credits",
    feature2: "Full access to apply",
    feature3: "One-time lifetime eligibility (non-renewable)",
  });
  const [isCreatePlanOpen, setIsCreatePlanOpen] = useState(false);
  const [isEditPlanOpen, setIsEditPlanOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    slug: "",
    description: "",
    priceMonthly: "",
    priceYearly: "",
    currency: "INR",
    monthlyCredits: "",
    monthlyApplicationCredits: "",
    features: "",
    trialAllowed: true,
  });

  // Tab 3 Data
  const [subscribers, setSubscribers] = useState([]);
  const [subscriberPagination, setSubscriberPagination] = useState({ page: 1, limit: 10, totalPages: 1 });
  const [subFilter, setSubFilter] = useState({ status: "all", billingCycle: "all", search: "" });
  const [subscriberSortBy, setSubscriberSortBy] = useState("newest");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedSubDetail, setSelectedSubDetail] = useState(null);
  const [detailModalOpen, setDetailModalOpen] = useState(false);

  // 400ms debounced search for subscribers
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(subFilter.search.trim());
      setSubscriberPagination((prev) => ({ ...prev, page: 1 }));
    }, 400);

    return () => clearTimeout(timer);
  }, [subFilter.search]);

  // Action Modals State
  const [actionType, setActionType] = useState(null); // "extend_trial" | "complimentary" | "suspend" | "reinstate" | "cancel"
  const [actionSub, setActionSub] = useState(null);
  const [actionReason, setActionReason] = useState("");
  const [actionExtraDays, setActionExtraDays] = useState(7);
  const [actionPlanId, setActionPlanId] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const actionIdempotencyRef = useRef({ signature: null, key: null });

  const showSuccess = (msg) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 4000);
  };

  // Fetch data on tab, filter, pagination, or debounced search change
  const fetchTabData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      if (activeTab === "dashboard") {
        const res = await axiosInstance.get(`/admin/subscriptions/analytics?subscriberRole=${roleScope}`);
        if (res.data?.success) setAnalytics(res.data.data);
      } else if (activeTab === "plans") {
        const res = await axiosInstance.get(`/admin/subscriptions/plans?targetRole=${roleScope}`);
        if (res.data?.success) setPlans(res.data.data || []);
        if (roleScope === "creator") {
          setTrialConfigLoading(true);
          setTrialConfigError(null);
          try {
            const tcRes = await axiosInstance.get("/admin/subscriptions/creator-trial-config");
            if (tcRes.data?.success === true && tcRes.data?.data) {
              setTrialConfig(tcRes.data.data);
            } else {
              setTrialConfigError(tcRes.data?.message || "Failed to load Creator Free Trial configuration.");
            }
          } catch (tcErr) {
            setTrialConfigError(tcErr.response?.data?.message || "Failed to load Creator Free Trial configuration.");
          } finally {
            setTrialConfigLoading(false);
          }
        } else {
          setTrialConfigLoading(true);
          setTrialConfigError(null);
          try {
            const tcRes = await axiosInstance.get("/admin/subscriptions/brand-trial-config");
            if (tcRes.data?.success === true && tcRes.data?.data) {
              setBrandTrialConfig(tcRes.data.data);
              setBrandTrialForm({ ...tcRes.data.data });
            } else {
              setTrialConfigError(tcRes.data?.message || "Failed to load Brand Free Trial configuration.");
            }
          } catch (tcErr) {
            setTrialConfigError(tcErr.response?.data?.message || "Failed to load Brand Free Trial configuration.");
          } finally {
            setTrialConfigLoading(false);
          }
        }
      } else if (activeTab === "subscribers") {
        const params = new URLSearchParams({
          page: subscriberPagination.page,
          limit: subscriberPagination.limit,
          subscriberRole: roleScope,
          status: subFilter.status,
          billingCycle: subFilter.billingCycle,
          search: debouncedSearch,
          sortBy: subscriberSortBy,
        });
        const res = await axiosInstance.get(`/admin/subscriptions/subscribers?${params.toString()}`);
        if (res.data?.success) {
          setSubscribers(res.data.data?.subscribers || []);
          setSubscriberPagination(res.data.data?.pagination || { page: 1, limit: 10, totalPages: 1 });
        }
      } else if (activeTab === "payments") {
        const res = await axiosInstance.get(`/admin/subscriptions/payments/reconciliation?subscriberRole=${roleScope}`);
        if (res.data?.success) setPaymentCases(res.data.data?.cases || []);
      }
    } catch (err) {
      console.error("Admin subscriptions fetch error:", err);
      setError(err.response?.data?.message || "Failed to load subscription data");
    } finally {
      setLoading(false);
    }
  }, [roleScope, activeTab, subscriberPagination.page, subscriberPagination.limit, subFilter.status, subFilter.billingCycle, debouncedSearch, subscriberSortBy]);

  useEffect(() => {
    fetchTabData();
  }, [fetchTabData]);

  // Handle Creator Free Trial settings save
  const handleSaveTrialConfig = async (e) => {
    e.preventDefault();
    const days = Number(trialForm.durationDays);
    const creds = Number(trialForm.credits);
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      setError("Duration must be an integer between 1 and 90 days.");
      return;
    }
    if (!Number.isInteger(creds) || creds < 1 || creds > 100) {
      setError("Trial credits must be an integer between 1 and 100.");
      return;
    }
    if (!String(trialForm.title || "").trim() || !String(trialForm.description || "").trim() || !String(trialForm.feature1 || "").trim() || !String(trialForm.feature2 || "").trim() || !String(trialForm.feature3 || "").trim()) {
      setError("Title, description, and all three feature descriptions are required.");
      return;
    }

    setTrialConfigSaving(true);
    setError(null);
    try {
      const res = await axiosInstance.patch("/admin/subscriptions/creator-trial-config", {
        isEnabled: Boolean(trialForm.isEnabled),
        durationDays: days,
        credits: creds,
        title: String(trialForm.title).trim(),
        description: String(trialForm.description).trim(),
        feature1: String(trialForm.feature1).trim(),
        feature2: String(trialForm.feature2).trim(),
        feature3: String(trialForm.feature3).trim(),
        reason: "Updated Creator Free Trial settings via Admin UI",
      });
      if (res.data?.success !== true) {
        setError(res.data?.message || "Failed to save trial settings");
        return;
      }
      if (res.data?.data) setTrialConfig(res.data.data);
      setIsEditTrialOpen(false);
      showSuccess("Creator Free Trial settings saved!");
      try {
        const refreshed = await axiosInstance.get("/admin/subscriptions/creator-trial-config");
        if (refreshed.data?.success === true && refreshed.data?.data) {
          setTrialConfig(refreshed.data.data);
        }
      } catch {
        // PATCH succeeded; keep confirmed PATCH response data
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to save trial settings");
    } finally {
      setTrialConfigSaving(false);
    }
  };

  const handleToggleTrialStatus = async () => {
    const nextEnabled = !trialConfig.isEnabled;
    const confirmed = window.confirm(
      nextEnabled
        ? "Activate Creator Free Trial? Eligible creators who have never used a trial will be able to activate it."
        : "Deactivate Creator Free Trial? New trial activations will be blocked, while existing active trials continue until expiry."
    );
    if (!confirmed) return;

    setTrialConfigSaving(true);
    setError(null);
    try {
      const res = await axiosInstance.patch("/admin/subscriptions/creator-trial-config", {
        isEnabled: nextEnabled,
        reason: nextEnabled ? "Activated Creator Free Trial via Admin UI" : "Deactivated Creator Free Trial via Admin UI",
      });
      if (res.data?.success !== true) {
        setError(res.data?.message || "Failed to update trial status");
        return;
      }
      if (res.data?.data) setTrialConfig(res.data.data);
      showSuccess(`Creator Free Trial ${nextEnabled ? "activated" : "deactivated"}!`);
      try {
        const refreshed = await axiosInstance.get("/admin/subscriptions/creator-trial-config");
        if (refreshed.data?.success === true && refreshed.data?.data) {
          setTrialConfig(refreshed.data.data);
        }
      } catch {
        // PATCH succeeded; keep confirmed PATCH response data
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update trial status");
    } finally {
      setTrialConfigSaving(false);
    }
  };

  const saveBrandTrialConfig = async (changes) => {
    setTrialConfigSaving(true);
    setError(null);
    try {
      const response = await axiosInstance.patch("/admin/subscriptions/brand-trial-config", {
        ...changes,
        reason: "Updated Brand Free Trial settings via Admin UI",
      });
      if (response.data?.success !== true) throw new Error(response.data?.message || "Failed to update Brand trial settings");
      setBrandTrialConfig(response.data.data);
      setBrandTrialForm({ ...response.data.data });
      setIsEditBrandTrialOpen(false);
      showSuccess("Brand Free Trial settings saved!");
    } catch (saveError) {
      setError(saveError.response?.data?.message || saveError.message || "Failed to update Brand trial settings");
    } finally {
      setTrialConfigSaving(false);
    }
  };

  // Handle plan create submit
  const handleCreatePlanSubmit = async (e) => {
    e.preventDefault();
    const creatorCredits = Number(planForm.monthlyApplicationCredits);
    if (roleScope === "creator" && (!Number.isSafeInteger(creatorCredits) || creatorCredits <= 0)) {
      setError("Creator application credits must be a positive whole number.");
      return;
    }
    try {
      const payload = {
        ...planForm,
        priceMonthly: Number(planForm.priceMonthly),
        priceYearly: Number(planForm.priceYearly),
        targetRole: roleScope,
        monthlyCredits: roleScope === "brand" ? Number(planForm.monthlyCredits) : 0,
        monthlyApplicationCredits: roleScope === "creator" ? creatorCredits : 0,
        features: (planForm.features || "").split("\n").map((f) => f.trim()).filter(Boolean),
      };
      const res = await axiosInstance.post("/admin/subscriptions/plans", payload);
      if (res.data?.success) {
        showSuccess("Plan created successfully!");
        setIsCreatePlanOpen(false);
        setPlanForm({
          name: "",
          slug: "",
          description: "",
          priceMonthly: "",
          priceYearly: "",
          currency: "INR",
          monthlyCredits: "",
          monthlyApplicationCredits: "",
          features: "",
          trialAllowed: true,
        });
        const refetched = await axiosInstance.get(`/admin/subscriptions/plans?targetRole=${roleScope}`);
        setPlans(refetched.data?.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to create plan");
    }
  };

  // Handle plan update submit
  const handleUpdatePlanSubmit = async (e) => {
    e.preventDefault();
    if (!editingPlan) return;
    const creatorCredits = Number(planForm.monthlyApplicationCredits);
    if (roleScope === "creator" && (!Number.isSafeInteger(creatorCredits) || creatorCredits <= 0)) {
      setError("Creator application credits must be a positive whole number.");
      return;
    }
    try {
      const payload = {
        ...planForm,
        priceMonthly: Number(planForm.priceMonthly),
        priceYearly: Number(planForm.priceYearly),
        targetRole: roleScope,
        monthlyCredits: roleScope === "brand" ? Number(planForm.monthlyCredits) : 0,
        monthlyApplicationCredits: roleScope === "creator" ? creatorCredits : 0,
        features: (planForm.features || "").split("\n").map((f) => f.trim()).filter(Boolean),
        reason: "Admin updated plan parameters",
      };
      const res = await axiosInstance.patch(`/admin/subscriptions/plans/${editingPlan._id}`, payload);
      if (res.data?.success) {
        showSuccess("Plan updated and version bumped successfully!");
        setIsEditPlanOpen(false);
        setEditingPlan(null);
        const refetched = await axiosInstance.get(`/admin/subscriptions/plans?targetRole=${roleScope}`);
        setPlans(refetched.data?.data || []);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Failed to update plan");
    }
  };

  // Toggle Plan Status
  const handleTogglePlan = async (plan) => {
    try {
      const nextActive = !plan.isActive;
      await axiosInstance.patch(`/admin/subscriptions/plans/${plan._id}/status`, {
        isActive: nextActive,
        reason: nextActive ? "Plan reactivated" : "Plan deactivated by admin",
      });
      showSuccess(`Plan ${nextActive ? "activated" : "deactivated"} successfully!`);
      const refetched = await axiosInstance.get(`/admin/subscriptions/plans?targetRole=${roleScope}`);
      setPlans(refetched.data?.data || []);
    } catch (err) {
      setError(err.response?.data?.message || "Failed to toggle plan status");
    }
  };

  // Open Subscriber Detail
  const handleOpenSubscriberDetail = async (subId) => {
    try {
      setLoading(true);
      const res = await axiosInstance.get(`/admin/subscriptions/subscribers/${subId}`);
      if (res.data?.success) {
        setSelectedSubDetail(res.data.data);
        setDetailModalOpen(true);
      }
    } catch (err) {
      setError("Failed to load subscriber details");
    } finally {
      setLoading(false);
    }
  };

  // Execute Privileged Action
  const handleExecuteAction = async () => {
    if (!actionReason.trim()) {
      setError("A detailed reason is required for administrative actions");
      return;
    }
    setActionLoading(true);
    setError(null);

    try {
      const { targetId, rolePayload } = getSubscriberActionPayload(actionSub, roleScope);
      let idempotencyKey;
      if (actionType === "complimentary" || actionType === "adjust_credits") {
        const requestSignature = JSON.stringify({ actionType, targetId, actionPlanId, actionExtraDays, reason: actionReason.trim() });
        if (actionIdempotencyRef.current.signature !== requestSignature) {
          actionIdempotencyRef.current = {
            signature: requestSignature,
            key: window.crypto?.randomUUID?.() || `admin-${Date.now()}-${Math.random().toString(36).slice(2)}`,
          };
        }
        idempotencyKey = actionIdempotencyRef.current.key;
      }
      if (actionType === "extend_trial") {
        await axiosInstance.post("/admin/subscriptions/actions/extend-trial", {
          ...rolePayload,
          extraDays: Number(actionExtraDays),
          reason: actionReason.trim(),
        });
        showSuccess(`Trial extended by ${actionExtraDays} days!`);
      } else if (actionType === "complimentary") {
        const resolvedPlanId = actionPlanId || plans[0]?._id || "";
        if (!resolvedPlanId) {
          setError("Please select a membership plan first.");
          setActionLoading(false);
          return;
        }
        await axiosInstance.post("/admin/subscriptions/actions/complimentary", {
          ...rolePayload,
          planId: resolvedPlanId,
          durationDays: Number(actionExtraDays) || 30,
          reason: actionReason.trim(),
          idempotencyKey,
        });
        showSuccess("Complimentary subscription granted!");
      } else if (actionType === "suspend") {
        await axiosInstance.post("/admin/subscriptions/actions/suspend", {
          ...rolePayload,
          reason: actionReason.trim(),
        });
        showSuccess("Subscription suspended and campaigns paused!");
      } else if (actionType === "reinstate") {
        await axiosInstance.post("/admin/subscriptions/actions/reinstate", {
          ...rolePayload,
          reason: actionReason.trim(),
        });
        showSuccess("Subscription reinstated!");
      } else if (actionType === "cancel") {
        await axiosInstance.post("/admin/subscriptions/actions/cancel", {
          ...rolePayload,
          immediately: true,
          reason: actionReason.trim(),
        });
        showSuccess("Subscription canceled!");
      } else if (actionType === "adjust_credits") {
        if (roleScope === "brand") {
          await axiosInstance.post("/admin/subscriptions/actions/adjust-brand-credits", {
            brandId: targetId,
            amount: Number(actionCreditAmount),
            reason: actionReason.trim(),
            idempotencyKey,
          });
          showSuccess("Brand credits adjusted!");
        } else {
          await axiosInstance.post("/admin/subscriptions/actions/adjust-credits", {
            creatorId: targetId,
            amount: Number(actionCreditAmount),
            reason: actionReason.trim(),
            idempotencyKey,
          });
          showSuccess("Creator credits adjusted!");
        }
      }

      setActionType(null);
      setActionReason("");
      actionIdempotencyRef.current = { signature: null, key: null };

      if (detailModalOpen && selectedSubDetail?.subscription?._id) {
        try {
          const detailRes = await axiosInstance.get(
            `/admin/subscriptions/subscribers/${selectedSubDetail.subscription._id}`
          );
          if (detailRes.data?.success) {
            setSelectedSubDetail(detailRes.data.data);
          }
        } catch (refreshErr) {
          console.error("Failed to refresh subscriber detail:", refreshErr);
        }
      }

      // Refresh current tab
      if (activeTab === "subscribers") {
        const params = new URLSearchParams({
          page: subscriberPagination.page,
          limit: subscriberPagination.limit,
          status: subFilter.status,
          billingCycle: subFilter.billingCycle,
          search: debouncedSearch,
          subscriberRole: roleScope,
          sortBy: subscriberSortBy,
        });
        const res = await axiosInstance.get(`/admin/subscriptions/subscribers?${params.toString()}`);
        setSubscribers(res.data?.data?.subscribers || []);
      }
    } catch (err) {
      setError(err?.response?.data?.message || err?.message || "Failed to execute administrative action");
    } finally {
      setActionLoading(false);
    }
  };

  const handlePaymentReview = async (paymentCase) => {
    const form = paymentReviewForms[paymentCase.paymentId] || {};
    if (!form.decision || !form.reason?.trim() || form.confirmation !== "CONFIRM REVIEW ONLY") {
      setError("Choose a review decision, enter a reason, and type CONFIRM REVIEW ONLY.");
      return;
    }
    if (!window.confirm("Record this review decision? This action does not activate a subscription, grant credits, or issue a refund.")) return;
    try {
      setError(null);
      await axiosInstance.post(`/admin/subscriptions/payments/${paymentCase.paymentId}/reconciliation-review`, {
        decision: form.decision,
        reason: form.reason,
        evidenceReference: form.evidenceReference || "",
        confirmation: form.confirmation,
        idempotencyKey: createPaymentReviewIdempotencyKey(paymentCase.paymentId),
      });
      showSuccess("Payment review decision recorded. No financial action was performed.");
      await fetchTabData();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to record payment review decision");
    }
  };

  const isCreatorDossier = selectedSubDetail?.subscription?.subscriberRole === "creator";
  const creatorDossier = selectedSubDetail?.creator || {};
  const creatorDossierUser = creatorDossier.user || {};
  const creatorDossierProfile = creatorDossier.profile || {};
  const dossierSubscription = selectedSubDetail?.subscription || {};
  const dossierPlan = dossierSubscription.planSnapshot || dossierSubscription.plan || {};
  const dossierPrice = dossierPlan.price ?? (
    dossierSubscription.billingCycle === "yearly"
      ? dossierSubscription.plan?.priceYearly
      : dossierSubscription.plan?.priceMonthly
  );
  const dossierDisplayName = isCreatorDossier
    ? creatorDossierUser.name || "Creator Subscriber"
    : selectedSubDetail?.brand?.profile?.companyName || selectedSubDetail?.brand?.user?.name || "Brand Subscriber";
  const dossierAvatar = isCreatorDossier
    ? creatorDossierProfile.profileImage || creatorDossierUser.avatar
    : selectedSubDetail?.brand?.profile?.logo || selectedSubDetail?.brand?.user?.avatar;
  const dossierEmail = isCreatorDossier
    ? creatorDossierUser.email
    : selectedSubDetail?.brand?.user?.email;

  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary/15 text-secondary text-[11px] font-semibold uppercase tracking-wider mb-1.5">
            <span>Platform Administration</span>
          </div>
          <h1 className="font-serif font-bold text-2xl sm:text-3xl text-foreground tracking-tight">
            Subscription Management
          </h1>
          <p className="text-xs sm:text-sm text-text-secondary mt-1">
            Configure membership tiers, oversee subscriber lifecycles, and audit privileged subscription overrides.
          </p>
        </div>

        {activeTab === "plans" && (
          <button
            type="button"
            onClick={() => setIsCreatePlanOpen(true)}
            className="px-4 py-2.5 rounded-xl bg-foreground text-background font-semibold text-xs hover:opacity-90 transition-opacity cursor-pointer shadow-xs self-start sm:self-auto"
          >
            + Create Subscription Plan
          </button>
        )}
      </div>

      {/* Alert Messages */}
      {successMsg && (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs sm:text-sm text-emerald-600 dark:text-emerald-400 font-medium">
          {successMsg}
        </div>
      )}
      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-xs sm:text-sm text-rose-600 dark:text-rose-400 font-medium flex items-center justify-between gap-3">
          <span>{error}</span>
          <button
            type="button"
            onClick={fetchTabData}
            className="underline hover:no-underline font-semibold ml-4 cursor-pointer shrink-0"
          >
            Retry
          </button>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex rounded-xl bg-surface-muted p-1 border border-border-theme">
          {["brand", "creator"].map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                if (r === roleScope) return;
                setRoleScope(r);
                setPlans([]);
                setSubscribers([]);
                setSubscriberPagination((prev) => ({ ...prev, page: 1 }));
                setSubFilter({ status: "all", billingCycle: "all", search: "" });
                setSubscriberSortBy("newest");
                setSelectedSubDetail(null);
                setDetailModalOpen(false);
                setIsCreatePlanOpen(false);
                setIsEditPlanOpen(false);
                setActionType(null);
              }}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors cursor-pointer ${roleScope === r ? "bg-[#FF2D6C] text-white shadow-xs" : "text-text-secondary hover:text-foreground"}`}
            >
              {r} Memberships
            </button>
          ))}
        </div>
      </div>
      {/* Navigation Tabs */}
      <div className="flex items-center gap-1.5 border-b border-border-theme pb-2 overflow-x-auto custom-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab("dashboard")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "dashboard"
              ? "bg-foreground text-background shadow-xs"
              : "text-text-secondary hover:text-foreground hover:bg-surface-muted"
          }`}
        >
          Dashboard & Analytics
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("plans")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "plans"
              ? "bg-foreground text-background shadow-xs"
              : "text-text-secondary hover:text-foreground hover:bg-surface-muted"
          }`}
        >
          Plan Management
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("subscribers")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "subscribers"
              ? "bg-foreground text-background shadow-xs"
              : "text-text-secondary hover:text-foreground hover:bg-surface-muted"
          }`}
        >
          Subscribers Roster
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("payments")}
          className={`px-4 py-2 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
            activeTab === "payments" ? "bg-foreground text-background shadow-xs" : "text-text-secondary hover:text-foreground hover:bg-surface-muted"
          }`}
        >
          Payment Reconciliation
        </button>
      </div>

      {/* TAB 1: DASHBOARD TELEMETRY */}
      {activeTab === "dashboard" && (
        <div className="space-y-6">
          {analytics && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3.5">
                <div className="p-4 rounded-2xl bg-surface border border-border-theme text-center shadow-xs hover:border-secondary/30 transition-all">
                  <span className="text-[10px] uppercase font-bold text-text-secondary tracking-wider">Subscribers</span>
                  <span className="text-2xl sm:text-3xl font-bold font-serif text-foreground block mt-1.5">
                    {analytics.telemetry.totalSubscribers}
                  </span>
                  <span className="text-[10px] text-text-secondary mt-1 block">{roleScope === "creator" ? "Creator subscriptions" : "Brand subscriptions"}</span>
                </div>
                <div className="p-4 rounded-2xl bg-surface border border-border-theme text-center shadow-xs hover:border-purple-500/30 transition-all">
                  <span className="text-[10px] uppercase font-bold text-purple-600 dark:text-purple-400 tracking-wider">Active Trials</span>
                  <span className="text-2xl sm:text-3xl font-bold font-serif text-foreground block mt-1.5">
                    {analytics.telemetry.activeTrials}
                  </span>
                  <span className="text-[10px] text-purple-600 dark:text-purple-400 mt-1 block font-medium">Free evaluation</span>
                </div>
                <div className="p-4 rounded-2xl bg-surface border border-border-theme text-center shadow-xs hover:border-emerald-500/30 transition-all">
                  <span className="text-[10px] uppercase font-bold text-emerald-600 dark:text-emerald-400 tracking-wider">Active Paid</span>
                  <span className="text-2xl sm:text-3xl font-bold font-serif text-foreground block mt-1.5">
                    {analytics.telemetry.activePaid}
                  </span>
                  <span className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-1 block font-medium">Paid members</span>
                </div>
                <div className="p-4 rounded-2xl bg-surface border border-border-theme text-center shadow-xs hover:border-rose-500/30 transition-all">
                  <span className="text-[10px] uppercase font-bold text-rose-600 dark:text-rose-400 tracking-wider">Expired</span>
                  <span className="text-2xl sm:text-3xl font-bold font-serif text-foreground block mt-1.5">
                    {analytics.telemetry.expiredCount}
                  </span>
                  <span className="text-[10px] text-text-secondary mt-1 block">Locked out</span>
                </div>
                <div className="p-4 rounded-2xl bg-surface border border-border-theme text-center shadow-xs hover:border-amber-500/30 transition-all">
                  <span className="text-[10px] uppercase font-bold text-amber-600 dark:text-amber-400 tracking-wider">Past Due</span>
                  <span className="text-2xl sm:text-3xl font-bold font-serif text-foreground block mt-1.5">
                    {analytics.telemetry.pastDueCount}
                  </span>
                  <span className="text-[10px] text-amber-600 dark:text-amber-400 mt-1 block font-medium">Grace period</span>
                </div>
                <div className="p-4 rounded-2xl bg-surface border border-border-theme text-center shadow-xs hover:border-blue-500/30 transition-all">
                  <span className="text-[10px] uppercase font-bold text-blue-600 dark:text-blue-400 tracking-wider">Complimentary</span>
                  <span className="text-2xl sm:text-3xl font-bold font-serif text-foreground block mt-1.5">
                    {analytics.telemetry.complimentaryCount}
                  </span>
                  <span className="text-[10px] text-blue-600 dark:text-blue-400 mt-1 block font-medium">VIP / Admin grant</span>
                </div>
              </div>

              {/* Revenue Card (Grouped by Currency) */}
              <div className="p-6 rounded-2xl bg-surface border border-border-theme shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border-theme pb-3">
                  <div>
                    <h3 className="text-xs font-bold text-foreground uppercase tracking-wider">
                      Verified Subscription Revenue
                    </h3>
                    <p className="text-[11px] text-text-secondary mt-0.5">
                      Direct Razorpay captured membership transactions (excludes campaign escrow and free trials).
                    </p>
                  </div>
                  <span className="text-[10px] font-semibold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 self-start sm:self-auto">
                    Live Verified
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-1">
                  {analytics.revenue.map((rev) => (
                    <div key={rev.currency} className="p-4 rounded-xl bg-surface-muted/60 border border-border-theme">
                      <div className="flex items-center justify-between">
                        <span className="text-xs text-text-secondary font-medium">Currency: {rev.currency}</span>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-secondary">Captured</span>
                      </div>
                      <span className="text-2xl sm:text-3xl font-bold font-serif text-foreground mt-2 block">
                        ₹ {rev.totalRevenue.toLocaleString()}
                      </span>
                      <span className="text-[11px] text-text-secondary mt-1 block font-medium">
                        {rev.transactionCount} Successful Transaction{rev.transactionCount === 1 ? "" : "s"}
                      </span>
                    </div>
                  ))}
                  {analytics.revenue.length === 0 && (
                    <div className="text-xs text-text-secondary italic col-span-3 py-4">
                      No captured subscription payments yet.
                    </div>
                  )}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === "payments" && (
        <section className="space-y-4">
          <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
            Review decisions are audit records only. They never change payment status, activate subscriptions, grant credits, or issue refunds.
          </div>
          {paymentCases.length === 0 ? (
            <div className="rounded-2xl border border-border-theme bg-surface p-8 text-center text-sm text-text-secondary">No unresolved legacy or orphan payment cases for this role.</div>
          ) : paymentCases.map((item) => {
            const form = paymentReviewForms[item.paymentId] || {};
            const setForm = (key, value) => setPaymentReviewForms((previous) => ({
              ...previous,
              [item.paymentId]: { ...(previous[item.paymentId] || {}), [key]: value },
            }));
            return (
              <article key={item.paymentId} className="rounded-2xl border border-border-theme bg-surface p-5 space-y-4">
                <div className="flex flex-wrap justify-between gap-3">
                  <div>
                    <h3 className="font-semibold text-foreground">{item.subscriberRole === "creator" ? "Creator" : "Brand"}: {item.subscriber?.name || "Subscriber unavailable"}</h3>
                    <p className="text-xs text-text-secondary">{item.subscriber?.email || "No linked email"} · {item.plan?.name || "Plan unavailable"}</p>
                  </div>
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800">{item.reviewStatus}</span>
                </div>
                <div className="grid gap-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
                  <p>Razorpay order: <strong>{item.order.id || "not linked"}</strong></p>
                  <p>Internal reference: <strong>{item.order.intentReference || "legacy record"}</strong></p>
                  <p>Local record: <strong>{item.order.localStatus} / {item.order.checkoutResolution}</strong></p>
                  <p>Amount: <strong>{item.order.currency} {item.order.amount} ({item.order.billingCycle})</strong></p>
                  <p>Gateway: <strong>{item.gateway.available ? item.gateway.orderStatus : item.gateway.errorCategory || item.gateway.status}</strong></p>
                  <p>Purchase terms: <strong>{item.termsVerifiable ? "Verifiable" : "Not verifiable"}</strong></p>
                  <p>Payment attempts: <strong>{item.gateway.attemptCount ?? item.gateway.attempts?.length ?? 0}</strong></p>
                  <p>Captured payment: <strong>{item.gateway.attempts?.filter((attempt) => attempt.captured).map((attempt) => `${attempt.id} (${attempt.status})`).join(", ") || "none reported"}</strong></p>
                </div>
                {item.reviewHistory?.length > 0 && <div className="border-t border-border-theme pt-3 text-xs text-text-secondary">Latest audit: {item.reviewHistory.map((entry) => `${entry.eventType}: ${entry.decision} — ${entry.reason}`).join(" · ")}</div>}
                <div className="grid gap-3 md:grid-cols-2">
                  <select value={form.decision || ""} onChange={(event) => setForm("decision", event.target.value)} className="rounded-lg border border-border-theme bg-surface px-3 py-2 text-sm">
                    <option value="">Select review action</option><option value="request_evidence">Request evidence</option><option value="fulfillment_review">Escalate fulfillment review</option><option value="refund_review">Escalate refund review</option><option value="no_financial_action">No financial action</option>
                  </select>
                  <input value={form.evidenceReference || ""} onChange={(event) => setForm("evidenceReference", event.target.value)} placeholder="Evidence / finance ticket reference (required for escalation)" className="rounded-lg border border-border-theme bg-surface px-3 py-2 text-sm" />
                  <textarea value={form.reason || ""} onChange={(event) => setForm("reason", event.target.value)} placeholder="Reason (minimum 10 characters)" className="min-h-20 rounded-lg border border-border-theme bg-surface px-3 py-2 text-sm md:col-span-2" />
                  <input value={form.confirmation || ""} onChange={(event) => setForm("confirmation", event.target.value)} placeholder="Type CONFIRM REVIEW ONLY" className="rounded-lg border border-border-theme bg-surface px-3 py-2 text-sm" />
                  <button type="button" onClick={() => handlePaymentReview(item)} className="rounded-lg bg-foreground px-4 py-2 text-sm font-semibold text-background">Record review decision</button>
                </div>
              </article>
            );
          })}
        </section>
      )}

          {/* TAB 2: PLAN MANAGEMENT */}
          {activeTab === "plans" && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {roleScope === "brand" && (trialConfigLoading || trialConfigError) && !brandTrialConfig && (
                <div className="p-6 rounded-2xl bg-surface border border-border-theme min-h-[180px] flex items-center justify-center text-center">
                  {trialConfigLoading ? <span className="text-xs text-text-secondary">Loading Brand Free Trial settings...</span> : (
                    <div><p className="text-xs text-rose-600">{trialConfigError}</p><button type="button" onClick={fetchTabData} className="mt-3 text-xs underline">Retry</button></div>
                  )}
                </div>
              )}
              {roleScope === "brand" && brandTrialConfig && (
                <section className="p-6 rounded-2xl bg-surface border border-border-theme space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-serif font-bold text-lg">Brand Free Trial</h3>
                    <span className={`text-[10px] font-bold uppercase ${brandTrialConfig.isEnabled ? "text-emerald-600" : "text-rose-600"}`}>
                      {brandTrialConfig.isEnabled ? "Active" : "Inactive"}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">{brandTrialConfig.title}</p>
                  <p className="text-xs text-text-secondary min-h-[36px]">{brandTrialConfig.description}</p>
                  <div className="border-y border-border-theme py-3 space-y-2 text-xs">
                    <div className="flex justify-between gap-3"><span className="text-text-secondary">Price</span><strong>INR 0</strong></div>
                    <div className="flex justify-between gap-3"><span className="text-text-secondary">Duration</span><strong>{brandTrialConfig.durationDays} days</strong></div>
                    <div className="flex justify-between gap-3"><span className="text-text-secondary">Brand credits</span><strong>{brandTrialConfig.credits}</strong></div>
                  </div>
                  <ul className="space-y-2 text-xs text-text-secondary min-h-[72px]">
                    {[brandTrialConfig.feature1, brandTrialConfig.feature2, brandTrialConfig.feature3].filter(Boolean).map((feature) => <li key={feature} className="flex gap-2"><span className="text-emerald-500">✓</span>{feature}</li>)}
                  </ul>
                  <div className="flex gap-2 pt-2">
                    <button type="button" onClick={() => {
                      setBrandTrialForm({ ...brandTrialConfig });
                      setIsEditBrandTrialOpen(true);
                    }} className="flex-1 rounded-lg border border-border-theme px-3 py-2 text-xs font-semibold hover:bg-surface-muted">Edit Settings</button>
                    <button type="button" disabled={trialConfigSaving} onClick={() => {
                      const nextEnabled = !brandTrialConfig.isEnabled;
                      if (window.confirm(`${nextEnabled ? "Activate" : "Deactivate"} Brand Free Trial?`)) saveBrandTrialConfig({ isEnabled: nextEnabled });
                    }} className="rounded-lg border border-border-theme px-3 py-2 text-xs font-semibold disabled:opacity-50">{brandTrialConfig.isEnabled ? "Deactivate" : "Activate"}</button>
                  </div>
                </section>
              )}
              {roleScope === "brand" && isEditBrandTrialOpen && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setIsEditBrandTrialOpen(false); }}>
                  <section role="dialog" aria-modal="true" aria-labelledby="edit-brand-trial-title" className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-2xl border border-border-theme bg-surface p-5 sm:p-7 shadow-2xl space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div><h3 id="edit-brand-trial-title" className="font-serif font-bold text-xl">Edit Brand Free Trial</h3><p className="text-xs text-text-secondary mt-1">Update the trial offer shown to eligible Brand accounts.</p></div>
                      <button type="button" aria-label="Close edit dialog" onClick={() => setIsEditBrandTrialOpen(false)} className="rounded-lg px-2 py-1 text-text-secondary hover:bg-surface-muted">✕</button>
                    </div>
                    <label className="block text-xs text-text-secondary">Plan name
                      <input type="text" maxLength="100" value={brandTrialForm.title || ""} onChange={(e) => setBrandTrialForm((form) => ({ ...form, title: e.target.value }))} className="mt-1 w-full rounded-lg border border-border-theme bg-surface px-3 py-2 text-foreground" />
                    </label>
                    <label className="block text-xs text-text-secondary">Description
                      <textarea maxLength="300" rows="3" value={brandTrialForm.description || ""} onChange={(e) => setBrandTrialForm((form) => ({ ...form, description: e.target.value }))} className="mt-1 w-full rounded-lg border border-border-theme bg-surface px-3 py-2 text-foreground" />
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <label className="block text-xs text-text-secondary">Duration (days)
                        <input type="number" min="1" max="90" value={brandTrialForm.durationDays} onChange={(e) => setBrandTrialForm((form) => ({ ...form, durationDays: e.target.value }))} className="mt-1 w-full rounded-lg border border-border-theme bg-surface px-3 py-2 text-foreground" />
                      </label>
                      <label className="block text-xs text-text-secondary">Brand credits
                        <input type="number" min="1" max="100" value={brandTrialForm.credits} onChange={(e) => setBrandTrialForm((form) => ({ ...form, credits: e.target.value }))} className="mt-1 w-full rounded-lg border border-border-theme bg-surface px-3 py-2 text-foreground" />
                      </label>
                    </div>
                    {[1, 2, 3].map((index) => (
                      <label key={index} className="block text-xs text-text-secondary">Feature {index}
                        <input type="text" maxLength="150" value={brandTrialForm[`feature${index}`] || ""} onChange={(e) => setBrandTrialForm((form) => ({ ...form, [`feature${index}`]: e.target.value }))} className="mt-1 w-full rounded-lg border border-border-theme bg-surface px-3 py-2 text-foreground" />
                      </label>
                    ))}
                    <div className="flex justify-end gap-2 pt-2">
                      <button type="button" onClick={() => setIsEditBrandTrialOpen(false)} className="rounded-lg border border-border-theme px-4 py-2 text-xs font-semibold">Cancel</button>
                      <button type="button" disabled={trialConfigSaving} onClick={() => saveBrandTrialConfig({ ...brandTrialForm, durationDays: Number(brandTrialForm.durationDays), credits: Number(brandTrialForm.credits) })} className="rounded-lg bg-foreground px-4 py-2 text-xs font-semibold text-background disabled:opacity-50">{trialConfigSaving ? "Saving..." : "Save Settings"}</button>
                    </div>
                  </section>
                </div>
              )}
              {roleScope === "creator" && trialConfigLoading && !trialConfig && (
                <div className="p-6 sm:p-7 rounded-2xl bg-surface border border-border-theme flex items-center justify-center min-h-[260px]">
                  <span className="text-xs text-text-secondary font-medium">Loading Creator Free Trial settings...</span>
                </div>
              )}

              {roleScope === "creator" && !trialConfigLoading && trialConfigError && !trialConfig && (
                <div className="p-6 sm:p-7 rounded-2xl bg-surface border border-rose-200 dark:border-rose-900 flex flex-col items-center justify-center text-center gap-3 min-h-[260px]">
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{trialConfigError}</p>
                  <button
                    type="button"
                    onClick={fetchTabData}
                    className="px-4 py-2 rounded-xl bg-[#FF2D6C] text-white text-xs font-semibold cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {roleScope === "creator" && trialConfig && (
                <div
                  className={`relative p-6 sm:p-7 rounded-2xl bg-surface border transition-all flex flex-col justify-between shadow-xs ${
                    trialConfig.isEnabled
                      ? "border-border-theme hover:border-secondary/50 hover:shadow-md"
                      : "border-border-theme opacity-75 bg-surface-muted/20"
                  }`}
                >
                  <span className="absolute -top-3 left-6 px-3 py-0.5 rounded-full text-[10px] font-bold bg-secondary text-white uppercase tracking-wider shadow-xs">
                    FREE TRIAL
                  </span>

                  <div className="space-y-5">
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif font-semibold text-2xl text-foreground tracking-wide">
                          {trialConfig.title || "Free Trial"}
                        </h3>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            trialConfig.isEnabled
                              ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300"
                              : "bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300"
                          }`}
                        >
                          {trialConfig.isEnabled ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="text-xs text-text-secondary leading-relaxed min-h-[36px]">
                        {trialConfig.description || "Try CreatorLink risk-free. Available once per lifetime."}
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-surface-muted/40 border border-border-theme space-y-1">
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-serif text-3xl font-bold text-foreground">₹0</span>
                        <span className="text-xs font-medium text-text-secondary">
                          / {trialConfig.durationDays} days
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-secondary pt-0.5">
                        {trialConfig.credits} Application Credits · One-time only
                      </p>
                    </div>

                    <ul className="space-y-2.5 text-xs text-text-secondary">
                      <li className="flex items-start gap-2.5">
                        <svg className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                        <span>{trialConfig.credits} {trialConfig.feature1 || "Campaign Application Credits"}</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <svg className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                        <span>{trialConfig.durationDays}-day {trialConfig.feature2 || "Full access to apply"}</span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <svg className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                        </svg>
                        <span>{trialConfig.feature3 || "One-time lifetime eligibility (non-renewable)"}</span>
                      </li>
                    </ul>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-6">
                    <button
                      type="button"
                      onClick={() => {
                        setTrialForm({
                          isEnabled: Boolean(trialConfig.isEnabled),
                          durationDays: trialConfig.durationDays ?? 5,
                          credits: trialConfig.credits ?? 5,
                          title: trialConfig.title || "Free Trial",
                          description: trialConfig.description || "Try CreatorLink risk-free. Available once per lifetime.",
                          feature1: trialConfig.feature1 || "Campaign Application Credits",
                          feature2: trialConfig.feature2 || "Full access to apply",
                          feature3: trialConfig.feature3 || "One-time lifetime eligibility (non-renewable)",
                        });
                        setIsEditTrialOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-border-theme text-xs font-semibold hover:bg-surface-muted transition-colors cursor-pointer"
                    >
                      Edit Settings
                    </button>
                    <button
                      type="button"
                      disabled={trialConfigSaving}
                      onClick={handleToggleTrialStatus}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                        trialConfig.isEnabled
                          ? "bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40"
                          : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40"
                      }`}
                    >
                      {trialConfig.isEnabled ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>
              )}
              {plans.map((p) => (
                <div
                  key={p._id}
                  className={`p-6 rounded-2xl bg-surface border flex flex-col justify-between space-y-4 ${
                    p.isActive ? "border-border-theme" : "border-border-theme opacity-60 bg-surface-muted/20"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <h3 className="font-serif font-bold text-lg text-foreground">{p.name}</h3>
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300">
                        v{p.version || 1}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-text-secondary block mt-0.5">{p.slug}</span>
                    <p className="text-xs text-text-secondary mt-2 min-h-[32px]">{p.description}</p>

                    <div className="mt-4 pt-3 border-t border-border-theme space-y-1.5 text-xs">
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Monthly:</span>
                        <span className="font-bold text-foreground">{p.currency} {p.priceMonthly.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Yearly:</span>
                        <span className="font-bold text-foreground">{p.currency} {p.priceYearly.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-text-secondary">{roleScope === "creator" ? "Monthly Application Credits:" : "Monthly Brand Credits:"}</span>
                        <span className="font-bold text-purple-600">{roleScope === "creator" ? `${p.monthlyApplicationCredits || 0} Credits` : `${p.monthlyCredits ?? 0} Credits`}</span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-text-secondary">Active Subscribers:</span>
                        <span className="font-semibold text-foreground">{p.activeSubscribersCount || 0}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border-theme flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlan(p);
                        setPlanForm({
                          name: p.name || "",
                          slug: p.slug || "",
                          description: p.description || "",
                          priceMonthly: p.priceMonthly !== undefined ? p.priceMonthly : "",
                          priceYearly: p.priceYearly !== undefined ? p.priceYearly : "",
                          currency: p.currency || "INR",
                          monthlyCredits: p.monthlyCredits ?? "",
                          monthlyApplicationCredits: p.monthlyApplicationCredits !== undefined ? p.monthlyApplicationCredits : "",
                          features: Array.isArray(p.features) ? p.features.join("\n") : (p.features || ""),
                          trialAllowed: p.trialAllowed !== undefined ? p.trialAllowed : true,
                        });
                        setIsEditPlanOpen(true);
                      }}
                      className="px-3 py-1.5 rounded-lg border border-border-theme text-xs font-semibold hover:bg-surface-muted transition-colors cursor-pointer"
                    >
                      Edit & Bump Version
                    </button>
                    <button
                      type="button"
                      onClick={() => handleTogglePlan(p)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        p.isActive ? "bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950/40" : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40"
                      }`}
                    >
                      {p.isActive ? "Deactivate" : "Activate"}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* TAB 3: SUBSCRIBERS ROSTER */}
          {activeTab === "subscribers" && (
            <div className="space-y-4">
              {/* Filters */}
              <div className="p-4 rounded-2xl bg-surface border border-border-theme shadow-xs flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  placeholder={roleScope === "creator" ? "Search creator name, email, title, category..." : "Search brand name, email, company..."}
                  value={subFilter.search}
                  onChange={(e) => setSubFilter((prev) => ({ ...prev, search: e.target.value }))}
                  className="px-3.5 py-2 rounded-xl border border-border-theme text-xs bg-surface-muted/60 text-foreground placeholder:text-text-secondary focus:outline-hidden focus:border-secondary flex-1 min-w-[200px]"
                />
                <select
                  value={subFilter.status}
                  onChange={(e) => {
                    setSubFilter((prev) => ({ ...prev, status: e.target.value }));
                    setSubscriberPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                  className="px-3 py-2 rounded-xl border border-border-theme text-xs bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  <option value="trialing">Trialing</option>
                  <option value="active">Active</option>
                  <option value="past_due">Past Due</option>
                  <option value="expired">Expired</option>
                  <option value="suspended">Suspended</option>
                  <option value="canceled">Canceled</option>
                </select>
                <select
                  value={subscriberSortBy}
                  onChange={(e) => {
                    setSubscriberSortBy(e.target.value);
                    setSubscriberPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                  aria-label="Sort subscribers"
                  className="px-3 py-2 rounded-xl border border-border-theme text-xs bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary cursor-pointer"
                >
                  <option value="newest">Newest</option>
                  <option value="oldest">Oldest</option>
                </select>
                <select
                  value={subFilter.billingCycle}
                  onChange={(e) => {
                    setSubFilter((prev) => ({ ...prev, billingCycle: e.target.value }));
                    setSubscriberPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                  className="px-3 py-2 rounded-xl border border-border-theme text-xs bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary cursor-pointer"
                >
                  <option value="all">All Cycles</option>
                  <option value="trial">Trial</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>

              {/* Table */}
              <div className="bg-surface border border-border-theme rounded-2xl overflow-hidden shadow-xs">
                <div className="overflow-x-auto custom-scrollbar">
                  <table className="w-full text-left text-xs min-w-[880px]">
                  <thead className="bg-surface-muted/40 border-b border-border-theme text-text-secondary font-medium">
                    <tr>
                      <th className="py-3 px-4">{roleScope === "creator" ? "Creator" : "Brand"}</th>
                      <th className="py-3 px-4">Plan</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Cycle</th>
                      <th className="py-3 px-4">Credits Available</th>
                      <th className="py-3 px-4">Valid Until</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-theme">
                    {subscribers.map((s) => (
                      <tr key={s._id} className="hover:bg-surface-muted/30">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            {(() => {
                              const identity = s.subscriber || {
                                name: s.brand?.name,
                                email: s.brand?.email,
                                avatar: s.brand?.logo || s.brand?.avatar,
                                profile: { companyName: s.brand?.companyName }
                              };
                              const isCreator = roleScope === "creator";
                              const displayName = isCreator
                                ? identity.name
                                : (identity.profile?.companyName || s.brand?.companyName || identity.name);
                              return (
                                <>
                            <AdminAvatar
                              src={identity.avatar}
                              name={displayName}
                              type={isCreator ? "creator" : "brand"}
                              size="w-8 h-8"
                              shape="rounded-lg"
                              className="shrink-0"
                            />
                            <div className="min-w-0">
                              <span className="font-bold text-foreground block truncate">{displayName || (isCreator ? "Creator" : "Brand")}</span>
                              <span className="text-[11px] text-text-secondary truncate block">{identity.email}</span>
                              {identity.identityMissing && (
                                <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-300 block">Auth account missing; review record</span>
                              )}
                              {isCreator && (identity.profile?.title || identity.profile?.category || identity.profile?.location) && (
                                <span className="text-[10px] text-text-secondary truncate block">
                                  {[identity.profile.title, identity.profile.category, identity.profile.location].filter(Boolean).join(" · ")}
                                </span>
                              )}
                              {s.trialEligibility?.isFlagged && (
                                <span className="inline-block px-1.5 py-0.2 rounded text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 mt-0.5">
                                  ⚠️ Flagged
                                </span>
                              )}
                            </div>
                                </>
                              );
                            })()}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-semibold text-foreground">
                          {s.planSnapshot?.name || (s.billingCycle === "trial" ? "Free Trial" : "Custom")}
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-surface-muted text-foreground border border-border-theme">
                            {s.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 capitalize">{s.billingCycle}</td>
                        <td className="py-3 px-4 font-mono">
                          {`${s.creditBalance?.currentBalance ?? 0}`}
                        </td>
                        <td className="py-3 px-4">
                          {s.billingCycle === "trial"
                            ? new Date(s.trialEndDate).toLocaleDateString("en-GB")
                            : new Date(s.currentPeriodEnd).toLocaleDateString("en-GB")}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleOpenSubscriberDetail(s._id)}
                            className="px-3 py-1 rounded-lg bg-surface border border-border-theme hover:bg-surface-muted text-foreground font-semibold cursor-pointer"
                          >
                            View Details →
                          </button>
                        </td>
                      </tr>
                    ))}
                    {subscribers.length === 0 && (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-text-secondary">
                          No subscribers matched the current filters.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-text-secondary">
                <span>
                  {subscriberPagination.totalItems || 0} subscribers · Page {subscriberPagination.page || 1} of {subscriberPagination.totalPages || 1}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSubscriberPagination((prev) => ({ ...prev, page: Math.max(1, (prev.page || 1) - 1) }))}
                    disabled={!subscriberPagination.hasPrev || loading}
                    className="px-3 py-1.5 rounded-lg border border-border-theme disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-muted cursor-pointer"
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubscriberPagination((prev) => ({ ...prev, page: (prev.page || 1) + 1 }))}
                    disabled={!subscriberPagination.hasNext || loading}
                    className="px-3 py-1.5 rounded-lg border border-border-theme disabled:opacity-40 disabled:cursor-not-allowed hover:bg-surface-muted cursor-pointer"
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Create Plan Modal */}
        {/* Edit Free Trial Modal */}
      {isEditTrialOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-surface border border-border-theme rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-foreground">Edit Creator Free Trial</h3>
              <button
                type="button"
                onClick={() => setIsEditTrialOpen(false)}
                className="text-text-secondary hover:text-foreground text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>
            <form onSubmit={handleSaveTrialConfig} className="space-y-4 text-xs">
              <label className="flex items-center gap-2 font-medium text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(trialForm.isEnabled)}
                  onChange={(e) => setTrialForm({ ...trialForm, isEnabled: e.target.checked })}
                />
                <span>Free Trial Enabled</span>
              </label>
              <div>
                <label className="block text-text-secondary font-medium mb-1">Duration (Days, 1–90)</label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  required
                  value={trialForm.durationDays}
                  onChange={(e) => setTrialForm({ ...trialForm, durationDays: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground"
                />
              </div>
              <div>
                <label className="block text-text-secondary font-medium mb-1">One-Time Trial Credits (1–100)</label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  required
                  value={trialForm.credits}
                  onChange={(e) => setTrialForm({ ...trialForm, credits: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground"
                />
              </div>
              <div>
                <label className="block text-text-secondary font-medium mb-1">Trial Title</label>
                <input type="text" required maxLength={100} value={trialForm.title} onChange={(e) => setTrialForm({ ...trialForm, title: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground" />
              </div>
              <div>
                <label className="block text-text-secondary font-medium mb-1">Trial Description</label>
                <textarea rows={2} required maxLength={300} value={trialForm.description} onChange={(e) => setTrialForm({ ...trialForm, description: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground" />
              </div>
              <div>
                <label className="block text-text-secondary font-medium mb-1">Feature 1 (Credits label)</label>
                <input type="text" required maxLength={150} value={trialForm.feature1} onChange={(e) => setTrialForm({ ...trialForm, feature1: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground" />
              </div>
              <div>
                <label className="block text-text-secondary font-medium mb-1">Feature 2 (Duration label)</label>
                <input type="text" required maxLength={150} value={trialForm.feature2} onChange={(e) => setTrialForm({ ...trialForm, feature2: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground" />
              </div>
              <div>
                <label className="block text-text-secondary font-medium mb-1">Feature 3</label>
                <input type="text" required maxLength={150} value={trialForm.feature3} onChange={(e) => setTrialForm({ ...trialForm, feature3: e.target.value })} className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground" />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsEditTrialOpen(false)}
                  className="px-4 py-2 rounded-xl border border-border-theme font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={trialConfigSaving}
                  className="px-4 py-2 rounded-xl bg-[#FF2D6C] text-white font-semibold cursor-pointer disabled:opacity-60"
                >
                  {trialConfigSaving ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isCreatePlanOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="bg-surface border border-border-theme rounded-2xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <h3 className="text-base font-bold text-foreground">Create Subscription Plan</h3>
                <form onSubmit={handleCreatePlanSubmit} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">Plan Name</label>
                    <input
                      type="text"
                      required
                      value={planForm.name}
                      onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                      placeholder="e.g. Growth Pro"
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground placeholder:text-text-secondary focus:outline-hidden focus:border-secondary"
                    />
                  </div>
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">Slug</label>
                    <input
                      type="text"
                      required
                      value={planForm.slug}
                      onChange={(e) => setPlanForm({ ...planForm, slug: e.target.value })}
                      placeholder="e.g. growth-pro"
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground placeholder:text-text-secondary focus:outline-hidden focus:border-secondary font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={planForm.description}
                      onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground placeholder:text-text-secondary focus:outline-hidden focus:border-secondary"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-text-secondary font-medium mb-1">Monthly Price (INR)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={planForm.priceMonthly}
                        onChange={(e) => setPlanForm({ ...planForm, priceMonthly: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary"
                      />
                    </div>
                    <div>
                      <label className="block text-text-secondary font-medium mb-1">Yearly Price (INR)</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={planForm.priceYearly}
                        onChange={(e) => setPlanForm({ ...planForm, priceYearly: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">
                      {roleScope === "creator" ? "Monthly Application Credits" : "Monthly Brand Credits"}
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      step={1}
                      value={roleScope === "creator" ? planForm.monthlyApplicationCredits : planForm.monthlyCredits}
                      onChange={(e) =>
                        setPlanForm(
                          roleScope === "creator"
                            ? { ...planForm, monthlyApplicationCredits: e.target.value }
                            : { ...planForm, monthlyCredits: e.target.value }
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary"
                    />
                  </div>
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">Features (One per line)</label>
                    <textarea
                      rows={3}
                      value={planForm.features}
                      onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })}
                      placeholder="Unlimited Campaigns&#10;Workspace Collaborations&#10;Priority Support"
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground placeholder:text-text-secondary focus:outline-hidden focus:border-secondary"
                    />
                  </div>
                  {roleScope === "creator" && <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={planForm.trialAllowed}
                      onChange={(e) => setPlanForm({ ...planForm, trialAllowed: e.target.checked })}
                      className="rounded border-border-theme text-secondary focus:ring-secondary w-4 h-4 cursor-pointer"
                    />
                    <span className="text-foreground font-medium">Eligible for 5-Day Free Trial</span>
                  </label>}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsCreatePlanOpen(false)}
                      className="px-4 py-2 rounded-xl border border-border-theme text-xs font-semibold hover:bg-surface-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-foreground text-background text-xs font-semibold cursor-pointer shadow-xs"
                    >
                      Save Plan
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Edit Plan Modal */}
          {isEditPlanOpen && editingPlan && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <div className="bg-surface border border-border-theme rounded-2xl max-w-lg w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="flex items-center justify-between">
                  <h3 className="text-base font-bold text-foreground">Edit Plan (Version Bump)</h3>
                  <span className="text-xs text-text-secondary">Current Version: v{editingPlan.version || 1}</span>
                </div>
                <p className="text-xs text-text-secondary">
                  Updating prices or credit allocations will increment the plan version. Active subscriptions retain their purchased planSnapshot.
                </p>
                <form onSubmit={handleUpdatePlanSubmit} className="space-y-3.5 text-xs">
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">Plan Name</label>
                    <input
                      type="text"
                      required
                      value={planForm.name}
                      onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary"
                    />
                  </div>
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">Description</label>
                    <textarea
                      rows={2}
                      value={planForm.description}
                      onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                      placeholder="Brief description of the plan..."
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground placeholder:text-text-secondary focus:outline-hidden focus:border-secondary"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-text-secondary font-medium mb-1">Monthly Price</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={planForm.priceMonthly}
                        onChange={(e) => setPlanForm({ ...planForm, priceMonthly: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary"
                      />
                    </div>
                    <div>
                      <label className="block text-text-secondary font-medium mb-1">Yearly Price</label>
                      <input
                        type="number"
                        required
                        min={0}
                        value={planForm.priceYearly}
                        onChange={(e) => setPlanForm({ ...planForm, priceYearly: e.target.value })}
                        className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">
                      {roleScope === "creator" ? "Monthly Application Credits" : "Monthly Brand Credits"}
                    </label>
                    <input
                      type="number"
                      required
                      min={1}
                      step={1}
                      value={roleScope === "creator" ? planForm.monthlyApplicationCredits : planForm.monthlyCredits}
                      onChange={(e) =>
                        setPlanForm(
                          roleScope === "creator"
                            ? { ...planForm, monthlyApplicationCredits: e.target.value }
                            : { ...planForm, monthlyCredits: e.target.value }
                        )
                      }
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary"
                    />
                  </div>
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">Currency</label>
                    <select
                      value={planForm.currency || "INR"}
                      onChange={(e) => setPlanForm({ ...planForm, currency: e.target.value })}
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground focus:outline-hidden focus:border-secondary"
                    >
                      <option value="INR">INR</option>
                      <option value="USD">USD</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-text-secondary font-medium mb-1">Features (One per line)</label>
                    <textarea
                      rows={4}
                      value={planForm.features}
                      onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })}
                      placeholder="Unlimited Campaigns&#10;Workspace Collaborations&#10;Priority Support"
                      className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground placeholder:text-text-secondary focus:outline-hidden focus:border-secondary"
                    />
                  </div>
                  {roleScope === "creator" && <label className="flex items-center gap-2 cursor-pointer pt-1">
                    <input
                      type="checkbox"
                      checked={planForm.trialAllowed}
                      onChange={(e) => setPlanForm({ ...planForm, trialAllowed: e.target.checked })}
                      className="rounded border-border-theme text-secondary focus:ring-secondary w-4 h-4 cursor-pointer"
                    />
                    <span className="text-foreground font-medium">Eligible for 5-Day Free Trial</span>
                  </label>}
                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setIsEditPlanOpen(false)}
                      className="px-4 py-2 rounded-xl border border-border-theme text-xs font-semibold hover:bg-surface-muted cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-foreground text-background text-xs font-semibold cursor-pointer shadow-xs"
                    >
                      Update & Bump Version
                    </button>
                  </div>
                </form>
              </div>
            </div>
          )}

          {/* Subscriber Dossier & Action Modal */}
          {detailModalOpen && selectedSubDetail && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <div className="bg-surface border border-border-theme rounded-2xl max-w-4xl w-full p-4 sm:p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="sticky top-0 z-20 bg-surface pt-1 -mt-1 flex items-start justify-between border-b border-border-theme pb-3">
                  <div className="flex items-center gap-3">
                    <AdminAvatar
                      src={dossierAvatar}
                      name={dossierDisplayName}
                      type={isCreatorDossier ? "creator" : "brand"}
                      size="w-10 h-10"
                      shape="rounded-xl"
                      className="shrink-0"
                    />
                    <div>
                      <h3 className="text-base font-bold text-foreground">{dossierDisplayName}</h3>
                      <span className="text-xs text-text-secondary">{dossierEmail}</span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setDetailModalOpen(false)}
                    className="text-text-secondary hover:text-foreground text-sm font-bold cursor-pointer"
                  >
                    ✕
                  </button>
                </div>

                {/* Privileged Action Buttons */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActionType("extend_trial");
                      setActionSub(selectedSubDetail.subscription);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-purple-50 text-purple-700 hover:bg-purple-100 dark:bg-purple-950 dark:text-purple-300 cursor-pointer"
                  >
                    Extend Trial
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActionType("complimentary");
                      setActionSub(selectedSubDetail.subscription);
                      if (plans.length > 0) setActionPlanId(plans[0]._id);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-blue-50 text-blue-700 hover:bg-blue-100 dark:bg-blue-950 dark:text-blue-300 cursor-pointer"
                  >
                    Grant Complimentary Plan
                  </button>
                  {selectedSubDetail.subscription.status === "suspended" ? (
                    <button
                      type="button"
                      onClick={() => {
                        setActionType("reinstate");
                        setActionSub(selectedSubDetail.subscription);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950 dark:text-emerald-300 cursor-pointer"
                    >
                      Reinstate Subscription
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setActionType("suspend");
                        setActionSub(selectedSubDetail.subscription);
                      }}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-amber-50 text-amber-700 hover:bg-amber-100 dark:bg-amber-950 dark:text-amber-300 cursor-pointer"
                    >
                      Suspend Access
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setActionType("cancel");
                      setActionSub(selectedSubDetail.subscription);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-rose-50 text-rose-700 hover:bg-rose-100 dark:bg-rose-950 dark:text-rose-300 cursor-pointer"
                  >
                    Cancel Subscription
                  </button>
                </div>

                {/* Audit Action Sub-Form */}
                {actionType && (
                  <div className="p-4 rounded-xl border border-border-theme bg-surface-muted/30 space-y-3 text-xs">
                    <span className="font-bold text-foreground block uppercase tracking-wider">
                      Execute {actionType.replace("_", " ")}
                    </span>
                    {actionType === "extend_trial" && (
                      <div>
                        <label className="block text-text-secondary mb-1">Additional Trial Days</label>
                        <input
                          type="number"
                          min={1}
                          max={30}
                          value={actionExtraDays}
                          onChange={(e) => setActionExtraDays(e.target.value)}
                          className="px-3 py-1.5 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground text-xs w-32 focus:outline-hidden focus:border-secondary"
                        />
                      </div>
                    )}
                    {actionType === "complimentary" && (
                      <div className="space-y-2">
                        <div>
                          <label className="block text-text-secondary mb-1">Select Membership Plan</label>
                          <select
                            value={actionPlanId}
                            onChange={(e) => setActionPlanId(e.target.value)}
                            className="w-full px-3 py-1.5 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground text-xs focus:outline-hidden focus:border-secondary"
                          >
                            {plans.length === 0 ? (
                              <option value="">No plans loaded (open Plans tab first)</option>
                            ) : (
                              plans.map((p) => (
                                <option key={p._id} value={p._id}>
                                  {p.name} ({p.currency} {p.priceMonthly}/mo)
                                </option>
                              ))
                            )}
                          </select>
                        </div>
                        <div>
                          <label className="block text-text-secondary mb-1">Duration (Days)</label>
                          <input
                            type="number"
                            value={actionExtraDays}
                            onChange={(e) => setActionExtraDays(e.target.value)}
                            className="px-3 py-1.5 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground text-xs w-32 focus:outline-hidden focus:border-secondary"
                          />
                        </div>
                      </div>
                    )}
                    <div>
                      <label className="block text-text-secondary font-semibold mb-1">
                        Mandatory Administrative Audit Reason *
                      </label>
                      <input
                        type="text"
                        required
                        value={actionReason}
                        onChange={(e) => setActionReason(e.target.value)}
                        placeholder="State why this override is being applied..."
                        className="w-full px-3 py-2 rounded-xl border border-border-theme bg-surface-muted/60 text-foreground text-xs placeholder:text-text-secondary focus:outline-hidden focus:border-secondary"
                      />
                    </div>
                    {error && (
                      <div className="rounded-xl bg-rose-500/10 border border-rose-500/20 px-3 py-2 text-xs text-rose-600 dark:text-rose-400">
                        {error}
                      </div>
                    )}
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setActionType(null);
                          setError(null);
                        }}
                        className="px-3 py-1.5 rounded-xl border border-border-theme text-xs font-semibold hover:bg-surface-muted cursor-pointer"
                      >
                        Dismiss
                      </button>
                      <button
                        type="button"
                        onClick={handleExecuteAction}
                        disabled={actionLoading}
                        className="px-4 py-1.5 rounded-xl bg-foreground text-background text-xs font-bold hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50 shadow-xs"
                      >
                        {actionLoading ? "Executing..." : "Confirm & Save Audit Log"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Audit History Log */}

                {isCreatorDossier && (
                  <div className="space-y-3">
                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Creator Profile</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div><span className="text-text-secondary">Title</span><p className="text-foreground mt-0.5">{creatorDossierProfile.title || "—"}</p></div>
                        <div><span className="text-text-secondary">Category</span><p className="text-foreground mt-0.5">{creatorDossierProfile.category || "—"}</p></div>
                        <div><span className="text-text-secondary">Location</span><p className="text-foreground mt-0.5">{creatorDossierProfile.location || "—"}</p></div>
                        <div className="sm:col-span-2"><span className="text-text-secondary">Bio</span><p className="text-foreground mt-0.5 whitespace-pre-wrap">{creatorDossierProfile.bio || "—"}</p></div>
                        {Object.entries(creatorDossierProfile.socialLinks || {}).some(([, value]) => Boolean(value)) && (
                          <div className="sm:col-span-2">
                            <span className="text-text-secondary">Social links</span>
                            <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
                              {Object.entries(creatorDossierProfile.socialLinks || {}).filter(([, value]) => Boolean(value)).map(([platform, value]) => (
                                <span key={platform} className="text-foreground">
                                  <span className="capitalize text-text-secondary">{platform}:</span> {String(value)}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    </section>

                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Subscription Details</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        <div><span className="text-text-secondary">Plan</span><p className="text-foreground mt-0.5">{dossierPlan.name || "Custom"}</p></div>
                        <div><span className="text-text-secondary">Status</span><p className="text-foreground mt-0.5 capitalize">{dossierSubscription.status || "—"}</p></div>
                        <div><span className="text-text-secondary">Billing cycle</span><p className="text-foreground mt-0.5 capitalize">{dossierSubscription.billingCycle || "—"}</p></div>
                        <div><span className="text-text-secondary">Subscription start</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.createdAt)}</p></div>
                        <div><span className="text-text-secondary">Current period start</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.currentPeriodStart)}</p></div>
                        <div><span className="text-text-secondary">Current period end</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.currentPeriodEnd)}</p></div>
                        <div><span className="text-text-secondary">Plan price</span><p className="text-foreground mt-0.5">{dossierPrice == null ? "—" : (dossierPlan.currency || dossierSubscription.plan?.currency || "INR") + " " + Number(dossierPrice).toLocaleString()}</p></div>
                        <div><span className="text-text-secondary">Plan application credits / month</span><p className="text-foreground mt-0.5">{dossierPlan.monthlyApplicationCredits ?? "—"}</p></div>
                        <div><span className="text-text-secondary">Credits allocated on subscription</span><p className="text-foreground mt-0.5">{dossierSubscription.quotaState?.monthlyCreditsAllocated ?? "—"}</p></div>
                        {(dossierSubscription.billingCycle === "trial" || dossierSubscription.trialStartDate || dossierSubscription.trialEndDate) && (
                          <>
                            <div><span className="text-text-secondary">Trial start</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.trialStartDate)}</p></div>
                            <div><span className="text-text-secondary">Trial end</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.trialEndDate)}</p></div>
                          </>
                        )}
                      </div>
                    </section>

                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-1">Recent Payment History (latest 10)</h4>
                      {selectedSubDetail.payments?.length ? (
                        <div className="space-y-2 mt-3">
                          {selectedSubDetail.payments.map((payment) => (
                            <div key={payment._id} className="rounded-lg border border-border-theme bg-surface p-3 text-xs">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-semibold text-foreground">{payment.currency || "INR"} {Number(payment.amount || 0).toLocaleString()}</span>
                                <span className="capitalize text-text-secondary">{payment.status || "—"}</span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-text-secondary">
                                <span>Payment date: {formatDossierDate(payment.paidAt || payment.createdAt)}</span>
                                <span className="break-all">Razorpay order ID: {payment.razorpayOrderId || "—"}</span>
                                <span className="break-all sm:col-span-2">Razorpay payment ID: {payment.razorpayPaymentId || "—"}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-xs text-text-secondary mt-2">No recent payments.</p>}
                    </section>

                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Creator Credit Summary</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                        <div><span className="text-text-secondary">Available balance</span><p className="text-foreground font-bold mt-0.5">{selectedSubDetail.creditBalance?.currentBalance ?? 0}</p></div>
                        <div><span className="text-text-secondary">Lifetime credits granted</span><p className="text-foreground font-bold mt-0.5">{selectedSubDetail.creditBalance?.lifetimeIssued ?? 0}</p></div>
                        <div><span className="text-text-secondary">Lifetime credits used</span><p className="text-foreground font-bold mt-0.5">{selectedSubDetail.creditBalance?.lifetimeConsumed ?? 0}</p></div>
                      </div>
                      <div className="mt-3">
                        <h5 className="font-semibold text-foreground text-xs mb-2">Credit buckets</h5>
                        {selectedSubDetail.creditBalance?.buckets?.length ? (
                          <div className="space-y-2">
                            {selectedSubDetail.creditBalance.buckets.map((bucket, index) => (
                              <div key={bucket._id || index} className="rounded-lg border border-border-theme bg-surface p-3 text-xs">
                                <div className="flex flex-wrap justify-between gap-2">
                                  <span className="font-semibold text-foreground capitalize">{String(bucket.allocationType || bucket.status || "credit").replaceAll("_", " ")}</span>
                                  <span className="text-text-secondary capitalize">{bucket.status || "—"}</span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 text-text-secondary">
                                  <span>Granted: {bucket.grantedCredits ?? 0}</span>
                                  <span>Used: {bucket.usedCredits ?? 0}</span>
                                  <span>Remaining: {bucket.remainingCredits ?? 0}</span>
                                  <span>Expires: {bucket.expiresAt ? formatDossierDate(bucket.expiresAt) : "No expiry"}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : <p className="text-xs text-text-secondary">No credit buckets.</p>}
                      </div>
                    </section>

                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Recent Credit Transactions (latest 20)</h4>
                      {selectedSubDetail.creditTransactions?.length ? (
                        <div className="space-y-2">
                          {selectedSubDetail.creditTransactions.map((transaction) => (
                            <div key={transaction._id} className="rounded-lg border border-border-theme bg-surface p-3 text-xs">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-semibold text-foreground capitalize">{String(transaction.type || "transaction").replaceAll("_", " ")}</span>
                                <span className="text-foreground">{transaction.amount > 0 ? "+" : ""}{transaction.amount}</span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-text-secondary">
                                <span>Balance after: {transaction.balanceAfter ?? "—"}</span>
                                <span>Date: {formatDossierDate(transaction.createdAt)}</span>
                                <span className="break-all">Reference: {[transaction.referenceType, transaction.referenceId].filter(Boolean).join(" / ") || "—"}</span>
                                <span className="sm:col-span-2">Reason: {transaction.reason || "—"}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-xs text-text-secondary">No recent credit transactions.</p>}
                    </section>
                  </div>
                )}

                {!isCreatorDossier && (
                  <div className="space-y-3">
                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Brand Subscription Details</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                        <div><span className="text-text-secondary">Plan</span><p className="text-foreground mt-0.5">{dossierPlan.name || "Custom"}</p></div>
                        <div><span className="text-text-secondary">Status</span><p className="text-foreground mt-0.5 capitalize">{dossierSubscription.status || "—"}</p></div>
                        <div><span className="text-text-secondary">Billing cycle</span><p className="text-foreground mt-0.5 capitalize">{dossierSubscription.billingCycle || "—"}</p></div>
                        <div><span className="text-text-secondary">Started</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.currentPeriodStart || dossierSubscription.createdAt)}</p></div>
                        <div><span className="text-text-secondary">Period ends</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.currentPeriodEnd)}</p></div>
                        <div><span className="text-text-secondary">Monthly Brand credits</span><p className="text-foreground mt-0.5">{dossierPlan.monthlyCredits ?? "—"}</p></div>
                        {(dossierSubscription.billingCycle === "trial" || dossierSubscription.trialStartDate || dossierSubscription.trialEndDate) && <>
                          <div><span className="text-text-secondary">Trial start</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.trialStartDate)}</p></div>
                          <div><span className="text-text-secondary">Trial expiry</span><p className="text-foreground mt-0.5">{formatDossierDate(dossierSubscription.trialEndDate)}</p></div>
                          <div><span className="text-text-secondary">Trial time remaining</span><p className="text-foreground mt-0.5">{selectedSubDetail.trialRemainingDays > 0 ? `${selectedSubDetail.trialRemainingDays} days` : "Expired"}</p></div>
                        </>}
                      </div>
                    </section>
                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Brand Payment History (latest 10)</h4>
                      {selectedSubDetail.payments?.length ? <div className="space-y-2">{selectedSubDetail.payments.map((payment) => (
                        <div key={payment._id} className="rounded-lg border border-border-theme bg-surface p-3 text-xs">
                          <div className="flex flex-wrap justify-between gap-2"><span className="font-semibold text-foreground">{payment.currency || "INR"} {Number(payment.amount || 0).toLocaleString()} · {payment.plan?.name || "Plan"}</span><span className="capitalize text-text-secondary">{payment.status || "—"}</span></div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-text-secondary"><span>Payment date: {formatDossierDate(payment.paidAt || payment.createdAt)}</span><span>Cycle: {payment.billingCycle || "—"}</span><span className="break-all">Order: {payment.razorpayOrderId || "—"}</span><span className="break-all">Payment: {payment.razorpayPaymentId || "—"}</span></div>
                        </div>
                      ))}</div> : <p className="text-xs text-text-secondary">No recent payments.</p>}
                    </section>
                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Brand Credit Summary</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                        <div><span className="text-text-secondary">Current balance</span><p className="text-foreground font-bold mt-0.5">{selectedSubDetail.creditBalance?.currentBalance ?? 0}</p></div>
                        <div><span className="text-text-secondary">Lifetime issued</span><p className="text-foreground font-bold mt-0.5">{selectedSubDetail.creditBalance?.lifetimeIssued ?? 0}</p></div>
                        <div><span className="text-text-secondary">Lifetime consumed</span><p className="text-foreground font-bold mt-0.5">{selectedSubDetail.creditBalance?.lifetimeConsumed ?? 0}</p></div>
                        <div><span className="text-text-secondary">Lifetime expired</span><p className="text-foreground font-bold mt-0.5">{selectedSubDetail.creditBalance?.lifetimeExpired ?? 0}</p></div>
                      </div>
                      <div className="mt-3">
                        <h5 className="font-semibold text-foreground text-xs mb-2">Credit buckets</h5>
                        {selectedSubDetail.creditBalance?.buckets?.length ? (
                          <div className="space-y-2">
                            {selectedSubDetail.creditBalance.buckets.map((bucket, index) => (
                              <div key={bucket._id || index} className="rounded-lg border border-border-theme bg-surface p-3 text-xs">
                                <div className="flex flex-wrap justify-between gap-2">
                                  <span className="font-semibold text-foreground capitalize">{String(bucket.allocationType || "credit").replaceAll("_", " ")}</span>
                                  <span className="text-text-secondary capitalize">{bucket.status || "—"}</span>
                                </div>
                                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 mt-2 text-text-secondary">
                                  <span>Granted: {bucket.grantedCredits ?? 0}</span>
                                  <span>Used: {bucket.usedCredits ?? 0}</span>
                                  <span>Remaining: {bucket.remainingCredits ?? 0}</span>
                                  <span>Expires: {bucket.expiresAt ? formatDossierDate(bucket.expiresAt) : "No expiry"}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        ) : <p className="text-xs text-text-secondary">No credit buckets.</p>}
                      </div>
                    </section>

                    <section className="rounded-xl border border-border-theme bg-surface-muted/20 p-3 sm:p-4">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-foreground mb-3">Brand Credit Transactions (latest 20)</h4>
                      {selectedSubDetail.creditTransactions?.length ? (
                        <div className="space-y-2">
                          {selectedSubDetail.creditTransactions.map((transaction) => (
                            <div key={transaction._id} className="rounded-lg border border-border-theme bg-surface p-3 text-xs">
                              <div className="flex flex-wrap justify-between gap-2">
                                <span className="font-semibold text-foreground capitalize">{String(transaction.type || "transaction").replaceAll("_", " ")}</span>
                                <span className="text-foreground">{transaction.amount > 0 ? "+" : ""}{transaction.amount}</span>
                              </div>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mt-2 text-text-secondary">
                                <span>Balance after: {transaction.balanceAfter ?? "—"}</span>
                                <span>Date: {formatDossierDate(transaction.createdAt)}</span>
                                <span className="break-all">Reference: {[transaction.referenceType, transaction.referenceId].filter(Boolean).join(" / ") || "—"}</span>
                                <span className="sm:col-span-2">Reason: {transaction.reason || "—"}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : <p className="text-xs text-text-secondary">No recent credit transactions.</p>}
                    </section>
                  </div>
                )}

                <div className="space-y-2 pt-2 border-t border-border-theme text-xs">
                  <span className="font-bold text-foreground uppercase tracking-wider block">
                    Administrative Audit Trail
                  </span>
                  {selectedSubDetail.auditLogs?.length === 0 ? (
                    <p className="text-text-secondary italic">No administrative actions logged for this subscription.</p>
                  ) : (
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {selectedSubDetail.auditLogs?.map((log) => (
                        <div key={log._id} className="p-2.5 rounded-lg bg-surface-muted/40 border border-border-theme">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="font-bold text-foreground">{log.action}</span>
                            <span className="text-text-secondary">{formatDossierDate(log.createdAt)}</span>
                          </div>
                          <p className="text-text-secondary mt-1">
                            Reason: <span className="text-foreground">{log.reason || "None stated"}</span>
                          </p>
                          {(log.admin?.name || log.admin?.email) && (
                            <p className="text-text-secondary mt-1">
                              Admin: <span className="text-foreground">{log.admin?.name || "Admin"}{log.admin?.email ? " (" + log.admin.email + ")" : ""}</span>
                            </p>
                          )}
                          {Boolean((log.previousState && Object.keys(log.previousState).length) || (log.newState && Object.keys(log.newState).length)) && (
                            <details className="mt-2">
                              <summary className="cursor-pointer font-semibold text-text-secondary">View previous and new state</summary>
                              <pre className="mt-2 max-h-48 overflow-auto whitespace-pre-wrap break-words rounded-lg bg-surface p-2 text-[10px] text-text-secondary">
                                {JSON.stringify({ previousState: log.previousState, newState: log.newState }, null, 2)}
                              </pre>
                            </details>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

