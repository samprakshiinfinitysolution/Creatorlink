"use client";

import React from "react";

export default function HowItWorksFinalCtaEditor({ data = {}, onChange }) {
  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Eyebrow
        </label>
        <input
          type="text"
          value={data.eyebrow ?? ""}
          onChange={(e) => updateField("eyebrow", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Headline
        </label>
        <input
          type="text"
          value={data.title ?? ""}
          onChange={(e) => updateField("title", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Subtitle
        </label>
        <textarea
          rows={3}
          value={data.subtitle ?? ""}
          onChange={(e) => updateField("subtitle", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>

      <div className="grid grid-cols-1 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Primary CTA Text
          </label>
          <input
            type="text"
            value={data.primaryCtaText ?? ""}
            onChange={(e) => updateField("primaryCtaText", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Primary CTA Link
          </label>
          <input
            type="text"
            value={data.primaryCtaLink ?? ""}
            onChange={(e) => updateField("primaryCtaLink", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Secondary CTA Text
          </label>
          <input
            type="text"
            value={data.secondaryCtaText ?? ""}
            onChange={(e) => updateField("secondaryCtaText", e.target.value)}
            placeholder="Explore Creators"
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Secondary CTA Link
          </label>
          <input
            type="text"
            value={data.secondaryCtaLink ?? ""}
            onChange={(e) => updateField("secondaryCtaLink", e.target.value)}
            placeholder="/creators"
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Footer Tagline
        </label>
        <input
          type="text"
          value={data.footerText ?? ""}
          onChange={(e) => updateField("footerText", e.target.value)}
          placeholder="Discover opportunities. Connect with people. Create together."
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
    </div>
  );
}
