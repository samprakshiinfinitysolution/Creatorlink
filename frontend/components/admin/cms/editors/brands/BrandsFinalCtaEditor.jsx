"use client";

import React from "react";

export default function BrandsFinalCtaEditor({ data = {}, onChange }) {
  const milestones = Array.isArray(data.milestones) ? data.milestones : [];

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
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Milestone Cards ({milestones.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("milestones", [
                ...milestones,
                {
                  id: Date.now(),
                  number: String(milestones.length + 1).padStart(2, "0"),
                  title: "New Milestone",
                  detail: "Milestone description.",
                },
              ])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Milestone
          </button>
        </div>
        <div className="space-y-2.5">
          {milestones.map((m, idx) => (
            <div key={m.id || idx} className="p-2.5 border border-gray-200 rounded-lg space-y-1.5 bg-gray-50/40">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={m.number ?? ""}
                  onChange={(e) =>
                    updateField(
                      "milestones",
                      milestones.map((item, i) => (i === idx ? { ...item, number: e.target.value } : item))
                    )
                  }
                  placeholder="01"
                  className="w-12 px-2 py-1 text-xs border border-gray-200 rounded bg-white text-center font-semibold"
                />
                <input
                  type="text"
                  value={m.title ?? ""}
                  onChange={(e) =>
                    updateField(
                      "milestones",
                      milestones.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                    )
                  }
                  placeholder="Title"
                  className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white font-medium"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateField(
                      "milestones",
                      milestones.filter((_, i) => i !== idx)
                    )
                  }
                  className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
                >
                  ×
                </button>
              </div>
              <input
                type="text"
                value={m.detail ?? ""}
                onChange={(e) =>
                  updateField(
                    "milestones",
                    milestones.map((item, i) => (i === idx ? { ...item, detail: e.target.value } : item))
                  )
                }
                placeholder="Detail"
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
