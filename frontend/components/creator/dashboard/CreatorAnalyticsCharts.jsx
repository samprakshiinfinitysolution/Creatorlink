"use client";

import React, { useMemo, useState } from "react";

function formatCurrency(amount, currency = "INR") {
  const num = Number(amount);
  const safe = Number.isFinite(num) ? num : 0;
  const code = (currency && typeof currency === "string" ? currency.trim().toUpperCase() : "INR") || "INR";
  try {
    return new Intl.NumberFormat(code === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency: code,
      maximumFractionDigits: 0,
    }).format(safe);
  } catch {
    return `${code} ${safe.toLocaleString()}`;
  }
}

function formatCompactAxis(amount) {
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(1).replace(/\.0$/, "")}L`;
  if (amount >= 1000) return `₹${Math.round(amount / 1000)}k`;
  return `₹${Math.round(amount)}`;
}

function buildSmoothPath(points) {
  if (!points || points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export default function CreatorAnalyticsCharts({ metrics, recentWorkspaces = [] }) {
  const [range, setRange] = useState("6M");
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const [hoveredArcKey, setHoveredArcKey] = useState(null);
  const [selectedArcKey, setSelectedArcKey] = useState(null);

  const currency = metrics?.totalEarnings?.currency || metrics?.pendingPayments?.currency || "INR";
  const paidTotal = Number(metrics?.totalEarnings?.amount ?? 0) || 0;
  const pendingTotal =
    Number(
      metrics?.pendingPayments?.totalOutstandingEstimated ??
        metrics?.pendingPayments?.amount ??
        0
    ) || 0;

  // Build real time-series buckets from recentWorkspaces
  const series = useMemo(() => {
    const list = Array.isArray(recentWorkspaces) ? recentWorkspaces : [];
    const now = new Date();
    const bucketCount = 6;
    const buckets = [];

    if (range === "7D") {
      for (let i = bucketCount - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i);
        buckets.push({
          key: d.toISOString().slice(0, 10),
          label: d.toLocaleDateString("en-US", { weekday: "short" }),
          pending: 0,
          paid: 0,
        });
      }
    } else if (range === "30D") {
      for (let i = bucketCount - 1; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(now.getDate() - i * 5);
        buckets.push({
          key: `w-${i}`,
          start: new Date(d.getTime() - 5 * 86400000),
          end: d,
          label: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
          pending: 0,
          paid: 0,
        });
      }
    } else {
      for (let i = bucketCount - 1; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        buckets.push({
          key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
          label: d.toLocaleDateString("en-US", { month: "short" }),
          pending: 0,
          paid: 0,
        });
      }
    }

    list.forEach((ws) => {
      const amount = Number(ws?.agreedAmount ?? ws?.dealAmount ?? ws?.amount ?? ws?.budget ?? 0) || 0;
      if (amount <= 0) return;
      const rawDate = ws?.updatedAt || ws?.createdAt || ws?.dueDate;
      const dt = rawDate ? new Date(rawDate) : now;
      const status = String(ws?.status || "").toLowerCase();
      const isSettled = status === "completed" || status === "paid" || status === "settled";

      let target = null;
      if (range === "7D") {
        const k = dt.toISOString().slice(0, 10);
        target = buckets.find((b) => b.key === k) || buckets[buckets.length - 1];
      } else if (range === "30D") {
        target = buckets.find((b) => dt >= b.start && dt <= b.end) || buckets[buckets.length - 1];
      } else {
        const k = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
        target = buckets.find((b) => b.key === k) || buckets[buckets.length - 1];
      }

      if (target) {
        if (isSettled) target.paid += amount;
        else target.pending += amount;
      }
    });

    // Ensure current totals are reflected if workspaces had no dates/amounts
    const sumPending = buckets.reduce((s, b) => s + b.pending, 0);
    const sumPaid = buckets.reduce((s, b) => s + b.paid, 0);
    if (sumPending === 0 && pendingTotal > 0 && buckets.length > 0) {
      buckets[buckets.length - 1].pending = pendingTotal;
    }
    if (sumPaid === 0 && paidTotal > 0 && buckets.length > 0) {
      buckets[buckets.length - 1].paid = paidTotal;
    }

    return buckets;
  }, [recentWorkspaces, range, paidTotal, pendingTotal]);

  const maxY = useMemo(() => {
    const peak = Math.max(
      ...series.map((b) => Math.max(b.pending, b.paid)),
      1000
    );
    return Math.ceil(peak / 25000) * 25000 || 25000;
  }, [series]);

  // SVG chart dimensions
  const width = 520;
  const height = 180;
  const padLeft = 46;
  const padRight = 16;
  const padTop = 14;
  const padBottom = 26;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const pendingPoints = useMemo(
    () =>
      series.map((b, i) => ({
        x: padLeft + (series.length > 1 ? (i / (series.length - 1)) * plotW : plotW / 2),
        y: padTop + plotH - (b.pending / maxY) * plotH,
        value: b.pending,
        label: b.label,
      })),
    [series, maxY, plotW, plotH]
  );

  const paidPoints = useMemo(
    () =>
      series.map((b, i) => ({
        x: padLeft + (series.length > 1 ? (i / (series.length - 1)) * plotW : plotW / 2),
        y: padTop + plotH - (b.paid / maxY) * plotH,
        value: b.paid,
        label: b.label,
      })),
    [series, maxY, plotW, plotH]
  );

  const pendingLine = useMemo(() => buildSmoothPath(pendingPoints), [pendingPoints]);
  const paidLine = useMemo(() => buildSmoothPath(paidPoints), [paidPoints]);
  const pendingArea = useMemo(() => {
    if (pendingPoints.length === 0) return "";
    const baseY = padTop + plotH;
    return `${pendingLine} L ${pendingPoints[pendingPoints.length - 1].x} ${baseY} L ${pendingPoints[0].x} ${baseY} Z`;
  }, [pendingLine, pendingPoints, plotH]);

  // Collaboration stage breakdown from real metrics (workspaces only)
  const stageSegments = useMemo(() => {
    const inProgress = Number(metrics?.activeCollaborations?.breakdown?.inProgress ?? 0) || 0;
    const underReview = Number(metrics?.activeCollaborations?.breakdown?.submitted ?? 0) || 0;
    const revisions = Number(metrics?.activeCollaborations?.breakdown?.revisionRequested ?? 0) || 0;
    const completed = Number(metrics?.completedCollaborations?.total ?? 0) || 0;

    return [
      { key: "inProgress", label: "In Progress", count: inProgress, color: "#F59E0B" },
      { key: "underReview", label: "Under Review", count: underReview, color: "#EC4899" },
      { key: "revisions", label: "Revisions", count: revisions, color: "#F59E0B" },
      { key: "completed", label: "Completed", count: completed, color: "#10B981" },
    ];
  }, [metrics]);

  const totalStages = useMemo(
    () => stageSegments.reduce((sum, seg) => sum + seg.count, 0),
    [stageSegments]
  );

  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const donutArcs = useMemo(() => {
    if (totalStages === 0) return [];
    let accumulated = 0;
    return stageSegments
      .filter((s) => s.count > 0)
      .map((seg) => {
        const fraction = seg.count / totalStages;
        const dashLength = fraction * circumference;
        const dashOffset = -accumulated * circumference;
        accumulated += fraction;
        return {
          ...seg,
          dashArray: `${dashLength} ${circumference - dashLength}`,
          dashOffset,
        };
      });
  }, [stageSegments, totalStages, circumference]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
      {/* LEFT (8 cols): Earnings & Pipeline Trend */}
      <div className="lg:col-span-8 bg-surface border border-border-theme rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <h3 className="font-serif font-medium text-lg sm:text-xl text-foreground">
            Earnings &amp; Pipeline Trend
          </h3>

          <div className="inline-flex items-center rounded-xl bg-surface-muted p-1 border border-border-theme">
            {["7D", "30D", "6M"].map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setRange(opt)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-all cursor-pointer ${
                  range === opt
                    ? "bg-foreground text-background shadow-2xs"
                    : "text-text-secondary hover:text-foreground"
                }`}
              >
                {opt}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-end gap-4 text-[11px] font-sans mb-2">
          <span className="inline-flex items-center gap-1.5 text-text-secondary">
            <span className="w-2 h-2 rounded-full bg-pink-500" />
            Estimated Pending
          </span>
          <span className="inline-flex items-center gap-1.5 text-text-secondary">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            Paid Earnings
          </span>
        </div>

        <div className="relative w-full">
          <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
            <defs>
              <linearGradient id="pendingAreaGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#EC4899" stopOpacity="0.28" />
                <stop offset="100%" stopColor="#EC4899" stopOpacity="0.02" />
              </linearGradient>
            </defs>

            {/* Y-axis grid & labels */}
            {[0, 0.25, 0.5, 0.75, 1].map((tick) => {
              const y = padTop + plotH - tick * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="currentColor"
                    strokeDasharray="3 3"
                    className="text-border-theme/70"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 3}
                    textAnchor="end"
                    className="fill-text-secondary text-[10px] font-sans"
                  >
                    {formatCompactAxis(tick * maxY)}
                  </text>
                </g>
              );
            })}

            {/* Area & Lines */}
            {pendingArea && <path d={pendingArea} fill="url(#pendingAreaGrad)" />}
            {pendingLine && (
              <path d={pendingLine} fill="none" stroke="#EC4899" strokeWidth="2.25" />
            )}
            {paidLine && (
              <path d={paidLine} fill="none" stroke="#10B981" strokeWidth="2.25" />
            )}

            {/* Interactive Hover Points & X-axis Labels */}
            {series.map((b, i) => {
              const pp = pendingPoints[i];
              const gp = paidPoints[i];
              return (
                <g
                  key={b.key}
                  onMouseEnter={() => setHoveredIdx(i)}
                  onMouseLeave={() => setHoveredIdx(null)}
                  className="cursor-pointer"
                >
                  <rect
                    x={pp.x - 18}
                    y={padTop}
                    width="36"
                    height={plotH}
                    fill="transparent"
                  />
                  <circle cx={pp.x} cy={pp.y} r={hoveredIdx === i ? 4.5 : 3} fill="#EC4899" />
                  <circle cx={gp.x} cy={gp.y} r={hoveredIdx === i ? 4.5 : 3} fill="#10B981" />
                  <text
                    x={pp.x}
                    y={height - 6}
                    textAnchor="middle"
                    className="fill-text-secondary text-[10px] font-sans"
                  >
                    {b.label}
                  </text>
                </g>
              );
            })}
          </svg>

          {hoveredIdx !== null && series[hoveredIdx] && (
            <div className="mt-2 flex items-center justify-between rounded-xl bg-surface-muted/80 border border-border-theme px-3 py-1.5 text-[11px] font-sans">
              <span className="font-semibold text-foreground">{series[hoveredIdx].label}</span>
              <div className="flex items-center gap-4">
                <span className="text-pink-600 dark:text-pink-400 font-medium">
                  Pending: {formatCurrency(series[hoveredIdx].pending, currency)}
                </span>
                <span className="text-emerald-600 dark:text-emerald-400 font-medium">
                  Paid: {formatCurrency(series[hoveredIdx].paid, currency)}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT (4 cols): Collaboration Breakdown Donut */}
      <div className="lg:col-span-4 bg-surface border border-border-theme rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col justify-between">
        <div className="mb-3">
          <h3 className="font-serif font-medium text-lg sm:text-xl text-foreground">
            Collaboration Breakdown
          </h3>
        </div>

        {(() => {
          const activeKey = hoveredArcKey || selectedArcKey;
          const activeSeg = activeKey ? stageSegments.find((s) => s.key === activeKey) : null;
          return (
            <div className="flex flex-col sm:flex-row items-center justify-center my-auto gap-6">
              {/* SVG Donut (Left) */}
              <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
                <svg className="w-full h-full -rotate-90" viewBox="0 0 140 140">
                  <circle
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="16"
                    className="text-surface-muted"
                  />
                  {donutArcs.map((arc) => {
                    const isFocused = activeKey === arc.key;
                    return (
                      <circle
                        key={arc.key}
                        cx="70"
                        cy="70"
                        r={radius}
                        fill="none"
                        stroke={arc.color}
                        strokeWidth={isFocused ? "19" : "16"}
                        strokeDasharray={arc.dashArray}
                        strokeDashoffset={arc.dashOffset}
                        strokeLinecap="butt"
                        className="transition-all duration-300 cursor-pointer"
                        onMouseEnter={() => setHoveredArcKey(arc.key)}
                        onMouseLeave={() => setHoveredArcKey(null)}
                        onClick={() =>
                          setSelectedArcKey((prev) => (prev === arc.key ? null : arc.key))
                        }
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center px-2">
                  <span className="text-2xl font-bold text-foreground tabular-nums leading-none">
                    {activeSeg ? activeSeg.count : `${totalStages} Total`}
                  </span>
                  <span className="text-[11px] text-text-secondary font-sans mt-1 truncate max-w-[90px]">
                    {activeSeg ? activeSeg.label : "Collaborations"}
                  </span>
                </div>
              </div>

              {/* Legend (Right) */}
              <div className="w-full sm:w-auto flex-1 space-y-2.5">
                {stageSegments
                  .filter((seg) => seg.count > 0 || seg.key === "inProgress" || seg.key === "underReview" || seg.key === "completed")
                  .map((seg) => {
                    const isFocused = activeKey === seg.key;
                    return (
                      <button
                        key={seg.key}
                        type="button"
                        onMouseEnter={() => setHoveredArcKey(seg.key)}
                        onMouseLeave={() => setHoveredArcKey(null)}
                        onClick={() =>
                          setSelectedArcKey((prev) => (prev === seg.key ? null : seg.key))
                        }
                        className={`w-full flex items-center justify-between gap-3 text-xs font-sans px-2.5 py-1.5 rounded-xl transition-colors cursor-pointer ${
                          isFocused ? "bg-surface-muted font-semibold text-foreground" : "hover:bg-surface-muted/50 text-text-secondary"
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: seg.color }}
                          />
                          <span className="truncate">{seg.label}</span>
                        </div>
                        <span className="font-semibold text-foreground tabular-nums">({seg.count})</span>
                      </button>
                    );
                  })}
              </div>
            </div>
          );
        })()}
      </div>
    </div>
  );
}
