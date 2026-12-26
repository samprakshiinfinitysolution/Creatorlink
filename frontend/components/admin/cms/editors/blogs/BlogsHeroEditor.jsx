"use client";

import React from "react";

export default function BlogsHeroEditor({ data = {}, onChange }) {
  const updateField = (field, value) => onChange({ ...data, [field]: value });

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">Eyebrow</label>
        <input
          type="text"
          value={data.eyebrow ?? ""}
          onChange={(e) => updateField("eyebrow", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Headline Prefix
        </label>
        <input
          type="text"
          value={data.titlePrefix ?? ""}
          onChange={(e) => updateField("titlePrefix", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-[#ff4f87] uppercase tracking-wider mb-1">
          Highlighted Word
        </label>
        <input
          type="text"
          value={data.titleHighlight ?? ""}
          onChange={(e) => updateField("titleHighlight", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-pink-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Headline Suffix
        </label>
        <input
          type="text"
          value={data.titleSuffix ?? ""}
          onChange={(e) => updateField("titleSuffix", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">Subtitle</label>
        <textarea
          rows={3}
          value={data.subtitle ?? ""}
          onChange={(e) => updateField("subtitle", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Search Placeholder
        </label>
        <input
          type="text"
          value={data.searchPlaceholder ?? ""}
          onChange={(e) => updateField("searchPlaceholder", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
    </div>
  );
}
