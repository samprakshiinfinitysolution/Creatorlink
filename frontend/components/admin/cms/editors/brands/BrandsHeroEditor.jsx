"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

const DEFAULT_BENTO_CARDS = [
  {
    id: "lifestyle",
    title: "Lifestyle & Travel",
    subtitle: "Curated Visuals",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054698/creatorlink/public/avatars/gye9m9prpdv81gc9ipkp.webp",
  },
  {
    id: "culinary",
    title: "Culinary & Interior",
    subtitle: "Food & Design",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054706/creatorlink/public/avatars/qvmu4uqdqpexdchfnvys.webp",
  },
  {
    id: "beauty",
    title: "Beauty & Skincare",
    subtitle: "Available for Campaigns",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054701/creatorlink/public/avatars/qooau1mzc4okikpsrqri.webp",
  },
  {
    id: "fashion",
    title: "Fashion & Style",
    subtitle: "Original Content",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054710/creatorlink/public/avatars/ra9dirifievmiawd57yl.webp",
  },
];

export default function BrandsHeroEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const bentoCards =
    Array.isArray(data.creatorCards) && data.creatorCards.length > 0
      ? data.creatorCards
      : DEFAULT_BENTO_CARDS;

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateCard = (idx, field, value) => {
    const next = bentoCards.map((c, i) => (i === idx ? { ...c, [field]: value } : c));
    updateField("creatorCards", next);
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

      <div className="pt-2 border-t border-gray-100 space-y-3">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Hero Bento Cards ({bentoCards.length})
        </span>
        {bentoCards.map((card, idx) => (
          <div key={card.id || idx} className="p-3 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
            <div className="grid grid-cols-1 gap-2">
              <input
                type="text"
                value={card.title ?? ""}
                onChange={(e) => updateCard(idx, "title", e.target.value)}
                placeholder="Card Title (e.g. Lifestyle & Travel)"
                className="px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white font-medium"
              />
              <input
                type="text"
                value={card.subtitle ?? ""}
                onChange={(e) => updateCard(idx, "subtitle", e.target.value)}
                placeholder="Card Subtitle (e.g. Curated Visuals)"
                className="px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
            </div>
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
                resolution="640 × 560 px"
                aspectRatio="4:3 Bento Card"
                tip="Fits the 4 floating Bento cards on the right side of Brands Hero."
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
