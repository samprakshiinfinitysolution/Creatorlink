"use client";

import React from "react";

const DEFAULT_TESTIMONIALS = [
  { id: 1, name: "Nadine Rossi", role: "Marketing VP, D2C Lifestyle Brand", quote: '"We replaced fragmented agencies with CreatorLink. Finding the right creators for our campaign took under 48 hours. The content caliber and workflow are unmatched."', rating: 5 },
  { id: 2, name: "Félix Saint-Laurent", role: "Lifestyle & UGC Creator • 640K Reach", quote: '"CreatorLink completely transformed my creative business. Clear briefs, direct communication, and prompt payouts let me focus 100% on creating great content."', rating: 5 },
  { id: 3, name: "David H. Keller", role: "Head of Growth, Premium Brand", quote: '"Managing campaigns from brief to video submission and approvals in one place saved our team countless hours. The platform makes collaborations effortless."', rating: 5 },
];

export default function HomeSalonTestimonialsEditor({ data = {}, onChange }) {
  const items = Array.isArray(data.items) && data.items.length > 0 ? data.items : DEFAULT_TESTIMONIALS;

  const updateItem = (idx, field, value) => {
    const next = [...items];
    next[idx] = { ...(next[idx] || {}), [field]: value };
    onChange({ ...data, items: next });
  };

  const addItem = () =>
    onChange({
      ...data,
      items: [
        ...items,
        { id: Date.now(), name: "New Author", role: "Brand Partner", quote: '"Great experience!"', rating: 5 },
      ],
    });

  const removeItem = (idx) => onChange({ ...data, items: items.filter((_, i) => i !== idx) });

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Section Title</label>
        <input
          type="text"
          value={data.title || ""}
          onChange={(e) => onChange({ ...data, title: e.target.value })}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>

      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-gray-700 dark:text-foreground">
            Testimonials ({items.length})
          </label>
          <button
            type="button"
            onClick={addItem}
            className="px-2.5 py-1 rounded-lg bg-[#ff4f87]/10 text-[#ff4f87] text-[11px] font-semibold cursor-pointer"
          >
            + Add Testimonial
          </button>
        </div>

        {items.map((item, idx) => (
          <div key={item.id || idx} className="p-3 rounded-xl border border-gray-200 dark:border-border-theme space-y-2">
            <div className="flex items-center justify-between gap-2">
              <input
                type="text"
                placeholder="Author Name"
                value={item.name || ""}
                onChange={(e) => updateItem(idx, "name", e.target.value)}
                className="flex-1 px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
              />
              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="px-2 py-1 rounded-lg border border-rose-200 text-rose-600 text-xs cursor-pointer"
              >
                Remove
              </button>
            </div>
            <input
              type="text"
              placeholder="Role / Company"
              value={item.role || ""}
              onChange={(e) => updateItem(idx, "role", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
            <textarea
              rows={2}
              placeholder="Quote"
              value={item.quote || ""}
              onChange={(e) => updateItem(idx, "quote", e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-gray-200 dark:border-border-theme text-xs bg-transparent"
            />
          </div>
        ))}
      </div>
    </div>
  );
}
