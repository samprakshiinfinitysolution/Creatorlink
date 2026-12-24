"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function CreatorsDiscoveryEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const opportunities = Array.isArray(data.opportunities) ? data.opportunities : [];
  const tickerItems = Array.isArray(data.tickerItems) ? data.tickerItems : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateItem = (idx, field, value) => {
    const next = opportunities.map((item, i) =>
      i === idx ? { ...item, [field]: value } : item
    );
    updateField("opportunities", next);
  };

  const addItem = () => {
    updateField("opportunities", [
      ...opportunities,
      {
        id: `opp-${Date.now()}`,
        category: "NEW CATEGORY",
        badge: "FEATURED",
        title: "New Collaboration",
        subtitle: "1 Short Video + 2 Stories",
        image: "",
      },
    ]);
  };

  const removeItem = (idx) => {
    updateField(
      "opportunities",
      opportunities.filter((_, i) => i !== idx)
    );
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
      if (url) updateItem(idx, "image", url);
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

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Opportunity Cards ({opportunities.length})
          </span>
          <button
            type="button"
            onClick={addItem}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Card
          </button>
        </div>

        <div className="space-y-3">
          {opportunities.map((item, idx) => (
            <div key={item.id || idx} className="p-3 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={item.category ?? ""}
                  onChange={(e) => updateItem(idx, "category", e.target.value)}
                  placeholder="Category"
                  className="px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                />
                <input
                  type="text"
                  value={item.badge ?? ""}
                  onChange={(e) => updateItem(idx, "badge", e.target.value)}
                  placeholder="Badge"
                  className="px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                />
              </div>
              <input
                type="text"
                value={item.title ?? ""}
                onChange={(e) => updateItem(idx, "title", e.target.value)}
                placeholder="Title"
                className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
              <input
                type="text"
                value={item.subtitle ?? ""}
                onChange={(e) => updateItem(idx, "subtitle", e.target.value)}
                placeholder="Subtitle"
                className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.image ?? ""}
                  onChange={(e) => updateItem(idx, "image", e.target.value)}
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
                  resolution="600 × 900 px"
                  aspectRatio="2:3 Portrait"
                  tip="Fits the 4-column opportunity lookbook cards."
                />
                <button
                  type="button"
                  onClick={() => removeItem(idx)}
                  className="px-2 py-1.5 text-[11px] font-semibold text-red-600 hover:bg-red-50 rounded"
                >
                  ×
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 grid grid-cols-1 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Bottom CTA Text
          </label>
          <input
            type="text"
            value={data.ctaText ?? ""}
            onChange={(e) => updateField("ctaText", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Bottom CTA Link
          </label>
          <input
            type="text"
            value={data.ctaLink ?? ""}
            onChange={(e) => updateField("ctaLink", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Ticker Strip Items ({tickerItems.length})
          </span>
          <button
            type="button"
            onClick={() => updateField("tickerItems", [...tickerItems, "New ticker item."])}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Item
          </button>
        </div>
        <div className="space-y-2">
          {tickerItems.map((item, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={item}
                onChange={(e) =>
                  updateField(
                    "tickerItems",
                    tickerItems.map((t, i) => (i === idx ? e.target.value : t))
                  )
                }
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <button
                type="button"
                onClick={() =>
                  updateField(
                    "tickerItems",
                    tickerItems.filter((_, i) => i !== idx)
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
    </div>
  );
}
