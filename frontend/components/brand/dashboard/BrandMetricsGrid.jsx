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

function MegaphoneIcon({ className = "w-7 h-7" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z" />
    </svg>
  );
}

function ClapperboardIcon({ className = "w-7 h-7" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.7}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 8h16M4 8v10a2 2 0 002 2h12a2 2 0 002-2V8M4 8l2.5-4h4l-2.5 4m4 0l2.5-4h4l-2.5 4M10.5 12.2l4 2.3-4 2.3v-4.6z" />
    </svg>
  );
}

export default function BrandMetricsGrid({ metrics, deadlines = [], workspaces = [] }) {
  const totalCampaigns = metrics?.campaigns?.total ?? 0;
  const draftCampaigns = metrics?.campaigns?.statusBreakdown?.draft ?? 0;
  const completedCampaigns = metrics?.campaigns?.statusBreakdown?.completed ?? 0;

  const activeCampaigns = metrics?.campaigns?.active ?? 0;
  const inProgressCampaigns = metrics?.campaigns?.statusBreakdown?.in_progress ?? 0;
  const publishedCampaigns = metrics?.campaigns?.statusBreakdown?.published ?? 0;

  const totalSpending = metrics?.totalSpending?.amount ?? 0;
  const spendingCurrency = metrics?.totalSpending?.currency || "INR";
  const paidCount = metrics?.totalSpending?.paidTransactionsCount ?? 0;
  const outstandingEst = metrics?.pendingPayments?.totalOutstandingEstimated ?? 0;
  const pendingCurrency = metrics?.pendingPayments?.currency || "INR";

  const activeWorkspaces = metrics?.collaborations?.active ?? 0;
  const completedWorkspaces = metrics?.collaborations?.completed ?? 0;
  const hiredCreatorsCount =
    metrics?.collaborations?.uniqueCreators ??
    metrics?.collaborations?.hiredCreators ??
    metrics?.hiredCreators?.total ??
    metrics?.hiredCreators?.uniqueCount ??
    (activeWorkspaces + completedWorkspaces);

  const rawAvatars = metrics?.hiredCreators?.avatars || metrics?.collaborations?.creatorAvatars || [];
  const extractedCreators = [];
  const seenCreators = new Set();
  const addCreator = (c) => {
    if (!c) return;
    const key = String(c._id || c.id || c.name || "");
    if (key && !seenCreators.has(key)) {
      seenCreators.add(key);
      extractedCreators.push({
        name: c.name || c.fullName || "Creator",
        avatar: c.profilePictureUrl || c.avatar || c.profileImage || "",
      });
    }
  };
  if (Array.isArray(workspaces)) {
    for (const w of workspaces) addCreator(w?.creator);
  }
  if (Array.isArray(deadlines)) {
    for (const d of deadlines) addCreator(d?.creator);
  }
  const creatorAvatars = rawAvatars.length > 0 ? rawAvatars : extractedCreators;
  const visibleAvatarCount = Math.min(3, creatorAvatars.length);
  const extraCreators = Math.max(0, hiredCreatorsCount - visibleAvatarCount);
  const avatarColors = [
    "bg-rose-100 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300",
    "bg-violet-100 text-violet-700 dark:bg-violet-950/60 dark:text-violet-300",
    "bg-sky-100 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300",
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5 sm:gap-4">
      {/* 1. Total Campaigns */}
      <div className="bg-white dark:bg-surface border border-border-theme rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-4">
        <p className="text-xs sm:text-sm font-medium text-text-secondary">
          Total Campaigns
        </p>

        <div className="flex items-center justify-between gap-3">
          <p className="text-3xl font-bold text-foreground tracking-tight tabular-nums leading-none">
            {totalCampaigns}
          </p>
          <MegaphoneIcon className="w-7 h-7 text-pink-500 shrink-0" />
        </div>

        <div className="space-y-1">
          <p className="text-xs text-foreground/80">
            {draftCampaigns} draft · {completedCampaigns} completed
          </p>
          <p className="text-[11px] text-text-secondary">
            {publishedCampaigns + inProgressCampaigns} published briefs live
          </p>
        </div>
      </div>

      {/* 2. Active Campaigns */}
      <div className="bg-white dark:bg-surface border border-border-theme rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-4">
        <p className="text-xs sm:text-sm font-medium text-text-secondary">
          Active Campaigns
        </p>

        <div className="flex items-center justify-between gap-3">
          <p className="text-3xl font-bold text-foreground tracking-tight tabular-nums leading-none">
            {activeCampaigns}
          </p>
          <ClapperboardIcon className="w-7 h-7 text-violet-500 shrink-0" />
        </div>

        <div className="space-y-1">
          <p className="text-xs text-foreground/80">
            {inProgressCampaigns} in progress · {publishedCampaigns} published
          </p>
          <p className="text-[11px] text-text-secondary">
            {activeWorkspaces} active collaborations total
          </p>
        </div>
      </div>

      {/* 3. Total Spent */}
      <div className="bg-white dark:bg-surface border border-border-theme rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-4">
        <p className="text-xs sm:text-sm font-medium text-text-secondary">
          Total Spent
        </p>

        <div className="flex items-center justify-between gap-2">
          <p className="text-2xl sm:text-3xl font-bold text-foreground tracking-tight tabular-nums leading-none">
            {formatCurrency(totalSpending, spendingCurrency)}
          </p>
          <div className="relative w-16 h-9 shrink-0 flex items-center justify-end">
            <svg className="w-16 h-8" viewBox="0 0 64 32" fill="none">
              <defs>
                <linearGradient id="spendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#ec4899" stopOpacity="0.22" />
                  <stop offset="100%" stopColor="#ec4899" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M2 27 C12 22, 18 15, 28 18 C38 21, 44 10, 62 5 L62 32 L2 32 Z"
                fill="url(#spendGrad)"
              />
              <path
                d="M2 27 C12 22, 18 15, 28 18 C38 21, 44 10, 62 5"
                stroke="#ec4899"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
            <span className="absolute -top-0.5 right-0.5 w-4 h-4 rounded-full bg-pink-50 dark:bg-pink-950/60 border border-pink-200 dark:border-pink-800/60 text-pink-600 dark:text-pink-400 text-[9px] font-bold flex items-center justify-center">
              ₹
            </span>
          </div>
        </div>

        <div className="space-y-1">
          <p className="text-xs text-foreground/80">
            {paidCount} paid{outstandingEst > 0 ? ` · Est. ${formatCurrency(outstandingEst, pendingCurrency)} pending` : ""}
          </p>
          <p className="text-[11px] text-text-secondary">
            Disbursed upon milestones
          </p>
        </div>
      </div>

      {/* 4. Hired Creators */}
      <div className="bg-white dark:bg-surface border border-border-theme rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-200 flex flex-col justify-between gap-4">
        <p className="text-xs sm:text-sm font-medium text-text-secondary">
          Hired Creators
        </p>

        <div className="flex items-center justify-between gap-2">
          <p className="text-3xl font-bold text-foreground tracking-tight tabular-nums leading-none">
            {hiredCreatorsCount}
          </p>
          {hiredCreatorsCount > 0 && (
            <div className="flex items-center -space-x-2 shrink-0">
              {Array.from({ length: visibleAvatarCount }).map((_, idx) => {
                const avatarUrl = creatorAvatars[idx]?.avatar || creatorAvatars[idx]?.profilePictureUrl || creatorAvatars[idx];
                const label = creatorAvatars[idx]?.name?.[0]?.toUpperCase() || `C${idx + 1}`;
                return typeof avatarUrl === "string" && avatarUrl.startsWith("http") ? (
                  <img
                    key={idx}
                    src={avatarUrl}
                    alt="Creator"
                    className="w-7 h-7 rounded-full object-cover ring-2 ring-white dark:ring-surface"
                  />
                ) : (
                  <span
                    key={idx}
                    className={`w-7 h-7 rounded-full ring-2 ring-white dark:ring-surface flex items-center justify-center text-[10px] font-bold ${avatarColors[idx % avatarColors.length]}`}
                  >
                    {label}
                  </span>
                );
              })}
              {extraCreators > 0 && (
                <span className="w-7 h-7 rounded-full ring-2 ring-white dark:ring-surface bg-surface-muted text-foreground flex items-center justify-center text-[10px] font-bold">
                  +{extraCreators}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="space-y-1">
          <p className="text-xs text-foreground/80">
            {activeWorkspaces} Active Collaborations · {completedWorkspaces} Completed
          </p>
          <p className="text-[11px] text-text-secondary">
            Top creators engaged
          </p>
        </div>
      </div>
    </div>
  );
}
