"use client";

import React from "react";

const DEFAULT_METRICS = [
  { tag: "PERFORMANCE", value: "+340%", label: "Avg Campaign ROI" },
  { tag: "AUDITED", value: "18.2M", label: "Audited Reach" },
  { tag: "SLA GUARANTEED", value: "99.4%", label: "On-Time Delivery" },
  { tag: "TOTAL VOLUME", value: "₹2.5Cr+", label: "Campaigns Powered" },
];

export default function HomeEnterpriseLuxuryEditor({ data = {}, onChange }) {
  const update = (field, value) => onChange({ ...data, [field]: value });
  const metrics = Array.isArray(data.metrics) && data.metrics.length > 0 ? data.metrics : DEFAULT_METRICS;

  const updateMetric = (idx, field, value) => {
    const next = [...metrics];
    next[idx] = { ...(next[idx] || {}), [field]: value };
    update("metrics", next);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Eyebrow</label>
        <input
          type="text"
          value={data.eyebrow ?? "FOR BRANDS & ENTERPRISES"}
          onChange={(e) => update("eyebrow", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Headline</label>
        <input
          type="text"
          value={data.title ?? "Brands, meet your creative advantage."}
          onChange={(e) => update("title", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Subtitle</label>
        <textarea
          rows={3}
          value={data.subtitle ?? "Eliminate weeks of messy agency emails. Discover creators, launch campaigns, review content, and manage collaborations in one place."}
          onChange={(e) => update("subtitle", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>

      <div className="space-y-2.5 pt-2 border-t border-gray-200 dark:border-border-theme">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">
          Metric Cards ({metrics.length})
        </label>
        {metrics.map((m, idx) => (
          <div key={idx} className="grid grid-cols-1 gap-2 p-2.5 rounded-xl border border-gray-200 dark:border-border-theme">
            <input
              type="text"
              placeholder="Tag"
              value={m.tag || ""}
              onChange={(e) => updateMetric(idx, "tag", e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
            <input
              type="text"
              placeholder="Value"
              value={m.value || ""}
              onChange={(e) => updateMetric(idx, "value", e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
            <input
              type="text"
              placeholder="Label"
              value={m.label || ""}
              onChange={(e) => updateMetric(idx, "label", e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
          </div>
        ))}
      </div>

      <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-border-theme">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Bottom Banner Title</label>
          <input
            type="text"
            value={data.bannerTitle ?? "Launch high-impact brand campaigns in minutes."}
            onChange={(e) => update("bannerTitle", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Bottom Banner Subtitle</label>
          <input
            type="text"
            value={data.bannerSubtitle ?? "The all-in-one platform from creator discovery to content approval and delivery."}
            onChange={(e) => update("bannerSubtitle", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">CTA Button Text</label>
          <input
            type="text"
            value={data.ctaText ?? "Launch Your Campaign"}
            onChange={(e) => update("ctaText", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
      </div>
    </div>
  );
}
