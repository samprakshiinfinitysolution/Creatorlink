"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function CreatorsHeroEditor({ data = {}, onChange }) {
  const [uploadingField, setUploadingField] = useState(null);

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const handleImageUpload = async (field, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingField(field);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axiosInstance.post("/admin/upload/image", fd);
      const url =
        res?.data?.data?.secureUrl ||
        res?.data?.data?.url ||
        res?.data?.secureUrl ||
        res?.data?.url;
      if (url) updateField(field, url);
    } catch (err) {
      console.error("Image upload failed:", err);
    } finally {
      setUploadingField(null);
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
          placeholder="BUILT FOR CREATORS"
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
          placeholder="Turn Your Content Into Brand Partnerships."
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

      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Hero Main Image
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={data.mainImage ?? ""}
            onChange={(e) => updateField("mainImage", e.target.value)}
            placeholder="https://..."
            className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
          <label className="px-3 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg cursor-pointer shrink-0">
            {uploadingField === "mainImage" ? "Uploading..." : "Upload"}
            <input type="file" accept="image/*" onChange={(e) => handleImageUpload("mainImage", e)} className="hidden" />
          </label>
          <ImageSizeGuide
            resolution="1000 × 1100 px"
            aspectRatio="9:10 Portrait"
            tip="Main creator hero portrait card."
          />
        </div>
      </div>

      {[
        { key: "floatImage1", label: "Floating Image 1 (Top Left)" },
        { key: "floatImage2", label: "Floating Image 2 (Top Right)" },
        { key: "floatImage3", label: "Floating Image 3 (Bottom Right)" },
      ].map(({ key, label }) => (
        <div key={key}>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            {label}
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={data[key] ?? ""}
              onChange={(e) => updateField(key, e.target.value)}
              placeholder="https://..."
              className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
            />
            <label className="px-3 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg cursor-pointer shrink-0">
              {uploadingField === key ? "Uploading..." : "Upload"}
              <input type="file" accept="image/*" onChange={(e) => handleImageUpload(key, e)} className="hidden" />
            </label>
            <ImageSizeGuide
              resolution="400 × 300 px"
              aspectRatio="4:3 Thumbnail"
              tip="Floating collage card around the main portrait."
            />
          </div>
        </div>
      ))}
    </div>
  );
}
