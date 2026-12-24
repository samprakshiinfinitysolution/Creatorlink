"use client";

import React from "react";

export default function HomeCreatorShowcaseEditor({ data = {}, onChange }) {
  const update = (field, value) => onChange({ ...data, [field]: value });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-1 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Headline Prefix</label>
          <input
            type="text"
            value={data.titlePrefix ?? "Where Brands &"}
            onChange={(e) => update("titlePrefix", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-[#ff4f87]">Highlighted Word (Gradient)</label>
          <input
            type="text"
            value={data.titleHighlight ?? "Creators"}
            onChange={(e) => update("titleHighlight", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-pink-200 dark:border-pink-500/30 text-xs bg-transparent"
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Headline Suffix (Line 2)</label>
        <input
          type="text"
          value={data.titleSuffix ?? "Build Powerful Collaborations."}
          onChange={(e) => update("titleSuffix", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-1 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Primary CTA Text</label>
          <input
            type="text"
            value={data.primaryCtaText || "Find Creators"}
            onChange={(e) => update("primaryCtaText", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Primary CTA Link</label>
          <input
            type="text"
            value={data.primaryCtaLink || "/creators"}
            onChange={(e) => update("primaryCtaLink", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-1 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Secondary CTA Text</label>
          <input
            type="text"
            value={data.secondaryCtaText || "Explore Opportunities"}
            onChange={(e) => update("secondaryCtaText", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Secondary CTA Link</label>
          <input
            type="text"
            value={data.secondaryCtaLink || "/campaigns"}
            onChange={(e) => update("secondaryCtaLink", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
      </div>
    </div>
  );
}
