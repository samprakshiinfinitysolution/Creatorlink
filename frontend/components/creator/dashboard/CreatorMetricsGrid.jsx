import React from "react";

function formatCurrency(amount, currency = "INR") {
  const numericAmount =
    amount === undefined || amount === null || isNaN(Number(amount))
      ? 0
      : Number(amount);
  const currCode =
    (currency && typeof currency === "string" ? currency.trim().toUpperCase() : "INR") || "INR";

  try {
    if (currCode === "INR") {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 0,
      }).format(numericAmount);
    }
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: currCode,
      maximumFractionDigits: 0,
    }).format(numericAmount);
  } catch {
    return `${currCode} ${numericAmount.toLocaleString()}`;
  }
}

function CurrencyIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function ClockIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function LayersIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.429 9.75L2.25 12l9.75 5.25 9.75-5.25-4.179-2.25m-11.142 4.5l-4.179 2.25 9.75 5.25 9.75-5.25-4.179-2.25M12 2.25L2.25 7.5l9.75 5.25 9.75-5.25L12 2.25z" />
    </svg>
  );
}

function StarIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 011.04 0l2.125 5.111a.563.563 0 00.475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 00-.182.557l1.285 5.385a.562.562 0 01-.84.61l-4.725-2.885a.563.563 0 00-.586 0L6.982 20.54a.562.562 0 01-.84-.61l1.285-5.386a.562.562 0 00-.182-.557l-4.204-3.602a.563.563 0 01.321-.988l5.518-.442a.563.563 0 00.475-.345L11.48 3.5z" />
    </svg>
  );
}

