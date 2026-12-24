"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function HowItWorksMosaicEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const cards = Array.isArray(data.cards) ? data.cards : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateCard = (idx, field, value) => {
    const next = cards.map((c, i) => (i === idx ? { ...c, [field]: value } : c));
    updateField("cards", next);
  };

  const handleImageUpload = async (idx, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIdx(idx);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axiosInstance.post("/admin/upload/image", fd);
      const url =
        res?.data?.data?.secureUrl ||
        res?.data?.data?.url ||
        res?.data?.secureUrl ||
        res?.data?.url;
      if (url) updateCard(idx, "image", url);
    } catch (err) {
      console.error("Image upload failed:", err);
    } finally {
      setUploadingIdx(null);
    }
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
          rows={2}
          value={data.subtitle ?? ""}
          onChange={(e) => updateField("subtitle", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>

      <div className="flex items-center justify-between pt-2 border-t border-gray-100">
        <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Mosaic Cards ({cards.length})
        </span>
        <button
          type="button"
          onClick={() =>
            updateField("cards", [
              ...cards,
              {
                id: Date.now(),
                badge: "NEW BADGE",
                title: "New Card",
                description: "Card description.",
                image: "",
                alt: "Showcase",
              },
            ])
          }
          className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
        >
          + Add Card
        </button>
      </div>

      <div className="space-y-3">
        {cards.map((card, idx) => (
          <div key={card.id || idx} className="p-3 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={card.badge ?? ""}
                onChange={(e) => updateCard(idx, "badge", e.target.value)}
                placeholder="Badge"
                className="w-1/2 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
              <input
                type="text"
                value={card.title ?? ""}
                onChange={(e) => updateCard(idx, "title", e.target.value)}
                placeholder="Title"
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white font-medium"
              />
              <button
                type="button"
                onClick={() =>
                  updateField(
                    "cards",
                    cards.filter((_, i) => i !== idx)
                  )
                }
                className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
              >
                ×
              </button>
            </div>
            <textarea
              rows={2}
              value={card.description ?? ""}
              onChange={(e) => updateCard(idx, "description", e.target.value)}
              placeholder="Description"
              className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
            />
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={card.image ?? ""}
                onChange={(e) => updateCard(idx, "image", e.target.value)}
                placeholder="Image URL"
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
              <label className="px-2.5 py-1.5 text-[11px] font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded cursor-pointer shrink-0">
                {uploadingIdx === idx ? "..." : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => handleImageUpload(idx, e)}
                  className="hidden"
                />
              </label>
              <ImageSizeGuide
                resolution="800 × 600 px"
                aspectRatio="4:3 Landscape"
                tip="Fits the 3-column community mosaic cards."
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
