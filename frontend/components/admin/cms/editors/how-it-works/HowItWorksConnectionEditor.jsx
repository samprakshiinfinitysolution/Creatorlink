"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function HowItWorksConnectionEditor({ data = {}, onChange }) {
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
          Brand Card Image
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={data.brandImage ?? ""}
            onChange={(e) => updateField("brandImage", e.target.value)}
            placeholder="https://..."
            className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
          <label className="px-3 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg cursor-pointer shrink-0">
            {uploadingField === "brandImage" ? "Uploading..." : "Upload"}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleImageUpload("brandImage", e)}
              className="hidden"
            />
          </label>
          <ImageSizeGuide
            resolution="900 × 506 px"
            aspectRatio="16:9 Landscape"
            tip="Brand connection card visual."
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Creator Card Image
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={data.creatorImage ?? ""}
            onChange={(e) => updateField("creatorImage", e.target.value)}
            placeholder="https://..."
            className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
          <label className="px-3 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg cursor-pointer shrink-0">
            {uploadingField === "creatorImage" ? "Uploading..." : "Upload"}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => handleImageUpload("creatorImage", e)}
              className="hidden"
            />
          </label>
          <ImageSizeGuide
            resolution="900 × 506 px"
            aspectRatio="16:9 Landscape"
            tip="Creator connection card visual."
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-2">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Center Connect Badge
        </span>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.connectLabel ?? "CONNECT"}
            onChange={(e) => updateField("connectLabel", e.target.value)}
            placeholder="CONNECT"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.connectSublabel ?? "Direct 1:1 Dialogue"}
            onChange={(e) => updateField("connectSublabel", e.target.value)}
            placeholder="Direct 1:1 Dialogue"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-2">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Brand Card Content
        </span>
        <input
          type="text"
          value={data.brandEyebrow ?? "FOR BRANDS · THE INITIATOR"}
          onChange={(e) => updateField("brandEyebrow", e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.brandTitle ?? "Reach Out with Context"}
          onChange={(e) => updateField("brandTitle", e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <textarea
          rows={2}
          value={data.brandDescription ?? "Contact creators directly with your campaign brief, clear ideas and key requirements."}
          onChange={(e) => updateField("brandDescription", e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.brandOverlayPill ?? "Share Campaign Brief"}
          onChange={(e) => updateField("brandOverlayPill", e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-2">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Creator Card Content
        </span>
        <input
          type="text"
          value={data.creatorEyebrow ?? "FOR CREATORS · THE COLLABORATOR"}
          onChange={(e) => updateField("creatorEyebrow", e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.creatorTitle ?? "Explore Brand Opportunities"}
          onChange={(e) => updateField("creatorTitle", e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <textarea
          rows={2}
          value={data.creatorDescription ?? "Review campaigns, share your creative feedback and discuss how to bring your perspective to life."}
          onChange={(e) => updateField("creatorDescription", e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.creatorOverlayPill ?? "Send Feedback"}
          onChange={(e) => updateField("creatorOverlayPill", e.target.value)}
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>
    </div>
  );
}
