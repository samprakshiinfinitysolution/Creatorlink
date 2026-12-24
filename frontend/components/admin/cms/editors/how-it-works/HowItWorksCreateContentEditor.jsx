"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function HowItWorksCreateContentEditor({ data = {}, onChange }) {
  const [uploading, setUploading] = useState(false);
  const formatPills = Array.isArray(data.formatPills) ? data.formatPills : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axiosInstance.post("/admin/upload/image", fd);
      const url =
        res?.data?.data?.secureUrl ||
        res?.data?.data?.url ||
        res?.data?.secureUrl ||
        res?.data?.url;
      if (url) updateField("image", url);
    } catch (err) {
      console.error("Image upload failed:", err);
    } finally {
      setUploading(false);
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

      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Media Card Image
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={data.image ?? ""}
            onChange={(e) => updateField("image", e.target.value)}
            placeholder="https://..."
            className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
          <label className="px-3 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg cursor-pointer shrink-0">
            {uploading ? "Uploading..." : "Upload"}
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
          <ImageSizeGuide
            resolution="1000 × 960 px"
            aspectRatio="1:1 Portrait/Square"
            tip="Fits the Create Content showcase card (PNG / JPG / WebP)."
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Format Pills ({formatPills.length})
          </span>
          <button
            type="button"
            onClick={() => updateField("formatPills", [...formatPills, "New Format"])}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Pill
          </button>
        </div>
        <div className="space-y-2">
          {formatPills.map((pill, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={pill}
                onChange={(e) =>
                  updateField(
                    "formatPills",
                    formatPills.map((p, i) => (i === idx ? e.target.value : p))
                  )
                }
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <button
                type="button"
                onClick={() =>
                  updateField(
                    "formatPills",
                    formatPills.filter((_, i) => i !== idx)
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
          Overlay Card
        </span>
        <input
          type="text"
          value={data.overlayBadge ?? ""}
          onChange={(e) => updateField("overlayBadge", e.target.value)}
          placeholder="AUTHENTIC STORYTELLING"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.overlayTitle ?? ""}
          onChange={(e) => updateField("overlayTitle", e.target.value)}
          placeholder="From Idea to Content."
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.overlaySubtitle ?? ""}
          onChange={(e) => updateField("overlaySubtitle", e.target.value)}
          placeholder="Overlay Subtitle"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>
    </div>
  );
}
