"use client";

import React from "react";

export default function AboutPrinciplesEditor({ data = {}, onChange }) {
  const principles = Array.isArray(data.principles) ? data.principles : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updatePrinciple = (idx, field, value) => {
    const next = principles.map((p, i) => (i === idx ? { ...p, [field]: value } : p));
    updateField("principles", next);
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
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-2">
          Principle Cards ({principles.length})
        </span>
        <div className="space-y-3">
          {principles.map((p, idx) => (
            <div key={p.number || idx} className="p-2.5 border border-gray-200 rounded-lg space-y-1.5 bg-gray-50/40">
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={p.number ?? ""}
                  onChange={(e) => updatePrinciple(idx, "number", e.target.value)}
                  placeholder="01"
                  className="px-2 py-1 text-xs border border-gray-200 rounded bg-white text-center font-semibold"
                />
                <input
                  type="text"
                  value={p.title ?? ""}
                  onChange={(e) => updatePrinciple(idx, "title", e.target.value)}
                  placeholder="Title"
                  className="col-span-2 px-2 py-1 text-xs border border-gray-200 rounded bg-white font-medium"
                />
              </div>
              <input
                type="text"
                value={p.quote ?? ""}
                onChange={(e) => updatePrinciple(idx, "quote", e.target.value)}
                placeholder="Quote"
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white italic"
              />
              <textarea
                rows={2}
                value={p.description ?? ""}
                onChange={(e) => updatePrinciple(idx, "description", e.target.value)}
                placeholder="Description"
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
