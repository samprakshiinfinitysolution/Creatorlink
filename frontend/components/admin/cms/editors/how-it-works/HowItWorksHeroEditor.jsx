"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function HowItWorksHeroEditor({ data = {}, onChange }) {
  const [uploading, setUploading] = useState(false);
  const pills = Array.isArray(data.pills) ? data.pills : [];
  const update = (field, value) => onChange({ ...data, [field]: value });

  const handleImageUpload = async (file) => {
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axiosInstance.post("/admin/upload/image", fd);
      const url = res?.data?.data?.url || res?.data?.data?.secureUrl || res?.data?.url || res?.data?.secureUrl;
      if (url) update("imageUrl", url);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Eyebrow</label>
        <input
          type="text"
          value={data.eyebrow ?? "HOW CREATORLINK WORKS"}
          onChange={(e) => update("eyebrow", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Headline</label>
        <input
          type="text"
          value={data.title ?? "Great Collaborations Start With the Right Connection."}
          onChange={(e) => update("title", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Subtitle</label>
        <textarea
          rows={3}
          value={data.subtitle ?? "CreatorLink brings brands and creators together to turn ideas into meaningful collaborations."}
          onChange={(e) => update("subtitle", e.target.value)}
          className="w-full px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
        />
      </div>
      <div className="space-y-1.5">
        <label className="block text-xs font-semibold text-gray-700 dark:text-foreground">Hero Image</label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={data.imageUrl ?? ""}
            onChange={(e) => update("imageUrl", e.target.value)}
            className="flex-1 px-3 py-2 rounded-xl border border-gray-200 dark:border-border-theme text-xs bg-transparent"
          />
          <label className="px-3 py-2 rounded-xl bg-gray-100 dark:bg-white/10 text-xs font-semibold cursor-pointer">
            <span>{uploading ? "Uploading..." : "Upload"}</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => handleImageUpload(e.target.files?.[0])}
            />
          </label>
          <ImageSizeGuide
            resolution="1200 × 1080 px"
            aspectRatio="10:9 Landscape"
            tip="Main studio image in the How It Works Hero (PNG / JPG / WebP)."
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Floating Pills ({pills.length})
          </span>
          <button
            type="button"
            onClick={() => updateField("pills", [...pills, "NEW PILL"])}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Pill
          </button>
        </div>
        <div className="space-y-2">
          {pills.map((pill, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={pill}
                onChange={(e) =>
                  updateField(
                    "pills",
                    pills.map((p, i) => (i === idx ? e.target.value : p))
                  )
                }
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <button
                type="button"
                onClick={() =>
                  updateField(
                    "pills",
                    pills.filter((_, i) => i !== idx)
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
          Floating Campaign Card
        </span>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.cardEyebrow ?? ""}
            onChange={(e) => updateField("cardEyebrow", e.target.value)}
            placeholder="SHARED CAMPAIGN"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.cardStatus ?? ""}
            onChange={(e) => updateField("cardStatus", e.target.value)}
            placeholder="CONNECTED"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
        <input
          type="text"
          value={data.cardTitle ?? ""}
          onChange={(e) => updateField("cardTitle", e.target.value)}
          placeholder="Product Launch & Creative Storytelling"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.cardSubtitle ?? ""}
          onChange={(e) => updateField("cardSubtitle", e.target.value)}
          placeholder="Authentic Reach · Agreed Deliverables"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-2">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          CTA Buttons &amp; Helper Text
        </span>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.primaryCtaText ?? ""}
            onChange={(e) => updateField("primaryCtaText", e.target.value)}
            placeholder="Explore Creators"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.primaryCtaLink ?? ""}
            onChange={(e) => updateField("primaryCtaLink", e.target.value)}
            placeholder="/creators"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.secondaryCtaText ?? ""}
            onChange={(e) => updateField("secondaryCtaText", e.target.value)}
            placeholder="Join as a Creator"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.secondaryCtaLink ?? ""}
            onChange={(e) => updateField("secondaryCtaLink", e.target.value)}
            placeholder="/signup?role=creator"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
        <input
          type="text"
          value={data.helperText ?? ""}
          onChange={(e) => updateField("helperText", e.target.value)}
          placeholder="One platform. Two sides. Endless possibilities to create together."
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>
    </div>
  );
}
