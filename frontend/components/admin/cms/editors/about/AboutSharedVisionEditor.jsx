"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function AboutSharedVisionEditor({ data = {}, onChange }) {
  const [uploading, setUploading] = useState(false);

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
          Quote
        </label>
        <input
          type="text"
          value={data.quote ?? ""}
          onChange={(e) => updateField("quote", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Vision Image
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
            resolution="900 × 720 px"
            aspectRatio="5:4 Landscape"
            tip="Fits cleanly inside the rounded Vision card without cropping."
          />
        </div>
      </div>
    </div>
  );
}
