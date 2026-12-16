"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import CreatorSidebar from "@/components/creator/dashboard/CreatorSidebar";
import CreatorHeader from "@/components/creator/dashboard/CreatorHeader";

// =========================================================
// SVG ICONS
// =========================================================
function CrownIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
    </svg>
  );
}

function LayersIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.429 9.75L2.25 12l9.75 5.25 9.75-5.25-4.179-2.25m-11.321 4.5L2.25 16.5l9.75 5.25 9.75-5.25-4.179-2.25M12 3.75L2.25 9l9.75 5.25 9.75-5.25L12 3.75z" />
    </svg>
  );
}

function CalendarIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
    </svg>
  );
}

function CoinStackIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
      <ellipse cx="9" cy="6" rx="6" ry="3" /><path d="M3 6v4c0 1.7 2.7 3 6 3 .8 0 1.6-.1 2.3-.3M3 10v4c0 1.7 2.7 3 6 3M15 10c3.3 0 6 1.3 6 3s-2.7 3-6 3-6-1.3-6-3 2.7-3 6-3Z" /><path d="M9 13v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5" />
    </svg>
  );
}

function BoltIcon({ className = "w-5 h-5" }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z" /></svg>;
}

function CreditArrowIcon({ direction, className = "w-6 h-6" }) {
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{direction === "down" ? <path d="M12 4v16m-7-7 7 7 7-7" /> : <path d="M12 20V4m-7 7 7-7 7 7" />}</svg>;
}

function CheckIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}

function RefreshIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
    </svg>
  );
}

function AlertIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  );
}

