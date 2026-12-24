"use client";

import React from "react";

export default function HomeCollaborationCtaEditor({ data = {}, onChange }) {
  const update = (field, value) => onChange({ ...data, [field]: value });

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Eyebrow</label>
        <input
          type="text"
          value={data.eyebrow || ""}
          onChange={(e) => update("eyebrow", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Headline</label>
        <input
          type="text"
          value={data.title || ""}
          onChange={(e) => update("title", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Subtitle</label>
        <textarea
          rows={3}
          value={data.subtitle || ""}
          onChange={(e) => update("subtitle", e.target.value)}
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
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Secondary CTA Text</label>
          <input
            type="text"
            value={data.secondaryCtaText ?? "Join as a Creator"}
            onChange={(e) => update("secondaryCtaText", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
        <div className="space-y-1.5">
          <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Secondary CTA Link</label>
          <input
            type="text"
            value={data.secondaryCtaLink ?? "/signup?role=creator"}
            onChange={(e) => update("secondaryCtaLink", e.target.value)}
            className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
        </div>
      </div>
    </div>
  );
}
