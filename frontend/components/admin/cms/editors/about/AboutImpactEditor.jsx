"use client";

import React from "react";

export default function AboutImpactEditor({ data = {}, onChange }) {
  const cards = Array.isArray(data.cards) ? data.cards : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateCard = (idx, field, value) => {
    const next = cards.map((c, i) => (i === idx ? { ...c, [field]: value } : c));
    updateField("cards", next);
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
          Community Cards ({cards.length})
        </span>
        <div className="space-y-3">
          {cards.map((card, idx) => (
            <div key={card.id || idx} className="p-2.5 border border-gray-200 rounded-lg space-y-1.5 bg-gray-50/40">
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={card.badge ?? ""}
                  onChange={(e) => updateCard(idx, "badge", e.target.value)}
                  placeholder="FOR CREATORS"
                  className="px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <input
                  type="text"
                  value={card.title ?? ""}
                  onChange={(e) => updateCard(idx, "title", e.target.value)}
                  placeholder="Title"
                  className="px-2 py-1 text-xs border border-gray-200 rounded bg-white font-medium"
                />
              </div>
              <textarea
                rows={2}
                value={card.description ?? ""}
                onChange={(e) => updateCard(idx, "description", e.target.value)}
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
