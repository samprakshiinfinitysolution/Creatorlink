"use client";

import React from "react";

export default function PricingTrustedBrandsEditor({ data = {}, onChange }) {
  const categories = Array.isArray(data.categories) ? data.categories : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateCategory = (idx, value) => {
    const next = categories.map((item, i) => (i === idx ? value : item));
    updateField("categories", next);
  };

  const addCategory = () => {
    updateField("categories", [...categories, "New Niche"]);
  };

  const removeCategory = (idx) => {
    updateField(
      "categories",
      categories.filter((_, i) => i !== idx)
    );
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

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Niches ({categories.length})
          </span>
          <button
            type="button"
            onClick={addCategory}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Niche
          </button>
        </div>
        <div className="space-y-2">
          {categories.map((cat, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={typeof cat === "string" ? cat : cat?.name ?? ""}
                onChange={(e) => updateCategory(idx, e.target.value)}
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <button
                type="button"
                onClick={() => removeCategory(idx)}
                className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
