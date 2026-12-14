"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import axiosInstance from "@/lib/axios";
import BrandSidebar from "@/components/brand/dashboard/BrandSidebar";
import BrandHeader from "@/components/brand/dashboard/BrandHeader";

const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (typeof window !== "undefined" && window.Razorpay) {
      resolve(true);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
};

export default function BrandPlansCheckout() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const membershipRequired = searchParams.get("membershipRequired") === "true";

  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [plans, setPlans] = useState([]);
  const [trialConfig, setTrialConfig] = useState(null);
  const [billingCycle, setBillingCycle] = useState("monthly"); // "monthly" | "yearly"
  const [currentSubscription, setCurrentSubscription] = useState(null);
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [checkoutLoading, setCheckoutLoading] = useState(false);
  const [error, setError] = useState(null);
  const [checkoutNotice, setCheckoutNotice] = useState(null);
  const [successData, setSuccessData] = useState(null);
  const [activatingTrial, setActivatingTrial] = useState(false);
  const [refreshingTrialStatus, setRefreshingTrialStatus] = useState(false);

  const refreshTrialStatus = async () => {
    setRefreshingTrialStatus(true);
    try {
      const response = await axiosInstance.get("/subscriptions/brand/trial-config");
      if (response.data?.success) setTrialConfig(response.data.data);
    } catch (refreshError) {
      console.error("Failed to refresh Brand trial eligibility:", refreshError);
    } finally {
      setRefreshingTrialStatus(false);
    }
  };

  // Fetch available plans & current subscription
  useEffect(() => {
    let isMounted = true;
    const fetchData = async () => {
      try {
        setLoading(true);
        const [plansRes, subRes, trialRes] = await Promise.allSettled([
          axiosInstance.get("/subscriptions/plans?role=brand"),
          axiosInstance.get("/subscriptions/current"),
          axiosInstance.get("/subscriptions/brand/trial-config"),
        ]);

        if (plansRes.status === "fulfilled" && plansRes.value.data?.success && isMounted) {
          setPlans(plansRes.value.data.data || []);
        }
        if (subRes.status === "fulfilled" && subRes.value.data?.success && isMounted) {
          setCurrentSubscription(subRes.value.data.data);
        }
        if (trialRes.status === "fulfilled" && trialRes.value.data?.success && isMounted) {
          setTrialConfig(trialRes.value.data.data);
        }
      } catch (err) {
        console.error("Failed to load plans:", err);
        if (isMounted) setError("Failed to load available subscription plans.");
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleActivateTrial = async () => {
    setActivatingTrial(true);
    setError(null);
    try {
      const response = await axiosInstance.post("/subscriptions/brand/trial");
      if (response.data?.success !== true) throw new Error(response.data?.message || "Unable to activate the Brand trial.");
      setSuccessData({ plan: response.data.data?.subscription?.planSnapshot?.name || trialConfig?.title || "Free Trial", billingCycle: "trial", isTrial: true });
    } catch (activationError) {
      setError(activationError.response?.data?.message || activationError.message || "Unable to activate the Brand trial.");
      try {
        const refreshed = await axiosInstance.get("/subscriptions/brand/trial-config");
        if (refreshed.data?.success) setTrialConfig(refreshed.data.data);
      } catch { /* Keep the last verified trial configuration. */ }
    } finally {
      setActivatingTrial(false);
    }
  };

  const handleSubscribe = async (plan, resumeOrderId = null) => {
    setSelectedPlan(plan);
    setCheckoutLoading(true);
    setError(null);
    setCheckoutNotice(null);

    const isLoaded = await loadRazorpayScript();
    if (!isLoaded) {
      setError("Razorpay SDK failed to load. Please check your internet connection.");
      setCheckoutLoading(false);
      return;
    }

    try {
      // 1. Create Order on Backend
      const orderRes = await axiosInstance.post("/subscriptions/payment/order", {
        planId: plan._id,
        billingCycle,
        ...(resumeOrderId ? { resumeOrderId } : {}),
      });

      if (!orderRes.data?.success || !orderRes.data?.data) {
        throw new Error(orderRes.data?.message || "Order creation failed");
      }

      let orderData = orderRes.data.data;
      if (orderData.requiresResumeConfirmation) {
        const original = orderData.plan || {};
        const accepted = window.confirm(
          `You selected ${plan.name} ${billingCycle}, but your existing payable order is for ${original.name || "Brand plan"} ${original.billingCycle} at ${original.currency || "INR"} ${original.amount}. Continue the existing ${original.billingCycle} order ${orderData.orderId}? No yearly order will be created until this payment reaches a verified terminal state.`
        );
        if (!accepted) {
          setCheckoutLoading(false);
          return;
        }
        return await handleSubscribe(plan, orderData.orderId);
      }
      if (orderData.resumedExistingOrder) {
        setCheckoutNotice(`Resuming the original ${orderData.plan?.name || "Brand"} ${orderData.plan?.billingCycle || billingCycle} order for ${orderData.plan?.currency || orderData.currency} ${orderData.plan?.amount}. Reference: ${orderData.orderId}.`);
      }

      const attemptRes = await axiosInstance.post("/subscriptions/payment/attempt", {
        orderId: orderData.orderId,
        event: "initiated",
      });
      const checkoutAttemptId = attemptRes.data?.data?.attemptId;
      if (!checkoutAttemptId) throw new Error("Could not record this checkout attempt. Retry in a moment; your payment order is unchanged.");
      await axiosInstance.post("/subscriptions/payment/attempt", {
        orderId: orderData.orderId,
        attemptId: checkoutAttemptId,
        event: "opened",
      });
      let gatewayPaymentFailed = false;

      // 2. Open Razorpay Checkout Modal
      const options = {
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || "INR",
        name: "CreatorLink",
        description: `${orderData.plan?.name || plan.name} (${(orderData.plan?.billingCycle || billingCycle).toUpperCase()}) Subscription`,
        order_id: orderData.orderId,
        prefill: {
          name: orderData.brand?.name || "",
          email: orderData.brand?.email || "",
        },
        theme: {
          color: "#000000",
        },
        handler: async (response) => {
          try {
            setCheckoutLoading(true);
            // 3. Verify Payment Signature on Backend
            const verifyRes = await axiosInstance.post("/subscriptions/payment/verify", {
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });

            if (verifyRes.data?.success) {
              setSuccessData({
                plan: orderData.plan?.name || plan.name,
                billingCycle: orderData.plan?.billingCycle || billingCycle,
                paymentId: response.razorpay_payment_id,
              });
              void refreshTrialStatus();
            }
          } catch (verifyErr) {
            console.error("Verification failed:", verifyErr);
            setError(verifyErr.response?.data?.message || "Payment verification failed. Please contact support.");
            setCheckoutNotice("Payment verification is pending. Check your subscription status before retrying.");
            void axiosInstance.post("/subscriptions/payment/attempt", {
              orderId: orderData.orderId,
              attemptId: checkoutAttemptId,
              event: "verification_pending",
              failureCode: verifyErr.response?.status ? `HTTP_${verifyErr.response.status}` : "NETWORK_ERROR",
            }).catch(() => {});
            void refreshTrialStatus();
          } finally {
            setCheckoutLoading(false);
          }
        },
        modal: {
          ondismiss: () => {
            setCheckoutLoading(false);
            if (!gatewayPaymentFailed) {
              void axiosInstance.post("/subscriptions/payment/attempt", {
                orderId: orderData.orderId,
                attemptId: checkoutAttemptId,
                event: "user_closed",
              }).catch(() => {});
            }
            setCheckoutNotice("Payment was not completed. Your subscription has not been activated. You can retry your payment.");
            void refreshTrialStatus();
          },
        },
      };

      const razorpay = new window.Razorpay(options);
      razorpay.on("payment.failed", (event) => {
        gatewayPaymentFailed = true;
        const gatewayError = event?.error || {};
        void axiosInstance.post("/subscriptions/payment/attempt", {
          orderId: orderData.orderId,
          attemptId: checkoutAttemptId,
          event: "payment_failed",
          failureCode: gatewayError.code,
          gatewayPaymentId: gatewayError.metadata?.payment_id,
        }).catch(() => {});
        setCheckoutLoading(false);
        setCheckoutNotice("Payment was not completed. Your subscription has not been activated. You can retry your payment.");
      });
      razorpay.open();
    } catch (err) {
      console.error("Subscription checkout error:", err);
      setError(err.response?.data?.message || err.message || "Failed to initialize checkout.");
      if (err.config?.url?.includes("/payment/verify")) {
        setCheckoutNotice("Payment verification is pending. Check your subscription status before retrying.");
      }
      setCheckoutLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <BrandSidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      <div className="flex-1 lg:ml-64 flex flex-col min-w-0">
        <BrandHeader setMobileOpen={setMobileOpen} />

        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-8 space-y-8 max-w-6xl w-full mx-auto">
          {/* Header */}
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="font-bold text-[11px] tracking-wider uppercase text-purple-600 dark:text-purple-400">
              BRAND MEMBERSHIP
            </span>
            <h1 className="font-serif font-semibold text-3xl sm:text-4xl text-foreground tracking-wide">
              Scale Your Influencer Partnerships
            </h1>
            <p className="text-xs sm:text-sm text-text-secondary leading-relaxed">
              Unlock verified creator contact details, launch multi-channel campaigns, and streamline collaboration workflows.
            </p>

            {/* Billing Cycle Switcher */}
            <div className="pt-4 flex items-center justify-center">
              <div className="inline-flex items-center p-1 rounded-xl bg-surface border border-border-theme shadow-xs">
                <button
                  type="button"
                  onClick={() => setBillingCycle("monthly")}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer ${billingCycle === "monthly"
                      ? "bg-black dark:bg-white text-white dark:text-black shadow-xs"
                      : "text-text-secondary hover:text-foreground"
                    }`}
                >
                  Monthly Billing
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle("yearly")}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 ${billingCycle === "yearly"
                      ? "bg-black dark:bg-white text-white dark:text-black shadow-xs"
                      : "text-text-secondary hover:text-foreground"
                    }`}
                >
                  <span>Yearly Billing</span>
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500 text-white">
                    Save ~17%
                  </span>
                </button>
              </div>
            </div>
          </div>
          {/* Membership Required Notice */}
          {membershipRequired && (
            <div className="p-4 sm:p-5 rounded-2xl bg-purple-50 dark:bg-purple-950/30 border border-purple-200 dark:border-purple-800 flex items-start justify-between gap-4">
              <div className="space-y-1">
                <h2 className="text-sm font-bold text-purple-700 dark:text-purple-300">
                  Brand Membership Required
                </h2>
                <p className="text-xs sm:text-sm text-foreground">
                  An active Brand membership is required to access your Dashboard, Campaigns, Creator Discovery and other Brand features.
                </p>
                <p className="text-xs text-text-secondary">
                  Choose a membership plan or activate your eligible free trial to continue.
                </p>
              </div>

              <button
                type="button"
                onClick={() => router.replace("/brand/subscription/plans", { scroll: false })}
                className="text-xs text-text-secondary hover:text-foreground cursor-pointer shrink-0"
                aria-label="Dismiss membership notice"
              >
                ✕
              </button>
            </div>
          )}
          {checkoutNotice && (
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-200 max-w-2xl mx-auto text-center" role="status">
              {checkoutNotice}
            </div>
          )}
          {error && (
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-xs text-rose-700 dark:text-rose-300 max-w-2xl mx-auto text-center">
              {error}
            </div>
          )}

          {/* Success Modal */}
          {successData && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
              <div className="bg-surface border border-border-theme rounded-2xl max-w-md w-full p-4 sm:p-6 shadow-2xl text-center space-y-4 max-h-[90vh] overflow-y-auto">
                <div className="w-14 h-14 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto text-2xl font-bold">
                  ✓
                </div>
                <h3 className="text-lg font-bold text-foreground">{successData.isTrial ? "Free Trial Activated!" : "Subscription Activated!"}</h3>
                <p className="text-xs text-text-secondary leading-relaxed">
                  {successData.isTrial ? "Your one-time Brand trial is active: " : "You have successfully subscribed to "}<strong className="text-foreground">{successData.plan}</strong>{successData.isTrial ? "." : ` (${successData.billingCycle}).`}
                  Your Brand credits and campaign capabilities are now active.
                </p>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => router.push("/brand/subscription")}
                    className="w-full py-2.5 rounded-xl bg-black dark:bg-white text-white dark:text-black text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer shadow-xs"
                  >
                    Go to Subscription Dashboard →
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Pricing Cards */}
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 animate-pulse">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-96 rounded-2xl bg-surface border border-border-theme"></div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6 items-stretch">
              {trialConfig && (
                <div className="relative p-6 rounded-2xl bg-surface border border-border-theme hover:border-purple-500/50 hover:shadow-md transition-all flex flex-col justify-between shadow-xs">
                  <span className="absolute -top-3 left-6 px-3 py-0.5 rounded-full text-[10px] font-bold bg-purple-600 text-white uppercase tracking-wider shadow-xs">FREE TRIAL</span>
                  <div className="space-y-4">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-serif font-bold text-xl text-foreground">{trialConfig.title}</h3>
                        {trialConfig.isEnabled === false && <span className="text-[10px] font-bold uppercase text-rose-600">Unavailable</span>}
                      </div>
                      <p className="text-xs text-text-secondary mt-1 min-h-[32px]">{trialConfig.description}</p>
                    </div>
                    <div className="pt-2 pb-3 border-b border-border-theme">
                      <div className="flex items-baseline gap-1"><span className="text-3xl font-bold font-serif text-foreground">{trialConfig.currency} {Number(trialConfig.price).toLocaleString()}</span><span className="text-xs text-text-secondary">/ {trialConfig.durationDays} days</span></div>
                      <span className="text-[11px] text-text-secondary block mt-1">{trialConfig.credits} Brand credits · One-time offer</span>
                    </div>
                    <ul className="space-y-2.5 text-xs text-foreground pt-1">
                      {[`${trialConfig.credits} Brand credits`, `${trialConfig.durationDays}-day access`, trialConfig.feature1, trialConfig.feature2, trialConfig.feature3].filter(Boolean).map((feature, index) => (
                        <li key={`${index}-${feature}`} className="flex items-start gap-2"><span className="text-emerald-500 font-bold">✓</span><span>{feature}</span></li>
                      ))}
                    </ul>
                  </div>
                  <div className="pt-6">
                    <button type="button" onClick={handleActivateTrial} disabled={activatingTrial || !trialConfig.eligible || trialConfig.isTrialActive} className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-purple-600 text-white hover:bg-purple-700 transition-all shadow-xs disabled:opacity-50 disabled:cursor-not-allowed">
                      {activatingTrial ? "Activating Trial..." : trialConfig.isTrialActive ? "Free Trial Active" : trialConfig.eligible ? "Start Free Trial" : trialConfig.hasUsedBrandTrial ? "Free Trial Already Used" : "Free Trial Unavailable"}
                    </button>
                    {!trialConfig.eligible && trialConfig.reason && <div className="mt-2 text-center">
                      <p className="text-[11px] text-text-secondary">{trialConfig.reason}</p>
                      <button type="button" onClick={refreshTrialStatus} disabled={refreshingTrialStatus} className="text-[11px] font-semibold text-purple-600 hover:underline mt-1 disabled:opacity-50">
                        {refreshingTrialStatus ? "Checking payment status..." : "Refresh eligibility"}
                      </button>
                    </div>}
                  </div>
                </div>
              )}
              {plans.map((plan) => {
                const price = billingCycle === "yearly" ? plan.priceYearly : plan.priceMonthly;
                const isCurrentPlan = currentSubscription?.planSnapshot?.slug === plan.slug && currentSubscription?.status === "active" && currentSubscription?.billingCycle === billingCycle;

                return (
                  <div
                    key={plan._id}
                    className={`p-6 rounded-2xl bg-surface border flex flex-col justify-between transition-all relative ${isCurrentPlan
                        ? "border-purple-500 shadow-md ring-2 ring-purple-500/20"
                        : "border-border-theme shadow-xs hover:shadow-md"
                      }`}
                  >
                    {isCurrentPlan && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-600 text-white">
                        Active Plan
                      </span>
                    )}

                    <div className="space-y-4">
                      <div>
                        <h3 className="font-serif font-bold text-xl text-foreground">{plan.name}</h3>
                        <p className="text-xs text-text-secondary mt-1 min-h-[32px]">{plan.description}</p>
                      </div>

                      <div className="pt-2 pb-1 border-b border-border-theme">
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-bold font-serif text-foreground">
                            {plan.currency} {price.toLocaleString()}
                          </span>
                          <span className="text-xs text-text-secondary">
                            / {billingCycle === "yearly" ? "year" : "month"}
                          </span>
                        </div>
                        <span className="text-[11px] text-text-secondary block mt-0.5">
                          {plan.monthlyCredits ?? 0} Brand credits {billingCycle === "yearly" ? "per month, billed yearly" : "per month"}
                        </span>
                      </div>

                      {/* Features List */}
                      <ul className="space-y-2.5 text-xs text-foreground pt-1">
                        <li className="flex items-center gap-2">
                          <span className="text-emerald-500 font-bold">✓</span>
                          <span><strong>{(plan.monthlyCredits ?? 0) * (billingCycle === "yearly" ? 12 : 1)}</strong> Brand credits granted upfront</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="text-emerald-500 font-bold">✓</span>
                          <span>Unlimited Campaign Creation & Publishing</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <span className="text-emerald-500 font-bold">✓</span>
                          <span>Interactive Workspace Collaborations</span>
                        </li>
                        {Array.isArray(plan.features) &&
                          plan.features.map((feat, idx) => (
                            <li key={idx} className="flex items-center gap-2">
                              <span className="text-emerald-500 font-bold">✓</span>
                              <span>{feat}</span>
                            </li>
                          ))}
                      </ul>
                    </div>

                    <div className="pt-6">
                      <button
                        type="button"
                        onClick={() => handleSubscribe(plan)}
                        disabled={checkoutLoading}
                        className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-all cursor-pointer shadow-xs disabled:opacity-50 bg-black dark:bg-white text-white dark:text-black hover:opacity-90"
                      >
                        {checkoutLoading && selectedPlan?._id === plan._id ? "Processing Order..." : isCurrentPlan ? "Renew / Extend Plan" : `Select ${plan.name}`}
                      </button>
                    </div>
                  </div>
                );
              })}
              {plans.length === 0 && <div className="p-6 rounded-2xl bg-surface border border-border-theme flex flex-col justify-center text-center text-xs text-text-secondary"><p className="font-semibold text-foreground text-sm">No Paid Plans Configured</p><p className="mt-2">Administration has not published any active paid tiers yet.</p></div>}
            </div>
          )}

          {/* Trust Banner */}
          <div className="p-6 rounded-2xl bg-surface-muted/30 border border-border-theme grid grid-cols-1 sm:grid-cols-3 gap-4 text-center text-xs">
            <div>
              <span className="font-bold text-foreground block mb-0.5">Zero Automatic Rollover</span>
              <span className="text-text-secondary">Free trials never charge automatically. You choose when to upgrade.</span>
            </div>
            <div>
              <span className="font-bold text-foreground block mb-0.5">Permanent Unlocks</span>
              <span className="text-text-secondary">Repeated unlocks of the same creator never consume extra credits.</span>
            </div>
            <div>
              <span className="font-bold text-foreground block mb-0.5">Secured by Razorpay</span>
              <span className="text-text-secondary">Industry standard 256-bit SSL encrypted payment verification.</span>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}