export default function CreatorSubscriptionDashboard() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [subscription, setSubscription] = useState(null);
  const [daysLeft, setDaysLeft] = useState(0);
  const [isPeriodEnded, setIsPeriodEnded] = useState(false);
  const [isGraceEnded, setIsGraceEnded] = useState(false);
  const [error, setError] = useState(null);
  const [reloadTrigger, setReloadTrigger] = useState(0);
  const [payments, setPayments] = useState([]);
  const [paymentsLoading, setPaymentsLoading] = useState(true);
  const [paymentsError, setPaymentsError] = useState(null);
  const [paymentsPage, setPaymentsPage] = useState(1);
  const [paymentsPagination, setPaymentsPagination] = useState({ page: 1, limit: 5, total: 0, totalPages: 1 });
  const [transactions, setTransactions] = useState([]);
  const [txLoading, setTxLoading] = useState(true);
  const [txError, setTxError] = useState(null);
  const [txPage, setTxPage] = useState(1);
  const [txPagination, setTxPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  useEffect(() => {
    let isMounted = true;
    let trialExpiryTimer = null;

    const loadSubscriptionData = async () => {
      try {
        setError(null);
        const res = await axiosInstance.get("/subscriptions/creator/current");
        if (!isMounted) return;

        if (res.data?.success) {
          const subData = res.data.data;
          setSubscription(subData);

          const nowMs = Date.now();
          const effectiveEnd =
            subData?.status === "trialing"
              ? subData?.trialEndDate || subData?.currentPeriodEnd
              : subData?.currentPeriodEnd;
          if (effectiveEnd) {
            const diffMs = new Date(effectiveEnd).getTime() - nowMs;
            setDaysLeft(Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24))));
            setIsPeriodEnded(diffMs <= 0);
            if (subData?.status === "trialing" && diffMs > 0) {
              trialExpiryTimer = setTimeout(() => {
                if (isMounted) {
                  setDaysLeft(0);
                  setIsPeriodEnded(true);
                }
              }, diffMs);
            }
          } else {
            setDaysLeft(0);
            setIsPeriodEnded(true);
          }

          if (subData?.gracePeriodEnd) {
            setIsGraceEnded(new Date(subData.gracePeriodEnd).getTime() < nowMs);
          } else {
            setIsGraceEnded(true);
          }
        } else {
          setError(res.data?.message || "Failed to load subscription details. Please try again.");
        }
      } catch (err) {
        if (isMounted) {
          console.error("Failed to load Creator subscription:", err);
          setError(err.response?.data?.message || "Failed to load subscription details. Please try again.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    loadSubscriptionData();

    return () => {
      isMounted = false;
      if (trialExpiryTimer) clearTimeout(trialExpiryTimer);
    };
  }, [reloadTrigger]);


  useEffect(() => {
    let isMounted = true;
    const fetchPayments = async () => {
      setPaymentsLoading(true);
      setPaymentsError(null);
      try {
        const res = await axiosInstance.get(`/subscriptions/creator/payments?page=${paymentsPage}&limit=5`);
        if (!isMounted) return;
        if (res.data?.success) {
          setPayments(res.data.data?.payments || []);
          setPaymentsPagination(res.data.data?.pagination || { page: paymentsPage, limit: 5, total: 0, totalPages: 1 });
        } else {
          setPaymentsError(res.data?.message || "Failed to load payment history.");
        }
      } catch (err) {
        if (!isMounted) return;
        setPaymentsError(err.response?.data?.message || "Failed to load payment history.");
      } finally {
        if (isMounted) setPaymentsLoading(false);
      }
    };
    fetchPayments();
    return () => { isMounted = false; };
  }, [paymentsPage, reloadTrigger]);


  useEffect(() => {
    let isMounted = true;
    const fetchTransactions = async () => {
      setTxLoading(true);
      setTxError(null);
      try {
        const res = await axiosInstance.get(`/subscriptions/creator/credits/transactions?page=${txPage}&limit=10`);
        if (!isMounted) return;
        if (res.data?.success) {
          setTransactions(res.data.data?.transactions || []);
          setTxPagination(res.data.data?.pagination || { page: txPage, limit: 10, total: 0, totalPages: 1 });
        } else {
          setTxError(res.data?.message || "Failed to load credit ledger.");
        }
      } catch (err) {
        if (!isMounted) return;
        setTxError(err.response?.data?.message || "Failed to load credit ledger.");
      } finally {
        if (isMounted) setTxLoading(false);
      }
    };
    fetchTransactions();
    return () => { isMounted = false; };
  }, [txPage, reloadTrigger]);

  const handleRetry = () => {
    setLoading(true);
    setReloadTrigger((prev) => prev + 1);
  };

  // Format Helper
  const formatDate = (dateString) => {
    if (!dateString) return "N/A";
    const date = new Date(dateString);
    if (isNaN(date.getTime())) return "N/A";
    return date.toLocaleDateString("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  };

  // Derive Subscription State & Entitlement (Server-aligned with evaluateCreatorEntitlement)
  const isSuspended = subscription?.status === "suspended";
  const trialEndDate = subscription?.trialEndDate || subscription?.currentPeriodEnd;
  const trialEndTime = trialEndDate ? new Date(trialEndDate).getTime() : Number.NaN;
  const isTrialExpired = subscription?.status === "trialing" && (!Number.isFinite(trialEndTime) || isPeriodEnded);
  const isExpired = subscription?.status === "expired" || isTrialExpired || Boolean(subscription?.status === "active" && isPeriodEnded);
  const inGracePeriod = Boolean(subscription?.status === "past_due" && !isGraceEnded);
  const isCanceledActive = Boolean(subscription?.status === "canceled" && !isPeriodEnded);
  const isActive = Boolean(subscription?.status === "active" && !isExpired);
  const isTrialing = Boolean(subscription?.status === "trialing" && !isExpired);
  const isPastDue = Boolean(subscription?.status === "past_due");
  const isCanceled = Boolean(subscription?.status === "canceled");

  // hasSubscription: True ONLY if the subscription has valid, active entitlement:
  // - active (not expired)
  // - canceled (until current period end)
  // - past_due (during grace period)
  // Suspended and expired subscriptions NEVER grant active access.
  const hasSubscription = Boolean(
    subscription &&
    !isSuspended &&
    !isExpired &&
    (isActive || isTrialing || isCanceledActive || inGracePeriod)
  );

  // Plan Details
  const planName =
    hasSubscription
      ? subscription?.planSnapshot?.name ||
      subscription?.plan?.name ||
      "Creator Membership"
      : "No active plan";

  const billingCycle = subscription?.billingCycle
    ? subscription.billingCycle.charAt(0).toUpperCase() + subscription.billingCycle.slice(1)
    : "None";

  const isTrialCycle = subscription?.billingCycle === "trial" || subscription?.status === "trialing";
  const trialBucket = Array.isArray(subscription?.creditBalance?.buckets)
    ? subscription.creditBalance.buckets.find((b) => b.allocationType === "trial")
    : null;

  // Credit Allowances & Usage from Backend Models
  const monthlyCreditLimit = isTrialCycle
    ? (trialBucket?.grantedCredits ??
      subscription?.quotaState?.monthlyCreditsAllocated ??
      0)
    : (subscription?.planSnapshot?.monthlyApplicationCredits ||
      subscription?.quotaState?.monthlyCreditsAllocated ||
      subscription?.plan?.monthlyApplicationCredits ||
      0);

  // The backend's bucket-aware aggregate is authoritative. A missing balance must
  // not be reconstructed from this month's allowance because credits can span buckets.
  const remainingCredits = Number.isFinite(Number(subscription?.creditBalance?.currentBalance))
    ? Number(subscription.creditBalance.currentBalance)
    : 0;

  // Status Badge Rendering
  const renderStatusBadge = () => {
    if (isSuspended) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF1F2] dark:bg-[#2A1215] text-[#E11D48] dark:text-[#FB7185] border border-[#FECDD3] dark:border-[#4A1D24]">
          Suspended
        </span>
      );
    }
    if (isTrialing) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] dark:bg-[#064E3B]/30 text-[#059669] dark:text-[#34D399] border border-[#A7F3D0] dark:border-[#065F46]">
          Free Trial
        </span>
      );
    }
    if (isActive) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#ECFDF5] dark:bg-[#064E3B]/30 text-[#059669] dark:text-[#34D399] border border-[#A7F3D0] dark:border-[#065F46]">
          Active Plan
        </span>
      );
    }
    if (isPastDue) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#FFFBEB] dark:bg-[#451A03]/30 text-[#D97706] dark:text-[#FBBF24] border border-[#FDE68A] dark:border-[#78350F]">
          {inGracePeriod ? "Payment Past Due" : "Grace Period Expired"}
        </span>
      );
    }
    if (isCanceled) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF7ED] dark:bg-[#431407]/30 text-[#EA580C] dark:text-[#FB923C] border border-[#FED7AA] dark:border-[#7C2D12]">
          {isCanceledActive ? "Cancels at Period End" : "Canceled"}
        </span>
      );
    }
    if (isExpired) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border border-rose-100 dark:border-rose-900">
          Expired
        </span>
      );
    }
    if (!subscription) {
      return (
        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#FFF5F8] dark:bg-[#2A171E] text-[#FF2D6C] dark:text-[#FF6B9D] border border-[#FFE4ED] dark:border-[#421D2A]">
          No active plan
        </span>
      );
    }
    return (
      <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#F3F4F6] dark:bg-[#262626] text-[#374151] dark:text-[#D4D4D4] border border-[#E5E7EB] dark:border-[#404040]">
        {subscription?.status || "Inactive"}
      </span>
    );
  };

  return (
    <div className="min-h-screen bg-[#FFF7F8] dark:bg-[#111111] text-[#111111] dark:text-white flex flex-col font-sans transition-colors duration-200">
      {/* Sidebar */}
      <CreatorSidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      {/* Main Container Offset by Desktop Sidebar */}
      <div className="flex-1 lg:ml-64 flex flex-col min-w-0">
        {/* Header */}
        <CreatorHeader setMobileOpen={setMobileOpen} />

        {/* Main Content Area */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-7xl w-full mx-auto">
          {/* Top Title Banner */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#FF2D6C]">
                MEMBERSHIP & CREDITS
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#111111] dark:text-white mt-1">
                Subscription & Credits
              </h1>
              <p className="text-xs sm:text-sm text-[#6B7280] dark:text-[#9CA3AF] mt-1.5">
                Manage your creator plan, application credits, and billing validity.
              </p>
            </div>

            <Link
              href="/creator/subscription/plans"
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#000000] text-white dark:bg-[#1E1E22] dark:border dark:border-[#333338] text-sm font-semibold hover:bg-neutral-900 dark:hover:bg-[#28282E] active:scale-[0.99] transition-all cursor-pointer self-start sm:self-center shrink-0 w-full sm:w-auto"
            >
              <CrownIcon className="w-4 h-4 text-[#FF2D6C]" />
              <span>{hasSubscription ? "Manage Plan" : "Upgrade Plan"}</span>
            </Link>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="p-4 rounded-xl bg-[#FFF1F2] dark:bg-[#2A1215] border border-[#FECDD3] dark:border-[#4A1D24] text-xs text-[#E11D48] dark:text-[#FB7185] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <AlertIcon className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
              <button
                type="button"
                onClick={handleRetry}
                className="inline-flex items-center gap-1 font-semibold underline hover:no-underline cursor-pointer"
              >
                <RefreshIcon className="w-3.5 h-3.5" />
                <span>Retry</span>
              </button>
            </div>
          )}

          {/* Suspended Notice Banner */}
          {isSuspended && (
            <div className="p-4 rounded-2xl bg-[#FFF1F2] dark:bg-[#2A1215] border border-[#FECDD3] dark:border-[#4A1D24] flex items-start gap-3 text-xs">
              <AlertIcon className="w-5 h-5 text-[#E11D48] dark:text-[#FB7185] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-[#9F1239] dark:text-[#FB7185]">
                  Subscription Suspended
                </span>
                <p className="text-[#BE123C] dark:text-[#FDA4AF] mt-0.5">
                  Your Creator subscription has been suspended by platform administration. Campaign applications and credit spending are currently paused.
                </p>
              </div>
            </div>
          )}

          {/* Past Due Warning Banner */}
          {isPastDue && inGracePeriod && (
            <div className="p-4 rounded-2xl bg-[#FFFBEB] dark:bg-[#261A0E] border border-[#FDE68A] dark:border-[#452B14] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-3">
                <AlertIcon className="w-5 h-5 text-[#D97706] dark:text-[#FBBF24] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-[#92400E] dark:text-[#FBBF24]">
                    Payment Past Due — Grace Period Active
                  </span>
                  <p className="text-[#B45309] dark:text-[#FCD34D] mt-0.5">
                    Your renewal payment was unsuccessful. You are currently in a grace period ending on{" "}
                    <strong>{formatDate(subscription?.gracePeriodEnd)}</strong>. Please resolve payment to prevent credit expiration.
                  </p>
                </div>
              </div>
              <Link
                href="/creator/subscription/plans"
                className="px-4 py-2 rounded-xl bg-[#D97706] hover:bg-[#B45309] text-white font-semibold text-center whitespace-nowrap transition-colors"
              >
                Resolve Payment ↗
              </Link>
            </div>
          )}

          {/* Past Due Grace Period Expired Banner */}
          {isPastDue && !inGracePeriod && (
            <div className="p-4 rounded-2xl bg-[#FFF1F2] dark:bg-[#2A1215] border border-[#FECDD3] dark:border-[#4A1D24] flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="flex items-start gap-3">
                <AlertIcon className="w-5 h-5 text-[#E11D48] dark:text-[#FB7185] shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold text-[#9F1239] dark:text-[#FB7185]">
                    Subscription Grace Period Expired
                  </span>
                  <p className="text-[#BE123C] dark:text-[#FDA4AF] mt-0.5">
                    Your renewal grace period has expired. Application access is disabled until payment is resolved.
                  </p>
                </div>
              </div>
              <Link
                href="/creator/subscription/plans"
                className="px-4 py-2 rounded-xl bg-[#E11D48] hover:bg-[#BE123C] text-white font-semibold text-center whitespace-nowrap transition-colors"
              >
                Resolve Payment ↗
              </Link>
            </div>
          )}

          {/* Cancellation Notice Banner */}
          {isCanceled && isCanceledActive && (
            <div className="p-4 rounded-2xl bg-[#FFF7ED] dark:bg-[#26170E] border border-[#FED7AA] dark:border-[#4A2614] flex items-start gap-3 text-xs">
              <AlertIcon className="w-5 h-5 text-[#EA580C] dark:text-[#FB923C] shrink-0 mt-0.5" />
              <div>
                <span className="font-bold text-[#9A3412] dark:text-[#FB923C]">
                  Plan Scheduled for Cancellation
                </span>
                <p className="text-[#C2410C] dark:text-[#FDBA74] mt-0.5">
                  Your plan will not auto-renew and will expire on <strong>{formatDate(subscription?.currentPeriodEnd)}</strong>.
                  You retain full access to apply for campaigns with your remaining credits until the period ends.
                </p>
              </div>
            </div>
          )}

          {/* LOADING STATE */}
          {loading ? (
            <div className="space-y-6 sm:space-y-8">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 animate-pulse">
                <div className="h-80 bg-white dark:bg-surface rounded-3xl border border-border-theme shadow-sm" />
                <div className="h-80 bg-white dark:bg-surface rounded-3xl border border-border-theme shadow-sm" />
              </div>
              <div className="h-64 bg-surface rounded-2xl border border-border-theme animate-pulse" />
            </div>
          ) : (
            <>
              {/* SUBSCRIPTION AND APPLICATION CREDIT SUMMARY */}
              {!error && (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <section className="rounded-3xl bg-white dark:bg-surface border border-slate-100 dark:border-border-theme p-6 sm:p-8 shadow-md shadow-slate-200/40">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-violet-50 dark:bg-violet-950/30 text-black"><LayersIcon className="h-7 w-7" /></span><h2 className="text-lg sm:text-xl font-bold text-foreground">Current Subscription</h2></div>
                      {renderStatusBadge()}
                    </div>
                    <div className="mt-4 pb-4 border-b border-slate-100 dark:border-border-theme flex items-center justify-between gap-3">
                      <h3 className="text-3xl sm:text-4xl font-serif font-bold text-foreground">{planName}</h3><CrownIcon className="h-12 w-12 text-black/10 shrink-0" />
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed mt-3">
                      {isSuspended
                        ? "Subscription suspended by platform administration."
                        : hasSubscription
                          ? isCanceled
                            ? "Plan canceled; retains application access until period end."
                            : isPastDue
                              ? "Grace period active; resolve payment to keep benefits."
                              : `Enrolled in ${billingCycle.toLowerCase()} membership.`
                          : "No active Creator subscription is currently available."}
                    </p>
                    <dl className="grid grid-cols-2 text-sm">
                      <div className="min-h-20 flex items-center gap-3 border-b border-slate-100 dark:border-border-theme px-2 py-4"><CalendarIcon className="h-7 w-7 shrink-0 text-black" /><div><dt className="text-text-secondary">Subscription Type</dt><dd className="font-bold text-base mt-1">{!hasSubscription ? "None" : isTrialCycle ? "Free Trial" : billingCycle}</dd></div></div>
                      <div className="min-h-20 flex items-center gap-3 border-b border-l border-slate-100 dark:border-border-theme px-3 py-4"><CoinStackIcon className="h-7 w-7 shrink-0 text-black" /><div><dt className="text-text-secondary">Plan Amount</dt><dd className="font-bold text-base mt-1">{subscription && hasSubscription ? (subscription?.planSnapshot?.currency || subscription?.plan?.currency || "INR") + " " + Number(subscription?.planSnapshot?.price ?? subscription?.plan?.price ?? 0).toLocaleString() : "–"}</dd></div></div>
                      <div className="min-h-20 flex items-center gap-3 px-2 pt-4"><CalendarIcon className="h-7 w-7 shrink-0 text-black" /><div><dt className="text-text-secondary">Start Date</dt><dd className="font-bold text-base mt-1">{hasSubscription
                        ? formatDate(subscription?.trialStartDate || subscription?.currentPeriodStart)
                        : "–"}</dd></div></div>
                      <div className="min-h-20 flex items-center gap-3 border-l border-slate-100 dark:border-border-theme px-3 pt-4"><CalendarIcon className="h-7 w-7 shrink-0 text-black" /><div><dt className="text-text-secondary">Expiry / Renewal</dt><dd className="font-bold text-base mt-1">{hasSubscription
                        ? formatDate(
                          isTrialCycle
                            ? (subscription?.trialEndDate || subscription?.currentPeriodEnd)
                            : subscription?.currentPeriodEnd
                        )
                        : "–"}</dd></div></div>
                    </dl>
                  </section>
                  <section className="rounded-3xl bg-white dark:bg-surface border border-slate-100 dark:border-border-theme p-6 sm:p-8 shadow-md shadow-slate-200/40">
                    <div className="flex items-center gap-4"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-sky-50 dark:bg-sky-950/30 text-black"><BoltIcon className="h-7 w-7" /></span><h2 className="text-lg sm:text-xl font-bold text-foreground">Application Credit Balance</h2></div>
                    <p className="text-4xl sm:text-5xl font-serif font-bold mt-4">{remainingCredits} <span className="text-base sm:text-lg font-sans font-semibold text-text-secondary">Available Credits</span></p>
                    <dl className="grid grid-cols-2 mt-7 text-sm rounded-2xl border border-slate-100 dark:border-border-theme p-4 sm:p-5">
                      <div className="flex items-center gap-3 border-r border-slate-200 dark:border-border-theme pr-3"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 text-[#00A84F]"><CreditArrowIcon direction="down" className="h-8 w-8" /></span><div><dt className="text-text-secondary">Total Issued</dt><dd className="font-bold text-xl mt-1">{subscription?.creditBalance?.lifetimeIssued ?? 0}</dd></div></div>
                      <div className="flex items-center gap-3 pl-4 sm:pl-6"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-rose-50 dark:bg-rose-950/30 text-[#F20D3A]"><CreditArrowIcon direction="up" className="h-8 w-8" /></span><div><dt className="text-text-secondary">Used</dt><dd className="font-bold text-xl mt-1">{subscription?.creditBalance?.lifetimeConsumed ?? 0}</dd></div></div>
                    </dl>
                    <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
                      <span>Monthly Allowance: <strong className="text-foreground">{hasSubscription ? monthlyCreditLimit : 0} {subscription?.billingCycle === "yearly" ? "Total Yearly Credits" : "Credits / Month"}</strong></span>
                      <span>{hasSubscription ? `${daysLeft} Days Remaining` : "No active cycle"}</span>
                    </div>
                    <p className="text-xs text-text-secondary leading-relaxed mt-2">
                      {isSuspended
                        ? "Credits are locked while subscription is suspended."
                        : hasSubscription
                          ? "Each campaign application consumes exactly 1 credit."
                          : "Paid plans include monthly application credits."}
                    </p>
                  </section>
                </div>
              )}
            </>
          )}

          {/* UPCOMING QUEUED PLANS */}
          {(subscription?.queuedSubscriptions || []).filter((q) => q.status === "queued").length > 0 && (
            <section className="rounded-3xl bg-white dark:bg-surface border border-slate-200 dark:border-border-theme p-6 shadow-xs space-y-4">
              <div>
                <h2 className="text-base font-semibold text-foreground">Upcoming Queued Plans</h2>
                <p className="text-xs text-text-secondary mt-0.5">Prepaid plans scheduled to activate automatically after your current cycle ends.</p>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {subscription.queuedSubscriptions
                  .filter((q) => q.status === "queued")
                  .map((q) => (
                    <div key={q._id || q.paymentId} className="p-4 rounded-2xl bg-slate-50 dark:bg-surface-muted border border-slate-200 dark:border-border-theme flex items-center justify-between gap-4">
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-foreground">{q.planSnapshot?.name || "Queued Plan"}</p>
                        <p className="text-xs text-text-secondary capitalize">{q.billingCycle} • {new Date(q.scheduledStartDate).toLocaleDateString("en-GB")} – {new Date(q.scheduledEndDate).toLocaleDateString("en-GB")}</p>
                      </div>
                      <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 capitalize">{q.status}</span>
                    </div>
                  ))}
              </div>
            </section>
          )}

          {/* PAYMENT HISTORY */}
          <div className="p-6 sm:p-8 rounded-2xl bg-surface border border-border-theme shadow-xs space-y-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold text-foreground">Payment History</h2>
                <p className="text-xs text-text-secondary mt-0.5">Your Creator subscription invoices and Razorpay transactions.</p>
              </div>
            </div>
            {paymentsLoading ? (
              <p className="text-xs text-text-secondary py-6 text-center">Loading payment history...</p>
            ) : paymentsError ? (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
                <span>{paymentsError}</span>
                <button type="button" onClick={() => setReloadTrigger((p) => p + 1)} className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer">Retry</button>
              </div>
            ) : payments.length === 0 ? (
              <p className="text-xs text-text-secondary py-6 text-center">No subscription payments recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border-theme text-text-secondary">
                      <th className="py-2.5 pr-4 font-semibold">Plan</th>
                      <th className="py-2.5 pr-4 font-semibold">Amount</th>
                      <th className="py-2.5 pr-4 font-semibold">Cycle</th>
                      <th className="py-2.5 pr-4 font-semibold">Status</th>
                      <th className="py-2.5 pr-4 font-semibold">Payment ID</th>
                      <th className="py-2.5 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-theme/60">
                    {payments.map((pay) => (
                      <tr key={pay._id}>
                        <td className="py-3 pr-4 font-semibold text-foreground">{pay.plan?.name || "Creator Plan"}</td>
                        <td className="py-3 pr-4 font-semibold text-foreground">{pay.currency || "INR"} {Number(pay.amount || 0).toLocaleString()}</td>
                        <td className="py-3 pr-4 capitalize text-text-secondary">{pay.billingCycle || "—"}</td>
                        <td className="py-3 pr-4">
                          <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize bg-surface-muted text-foreground">{pay.checkoutResolution === "local_timeout" ? "manual reconciliation required" : pay.status}</span>
                        </td>
                        <td className="py-3 pr-4 font-mono text-[11px] text-text-secondary">{pay.razorpayPaymentId || "—"}</td>
                        <td className="py-3 text-text-secondary">{formatDate(pay.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {paymentsPagination.totalPages > 1 && (
                  <div className="flex items-center justify-between pt-4 border-t border-border-theme text-xs">
                    <span className="text-text-secondary">Page {paymentsPagination.page} of {paymentsPagination.totalPages}</span>
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={paymentsPage <= 1} onClick={() => setPaymentsPage((p) => Math.max(1, p - 1))} className="px-3 py-1 rounded-lg border border-border-theme disabled:opacity-40 cursor-pointer">Previous</button>
                      <button type="button" disabled={paymentsPage >= paymentsPagination.totalPages} onClick={() => setPaymentsPage((p) => p + 1)} className="px-3 py-1 rounded-lg border border-border-theme disabled:opacity-40 cursor-pointer">Next</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
          {payments.some((payment) => payment.checkoutAttempts?.length) && (
            <div className="p-5 rounded-2xl bg-surface border border-border-theme shadow-xs space-y-3">
              <h3 className="text-sm font-semibold text-foreground">Checkout Attempts</h3>
              {payments.flatMap((payment) => (payment.checkoutAttempts || []).map((attempt) => ({ payment, attempt }))).map(({ payment, attempt }) => (
                <div key={attempt.attemptId} className="flex flex-wrap justify-between gap-2 border-b border-border-theme/60 py-2 text-xs text-text-secondary">
                  <span>{payment.plan?.name || "Creator plan"} · {payment.billingCycle} · {payment.currency || "INR"} {Number(payment.amount || 0).toLocaleString()} · {payment.razorpayOrderId}</span>
                  <span>Attempt {attempt.attemptNumber}: {attempt.outcome.replaceAll("_", " ")} · {formatDate(attempt.initiatedAt)}{attempt.failureDescription ? ` · ${attempt.failureDescription}` : ""}</span>
                </div>
              ))}
            </div>
          )}

          {/* APPLICATION CREDIT LEDGER */}
          <div className="p-6 sm:p-8 rounded-2xl bg-surface border border-border-theme shadow-xs space-y-5">
            <div>
              <h2 className="text-base font-semibold text-foreground">Application Credit Ledger</h2>
              <p className="text-xs text-text-secondary mt-0.5">Complete history of credit grants, campaign applications, adjustments, and expiries.</p>
            </div>
            {txLoading ? (
              <p className="text-xs text-text-secondary py-6 text-center">Loading credit ledger...</p>
            ) : txError ? (
              <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between gap-3">
                <span>{txError}</span>
                <button type="button" onClick={() => setReloadTrigger((p) => p + 1)} className="px-3 py-1 rounded-lg bg-rose-600 text-white font-semibold cursor-pointer">Retry</button>
              </div>
            ) : transactions.length === 0 ? (
              <p className="text-xs text-text-secondary py-6 text-center">No credit transactions recorded yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border-theme text-text-secondary">
                      <th className="py-2.5 pr-4 font-semibold">Type</th>
                      <th className="py-2.5 pr-4 font-semibold">Credits</th>
                      <th className="py-2.5 pr-4 font-semibold">Balance After</th>
                      <th className="py-2.5 pr-4 font-semibold">Reason</th>
                      <th className="py-2.5 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-theme/60">
                    {transactions.map((tx) => (
                      <tr key={tx._id}>
                        <td className="py-3 pr-4 font-semibold capitalize text-foreground">{String(tx.type || "").replace(/_/g, " ")}</td>
                        <td className={`py-3 pr-4 font-bold ${tx.amount > 0 ? "text-emerald-600" : "text-rose-600"}`}>{tx.amount > 0 ? `+${tx.amount}` : tx.amount}</td>
                        <td className="py-3 pr-4 font-semibold text-foreground">{tx.balanceAfter ?? "—"}</td>
                        <td className="py-3 pr-4 text-text-secondary">{tx.reason || "—"}</td>
                        <td className="py-3 text-text-secondary">{formatDate(tx.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {txPagination.totalPages > 1 && (
                  <div className="flex items-center justify-between pt-4 border-t border-border-theme text-xs">
                    <span className="text-text-secondary">Page {txPagination.page} of {txPagination.totalPages}</span>
                    <div className="flex items-center gap-2">
                      <button type="button" disabled={txPage <= 1} onClick={() => setTxPage((p) => Math.max(1, p - 1))} className="px-3 py-1 rounded-lg border border-border-theme disabled:opacity-40 cursor-pointer">Previous</button>
                      <button type="button" disabled={txPage >= txPagination.totalPages} onClick={() => setTxPage((p) => p + 1)} className="px-3 py-1 rounded-lg border border-border-theme disabled:opacity-40 cursor-pointer">Next</button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
