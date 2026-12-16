"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import BrandSidebar from "@/components/brand/dashboard/BrandSidebar";
import BrandHeader from "@/components/brand/dashboard/BrandHeader";

const formatDate = (value) => value ? new Date(value).toLocaleDateString("en-GB") : "—";
const money = (amount, currency = "INR") => `${currency} ${Number(amount || 0).toLocaleString()}`;
function CrownIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 16 3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
    </svg>
  );
}
function DashboardIcon({ name, className = "h-5 w-5" }) {
  const paths = {
    layers: <><path d="m12 3 9 5-9 5-9-5 9-5Z" /><path d="m3 12 9 5 9-5M3 16l9 5 9-5" /></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 11h18" /></>,
    coins: <><ellipse cx="9" cy="6" rx="6" ry="3" /><path d="M3 6v4c0 1.7 2.7 3 6 3 .8 0 1.6-.1 2.3-.3M3 10v4c0 1.7 2.7 3 6 3M15 10c3.3 0 6 1.3 6 3s-2.7 3-6 3-6-1.3-6-3 2.7-3 6-3Z" /><path d="M9 13v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5M15 16v5" /></>,
    bolt: <path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z" />,
    history: <><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" /><path d="M3 3v5h5M12 7v5l3 2" /></>,
    down: <><path d="M12 4v15M5 12l7 7 7-7" /></>,
    up: <><path d="M12 20V5M5 12l7-7 7 7" /></>,
  };
  return <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
const statusLabel = (status, isExpired) => {
  if (isExpired) return "Expired";
  return ({ trialing: "Trial", active: "Active", past_due: "Pending", canceled: "Cancelled", expired: "Expired", suspended: "Cancelled", none: "No subscription" })[status] || status || "No subscription";
};

export default function BrandSubscriptionDashboard() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [status, setStatus] = useState(null);
  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [payments, setPayments] = useState([]);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    setStatus(null);
    setWallet(null);
    setTransactions([]);
    setPayments([]);
    try {
      const [statusRes, walletRes, transactionsRes, paymentsRes] = await Promise.all([
        axiosInstance.get("/subscriptions/status"),
        axiosInstance.get("/subscriptions/brand/credits"),
        axiosInstance.get("/subscriptions/brand/credits/transactions"),
        axiosInstance.get("/subscriptions/payments")
      ]);
      setStatus(statusRes.data?.success ? statusRes.data.data : null);
      setWallet(walletRes.data?.success ? walletRes.data.data : null);
      setTransactions(transactionsRes.data?.success ? transactionsRes.data.data?.transactions || [] : []);
      setPayments(paymentsRes.data?.success ? paymentsRes.data.data || [] : []);
      if (![statusRes, walletRes, transactionsRes, paymentsRes].every((response) => response.data?.success)) {
        setError("Some subscription details could not be loaded. Retry to refresh the dashboard.");
      }
    } catch (loadError) {
      console.error("Failed to load Brand subscription dashboard:", loadError);
      setError("Subscription details could not be loaded. Check your connection and retry.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void Promise.resolve().then(loadDashboard); }, [loadDashboard]);

  const subscription = status?.subscription;
  const isTrial = status?.isTrial || subscription?.billingCycle === "trial";
  const isExpired = Boolean(status?.isExpired || subscription?.status === "expired");
  const plan = status?.planSnapshot || subscription?.planSnapshot || subscription?.plan;
  const statusText = statusLabel(status?.status || subscription?.status || "none", isExpired);
  const expiryDate = isTrial ? status?.trialEndDate || subscription?.trialEndDate : status?.currentPeriodEnd || subscription?.currentPeriodEnd;
  const cycle = status?.billingCycle || subscription?.billingCycle;

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <BrandSidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />
      <div className="flex-1 lg:ml-64 flex flex-col min-w-0">
        <BrandHeader setMobileOpen={setMobileOpen} />
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 space-y-6 max-w-7xl w-full mx-auto bg-[#fff8fb] dark:bg-background">
          <header className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
            <div>
              <span className="font-bold text-[11px] tracking-wider uppercase text-purple-600 dark:text-purple-400">MEMBERSHIP & BILLING</span>
              <h1 className="font-serif font-semibold text-2xl sm:text-3xl mt-1">Subscription</h1>
              <p className="text-sm text-text-secondary mt-1">Your Brand plan, credit balance and payment history.</p>
            </div>
            <Link href="/brand/subscription/plans" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#000000] text-white dark:bg-[#1E1E22] dark:border dark:border-[#333338] text-sm font-semibold hover:bg-neutral-900 dark:hover:bg-[#28282E] active:scale-[0.99] transition-all cursor-pointer self-start sm:self-center shrink-0 w-full sm:w-auto">
              <CrownIcon className="w-4 h-4 text-[#FF2D6C]" />
              <span>{isExpired || !subscription ? "Upgrade Plan" : "Manage Plan"}</span>
            </Link>
          </header>

          {error && <div role="alert" className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800 text-sm text-rose-700 dark:text-rose-300 flex flex-wrap items-center justify-between gap-3">
            <span>{error}</span><button onClick={loadDashboard} className="font-semibold underline">Retry</button>
          </div>}

          {loading ? <div className="h-48 rounded-2xl bg-surface border border-border-theme animate-pulse" /> : (
            <>
              <section className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                <article className="p-6 rounded-2xl bg-white dark:bg-surface border border-slate-100 dark:border-border-theme shadow-md shadow-slate-200/40">
                  <div className="flex items-center justify-between gap-3 pb-3">
                    <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 dark:bg-violet-950/30 text-black"><DashboardIcon name="layers" /></span><h2 className="text-base font-bold text-foreground">Current Subscription</h2></div>
                    <span className="px-3 py-2 rounded-full text-sm font-bold text-rose-600 bg-rose-50">{statusText}</span>
                  </div>
                  {status ? <>
                    <h3 className="text-4xl font-serif font-bold mt-1 mb-3">{plan?.name || (isTrial ? "Free Trial" : "No active plan")}</h3>
                    <dl className="grid grid-cols-2 text-sm">
                      <div className="flex gap-3 border-b border-slate-100 dark:border-border-theme px-2 py-3"><DashboardIcon name="calendar" className="h-6 w-6 shrink-0 text-black" /><div><dt className="text-text-secondary">Subscription Type</dt><dd className="font-bold capitalize mt-1">{isTrial ? "Free Trial" : cycle || "-"}</dd></div></div>
                      <div className="flex gap-3 border-b border-l border-slate-100 dark:border-border-theme px-2 py-3"><DashboardIcon name="coins" className="h-6 w-6 shrink-0 text-black" /><div><dt className="text-text-secondary">Amount</dt><dd className="font-bold mt-1">{isTrial || !plan?.price ? "-" : money(plan.price, plan.currency || "INR")}</dd></div></div>
                      <div className="flex gap-3 px-2 pt-4"><DashboardIcon name="calendar" className="h-6 w-6 shrink-0 text-black" /><div><dt className="text-text-secondary">Start Date</dt><dd className="font-bold mt-1">{formatDate(isTrial ? status.trialStartDate || subscription?.trialStartDate : status.currentPeriodStart || subscription?.currentPeriodStart)}</dd></div></div>
                      <div className="flex gap-3 border-l border-slate-100 dark:border-border-theme px-2 pt-4"><DashboardIcon name="calendar" className="h-6 w-6 shrink-0 text-black" /><div><dt className="text-text-secondary">Expiry / Renewal</dt><dd className="font-bold mt-1">{formatDate(expiryDate)}</dd></div></div>
                    </dl>
                    {subscription?.cancelAtPeriodEnd && <p className="mt-4 text-sm text-amber-700">Cancellation scheduled for {formatDate(expiryDate)}.</p>}
                  </> : <p className="mt-4 text-sm text-text-secondary">Subscription status is unavailable. Retry to load the latest information.</p>}
                  {!subscription && status && <p className="mt-4 text-sm text-text-secondary">No Brand subscription is currently recorded.</p>}
                </article>
                <article className="p-6 rounded-2xl bg-white dark:bg-surface border border-slate-100 dark:border-border-theme shadow-md shadow-slate-200/40">
                  <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-50 dark:bg-sky-950/30 text-black"><DashboardIcon name="bolt" /></span><h2 className="text-base font-bold text-foreground">Brand Credit Balance</h2></div>
                  {wallet ? <>
                    <p className="text-4xl font-serif font-bold mt-2">{wallet.currentBalance ?? 0} <span className="text-base font-sans font-semibold text-text-secondary">Available Credits</span></p>
                    <dl className="grid grid-cols-2 mt-6 text-sm rounded-2xl border border-slate-100 dark:border-border-theme p-4">
                      <div className="flex items-center gap-3 border-r border-slate-200 dark:border-border-theme"><span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-[#00BFA5]"><DashboardIcon name="down" className="h-7 w-7" /></span><div><dt className="text-text-secondary">Total Issued</dt><dd className="font-bold text-lg mt-0.5">{wallet.lifetimeIssued ?? 0}</dd></div></div>
                      <div className="flex items-center gap-3 pl-6"><span className="grid h-10 w-10 place-items-center rounded-xl bg-rose-50 text-[#FF5364]"><DashboardIcon name="up" className="h-7 w-7" /></span><div><dt className="text-text-secondary">Used</dt><dd className="font-bold text-lg mt-0.5">{wallet.lifetimeConsumed ?? 0}</dd></div></div>
                    </dl>
                  </> : <p className="mt-4 text-sm text-text-secondary">Credit balance is unavailable. Retry to load wallet data.</p>}
                </article>
              </section>

              <section className="bg-white dark:bg-surface border border-slate-100 dark:border-border-theme rounded-2xl p-6 shadow-md shadow-slate-200/40 space-y-4">
                <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-violet-50 dark:bg-violet-950/30 text-black"><DashboardIcon name="history" /></span><div><h2 className="text-base font-bold">Credit Activity</h2><p className="text-xs text-text-secondary mt-1">Brand wallet transactions.</p></div></div>
                {transactions.length === 0 ? <div className="min-h-28 flex flex-col items-center justify-center rounded-xl bg-slate-50/80 dark:bg-surface-muted/30 border border-slate-100 dark:border-border-theme text-sm text-text-secondary"><DashboardIcon name="coins" className="h-12 w-12 text-black mb-2" /><p>No Brand credit transactions recorded.</p></div> :
                  <div className="overflow-x-auto"><table className="w-full text-left text-sm min-w-[560px]"><thead><tr className="border-b border-border-theme text-text-secondary"><th className="py-3 px-2">Date</th><th className="py-3 px-2">Activity</th><th className="py-3 px-2">Details</th><th className="py-3 px-2">Credits</th><th className="py-3 px-2">Balance</th></tr></thead><tbody className="divide-y divide-border-theme">{transactions.map((tx) => <tr key={tx._id}><td className="py-3 px-2">{formatDate(tx.createdAt)}</td><td className="py-3 px-2 capitalize">{(tx.type || "").replaceAll("_", " ")}</td><td className="py-3 px-2">{tx.reason || "—"}</td><td className="py-3 px-2 font-semibold">{tx.amount > 0 ? "+" : ""}{tx.amount}</td><td className="py-3 px-2">{tx.balanceAfter}</td></tr>)}</tbody></table></div>}
              </section>

              {(subscription?.queuedSubscriptions || []).filter((q) => q.status === "queued").length > 0 && (
                <section className="bg-surface border border-border-theme rounded-2xl p-6 shadow-xs space-y-4">
                  <div>
                    <h2 className="text-base font-semibold">Upcoming Queued Plans</h2>
                    <p className="text-xs text-text-secondary mt-1">Prepaid plans scheduled to activate automatically after your current cycle ends.</p>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                    {subscription.queuedSubscriptions
                      .filter((q) => q.status === "queued")
                      .map((q) => (
                        <div key={q._id || q.paymentId} className="p-4 rounded-xl bg-surface-muted/40 border border-border-theme flex items-center justify-between gap-4">
                          <div className="space-y-1">
                            <p className="text-sm font-bold text-foreground">{q.planSnapshot?.name || "Queued Plan"}</p>
                            <p className="text-xs text-text-secondary capitalize">{q.billingCycle} • {formatDate(q.scheduledStartDate)} – {formatDate(q.scheduledEndDate)}</p>
                          </div>
                          <span className="px-2.5 py-1 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 capitalize">{q.status}</span>
                        </div>
                      ))}
                  </div>
                </section>
              )}

              <section className="bg-surface border border-border-theme rounded-2xl p-6 shadow-xs space-y-4">
                <div><h2 className="text-base font-semibold">Subscription Payment History</h2><p className="text-xs text-text-secondary mt-1">Brand subscription checkout records and their payment status.</p></div>
                {payments.length === 0 ? <p className="p-6 text-center rounded-xl bg-surface-muted/30 border border-border-theme text-sm text-text-secondary">No Brand subscription payments recorded.</p> :
                  <div className="overflow-x-auto"><table className="w-full text-left text-sm min-w-[650px]"><thead><tr className="border-b border-border-theme text-text-secondary"><th className="py-3 px-2">Date</th><th className="py-3 px-2">Plan</th><th className="py-3 px-2">Cycle</th><th className="py-3 px-2">Amount</th><th className="py-3 px-2">Order ID</th><th className="py-3 px-2">Payment status</th></tr></thead><tbody className="divide-y divide-border-theme">{payments.map((payment) => <tr key={payment._id}><td className="py-3 px-2">{formatDate(payment.createdAt)}</td><td className="py-3 px-2 font-medium">{payment.plan?.name || "—"}</td><td className="py-3 px-2 capitalize">{payment.billingCycle || "—"}</td><td className="py-3 px-2 font-semibold">{money(payment.amount, payment.currency)}</td><td className="py-3 px-2 font-mono text-xs break-all">{payment.razorpayOrderId || "—"}</td><td className="py-3 px-2"><span className="px-2 py-1 rounded-full bg-surface-muted text-xs font-semibold capitalize">{payment.status === "captured" ? "Captured / verified" : payment.status || "Unknown"}</span></td></tr>)}</tbody></table></div>}
              </section>
              {payments.some((payment) => payment.checkoutAttempts?.length) && (
                <section className="bg-surface border border-border-theme rounded-2xl p-6 shadow-xs space-y-3">
                  <h3 className="text-sm font-semibold">Checkout Attempts</h3>
                  {payments.flatMap((payment) => (payment.checkoutAttempts || []).map((attempt) => ({ payment, attempt }))).map(({ payment, attempt }) => (
                    <div key={attempt.attemptId} className="flex flex-wrap justify-between gap-2 border-b border-border-theme py-2 text-xs text-text-secondary">
                      <span>{payment.plan?.name || "Brand plan"} · {payment.billingCycle} · {money(payment.amount, payment.currency)} · {payment.razorpayOrderId}</span>
                      <span>Attempt {attempt.attemptNumber}: {attempt.outcome.replaceAll("_", " ")} · {formatDate(attempt.initiatedAt)}{attempt.failureDescription ? ` · ${attempt.failureDescription}` : ""}</span>
                    </div>
                  ))}
                </section>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
