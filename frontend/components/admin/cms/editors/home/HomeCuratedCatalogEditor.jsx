"use client";

import React from "react";

export default function HomeCuratedCatalogEditor({ data = {}, onChange }) {
  const update = (field, value) => onChange({ ...data, [field]: value });

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Headline</label>
        <textarea
          rows={3}
          value={data.title || ""}
          onChange={(e) => update("title", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-1 gap-3">
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">CTA Button Text</label>
          <input
            type="text"
            value={data.ctaText || ""}
            onChange={(e) => update("ctaText", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">CTA Link</label>
          <input
            type="text"
            value={data.ctaLink || "/creators"}
            onChange={(e) => update("ctaLink", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
      </div>
    </div>
  );
}
