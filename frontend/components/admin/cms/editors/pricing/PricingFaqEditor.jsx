"use client";

import React from "react";

export default function PricingFaqEditor({ data = {}, onChange }) {
  const items = Array.isArray(data.items) ? data.items : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateItem = (idx, field, value) => {
    const next = items.map((item, i) =>
      i === idx ? { ...item, [field]: value } : item
    );
    updateField("items", next);
  };

  const addItem = () => {
    updateField("items", [
      ...items,
      { id: Date.now(), question: "New Question?", answer: "Answer here." },
    ]);
  };

  const removeItem = (idx) => {
    updateField(
      "items",
      items.filter((_, i) => i !== idx)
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

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            FAQ Items ({items.length})
          </span>
          <button
            type="button"
            onClick={addItem}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add FAQ
          </button>
        </div>

        <div className="space-y-3">
          {items.map((item, idx) => (
            <div key={item.id || idx} className="p-3 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.question ?? ""}
                  onChange={(e) => updateItem(idx, "question", e.target.value)}
                  placeholder="Question"
                  className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white font-medium"
                />
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
                >
                  ×
                </button>
              </div>
              <textarea
                rows={2}
                value={item.answer ?? ""}
                onChange={(e) => updateItem(idx, "answer", e.target.value)}
                placeholder="Answer"
                className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