export default function CreatorMetricsGrid({ metrics }) {
  // 1. Total Received Earnings (Paid settlements)
  const totalEarnings = metrics?.totalEarnings?.amount ?? 0;
  const earningsCurrency = metrics?.totalEarnings?.currency || "INR";
  const paidCount = metrics?.totalEarnings?.paidTransactionsCount ?? 0;

  // 2. Estimated Pending / Outstanding Payments
  const pendingEst =
    metrics?.pendingPayments?.totalOutstandingEstimated ??
    metrics?.pendingPayments?.amount ??
    0;
  const pendingCurrency = metrics?.pendingPayments?.currency || "INR";
  const directPendingCount = metrics?.pendingPayments?.directPendingCount ?? 0;
  const unpaidWorkspacesCount = metrics?.pendingPayments?.unpaidWorkspacesCount ?? 0;

  // 3. Active Collaborations
  const activeWorkspaces = metrics?.activeCollaborations?.total ?? 0;
  const inProgress = metrics?.activeCollaborations?.breakdown?.inProgress ?? 0;
  const submitted = metrics?.activeCollaborations?.breakdown?.submitted ?? 0;
  const revisionRequested = metrics?.activeCollaborations?.breakdown?.revisionRequested ?? 0;
  const completedWorkspaces = metrics?.completedCollaborations?.total ?? 0;

  // 4. Reviews & Rating
  const avgRating = metrics?.reviews?.averageRating ?? 0;
  const totalReviews = metrics?.reviews?.totalReviews ?? 0;

  const cards = [
    {
      id: "paid-earnings",
      title: "Paid Earnings",
      badge: "Settled",
      value: formatCurrency(totalEarnings, earningsCurrency),
      subtitle: `${paidCount} settled payment${paidCount === 1 ? "" : "s"}`,
      secondaryNote: pendingEst > 0 ? `+${formatCurrency(pendingEst, pendingCurrency)} in pipeline` : null,
      icon: CurrencyIcon,
      accentBg: "bg-black/10 text-black dark:text-white dark:bg-white/10 border border-black/20 dark:border-white/20",
      badgeBg: "bg-transparent text-emerald-600 dark:text-emerald-400 border border-emerald-500/30",
    },
    {
      id: "pending-payments",
      title: "Estimated Pending",
      badge: "Pipeline",
      value: formatCurrency(pendingEst, pendingCurrency),
      subtitle:
        directPendingCount > 0
          ? `${directPendingCount} active order${directPendingCount > 1 ? "s" : ""} pending`
          : unpaidWorkspacesCount > 0
          ? `${unpaidWorkspacesCount} workspace${unpaidWorkspacesCount > 1 ? "s" : ""} in clearance`
          : "Awaiting milestone clearance",
      secondaryNote: "Disbursed upon completion",
      icon: ClockIcon,
      accentBg: "bg-black/10 text-black dark:text-white dark:bg-white/10 border border-black/20 dark:border-white/20",
      badgeBg: "bg-transparent text-amber-600 dark:text-amber-400 border border-amber-500/30",
    },
    {
      id: "active-collaborations",
      title: "Active Collaborations",
      badge: activeWorkspaces > 0 ? "Active" : "Ready",
      value: activeWorkspaces.toString(),
      subtitle: `${inProgress} in progress · ${submitted} under review`,
      secondaryNote:
        revisionRequested > 0
          ? `${revisionRequested} revision requested`
          : completedWorkspaces > 0
          ? `${completedWorkspaces} completed total`
          : null,
      icon: LayersIcon,
      accentBg: "bg-black/10 text-black dark:text-white dark:bg-white/10 border border-black/20 dark:border-white/20",
      badgeBg: "bg-transparent text-sky-600 dark:text-sky-400 border border-sky-500/30",
    },
    {
      id: "client-reputation",
      title: "Client Reputation",
      badge: totalReviews > 0 ? "Reviews" : "Rating",
      value:
        totalReviews > 0 && avgRating > 0
          ? `${avgRating.toFixed(1)} ★`
          : "No reviews yet",
      subtitle:
        totalReviews > 0
          ? `${totalReviews} brand review${totalReviews === 1 ? "" : "s"}`
          : "No reviews yet",
      secondaryNote:
        totalReviews > 0
          ? "Average rating from brand partners"
          : "Reviews appear after workspace completion",
      icon: StarIcon,
      accentBg: "bg-black/10 text-black dark:text-white dark:bg-white/10 border border-black/20 dark:border-white/20",
      badgeBg: "bg-transparent text-[#ff2d6c] border border-[#ff2d6c]/30",
    },
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5 lg:gap-6 items-stretch">
      {cards.map((c) => {
        const Icon = c.icon;
        return (
          <div
            key={c.id}
            className="relative bg-surface border border-border-theme hover:border-pink-200/90 dark:hover:border-pink-500/30 rounded-2xl p-5 shadow-xs hover:shadow-sm transition-all duration-200 flex flex-col justify-between h-full group"
          >
            {/* Top row: Clean Card Title */}
            <div className="mb-3">
              <h3 className="font-sans font-medium text-xs sm:text-sm text-text-secondary tracking-tight">
                {c.title}
              </h3>
            </div>

            {/* Bottom block: Prominent Metric Value & Supporting Text (Centered on Mobile, Left-aligned on Desktop) */}
            <div className="space-y-1.5 mt-auto pt-2 flex flex-col items-center sm:items-start text-center sm:text-left">
              <div className="w-full flex items-center justify-between gap-3">
                <div
                  className="font-sans font-bold text-2xl sm:text-3xl lg:text-[26px] xl:text-3xl text-foreground tracking-tight tabular-nums break-words group-hover:text-secondary transition-colors text-center sm:text-left"
                  title={c.value}
                >
                  {c.id === "client-reputation" && typeof c.value === "string" && c.value.includes("★") ? (
                    <>
                      {c.value.replace("★", "").trim()}{" "}
                      <span className="text-amber-400">★</span>
                    </>
                  ) : (
                    c.value
                  )}
                </div>

                {/* Right-aligned Mini Visual per Card */}
                {c.id === "paid-earnings" && (
                  <svg viewBox="0 0 64 24" className="w-14 h-6 shrink-0 text-emerald-500">
                    <path
                      d="M2 20 L14 14 L26 17 L40 8 L52 12 L62 4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                {c.id === "pending-payments" && (
                  <svg viewBox="0 0 48 24" className="w-12 h-6 shrink-0">
                    <rect x="0" y="2" width="48" height="3" rx="1.5" fill="currentColor" className="text-surface-muted" />
                    <rect x="0" y="2" width="24" height="3" rx="1.5" fill="#F59E0B" />
                    <rect x="0" y="8" width="48" height="3" rx="1.5" fill="currentColor" className="text-surface-muted" />
                    <rect x="0" y="8" width="38" height="3" rx="1.5" fill="#FBBF24" />
                    <rect x="0" y="14" width="48" height="3" rx="1.5" fill="currentColor" className="text-surface-muted" />
                    <rect x="0" y="14" width="32" height="3" rx="1.5" fill="#F59E0B" />
                    <rect x="0" y="20" width="48" height="3" rx="1.5" fill="currentColor" className="text-surface-muted" />
                    <rect x="0" y="20" width="20" height="3" rx="1.5" fill="#FBBF24" />
                  </svg>
                )}
                {c.id === "active-collaborations" && (
                  <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                    <svg viewBox="0 0 36 36" className="w-full h-full -rotate-90">
                      <circle cx="18" cy="18" r="14" fill="none" stroke="currentColor" strokeWidth="3.5" className="text-surface-muted" />
                      <circle
                        cx="18"
                        cy="18"
                        r="14"
                        fill="none"
                        stroke="#EC4899"
                        strokeWidth="3.5"
                        strokeDasharray={`${
                          activeWorkspaces + completedWorkspaces > 0
                            ? Math.round((activeWorkspaces / (activeWorkspaces + completedWorkspaces)) * 88)
                            : 0
                        } 88`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute text-[9px] font-bold text-foreground tabular-nums">
                      {activeWorkspaces}/{activeWorkspaces + completedWorkspaces}
                    </span>
                  </div>
                )}
                {c.id === "client-reputation" && (
                  <div className="flex items-center gap-0.5 text-amber-400 shrink-0 text-xs">
                    {"★★★★★"}
                  </div>
                )}
              </div>
              <p className="w-full text-xs text-text-secondary font-sans font-medium leading-relaxed break-words text-center sm:text-left">
                {c.subtitle}
              </p>
              <p className="w-full text-[11px] text-text-secondary/70 font-sans break-words min-h-[16px] text-center sm:text-left">
                {c.secondaryNote || "\u00A0"}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
