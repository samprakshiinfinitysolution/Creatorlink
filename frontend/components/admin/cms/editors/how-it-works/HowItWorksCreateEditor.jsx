"use client";

import React from "react";

export default function HowItWorksCreateEditor({ data = {}, onChange }) {
  const leftPoints = Array.isArray(data.leftPoints) ? data.leftPoints : [];
  const briefStats = Array.isArray(data.briefStats) ? data.briefStats : [];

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

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Left Points ({leftPoints.length})
          </span>
          <button
            type="button"
            onClick={() => updateField("leftPoints", [...leftPoints, "New point."])}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Point
          </button>
        </div>
        <div className="space-y-2">
          {leftPoints.map((pt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={pt}
                onChange={(e) =>
                  updateField(
                    "leftPoints",
                    leftPoints.map((p, i) => (i === idx ? e.target.value : p))
                  )
                }
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <button
                type="button"
                onClick={() =>
                  updateField(
                    "leftPoints",
                    leftPoints.filter((_, i) => i !== idx)
                  )
                }
                className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-2">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Campaign Brief Card
        </span>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.briefTitle ?? ""}
            onChange={(e) => updateField("briefTitle", e.target.value)}
            placeholder="Build Your Campaign Brief"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.briefBadge ?? ""}
            onChange={(e) => updateField("briefBadge", e.target.value)}
            placeholder="CLEAR BRIEF"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
        <input
          type="text"
          value={data.briefSubtitle ?? ""}
          onChange={(e) => updateField("briefSubtitle", e.target.value)}
          placeholder="Brief subtitle"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <div className="space-y-2 pt-1">
          {briefStats.map((st, idx) => (
            <div key={st.id || idx} className="grid grid-cols-1 gap-2">
              <input
                type="text"
                value={st.label ?? ""}
                onChange={(e) =>
                  updateField(
                    "briefStats",
                    briefStats.map((s, i) => (i === idx ? { ...s, label: e.target.value } : s))
                  )
                }
                placeholder="Label"
                className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <input
                type="text"
                value={st.value ?? ""}
                onChange={(e) =>
                  updateField(
                    "briefStats",
                    briefStats.map((s, i) => (i === idx ? { ...s, value: e.target.value } : s))
                  )
                }
                placeholder="Value"
                className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
            </div>
          ))}
        </div>
        <input
          type="text"
          value={data.requirementsLabel ?? ""}
          onChange={(e) => updateField("requirementsLabel", e.target.value)}
          placeholder="CREATIVE REQUIREMENTS"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <textarea
          rows={2}
          value={data.requirementsText ?? ""}
          onChange={(e) => updateField("requirementsText", e.target.value)}
          placeholder="Requirements text"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>
    </div>
  );
}
