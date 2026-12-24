"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function AboutHeroEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const slides = Array.isArray(data.slides) ? data.slides : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateSlide = (idx, field, value) => {
    const next = slides.map((s, i) => (i === idx ? { ...s, [field]: value } : s));
    updateField("slides", next);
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
      if (url) updateSlide(idx, "image", url);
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
            Secondary CTA Text
          </label>
          <input
            type="text"
            value={data.secondaryCtaText ?? ""}
            onChange={(e) => updateField("secondaryCtaText", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-2">
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Supporting Line &amp; Value Pillars
        </label>
        <input
          type="text"
          value={data.supportingLine ?? ""}
          onChange={(e) => updateField("supportingLine", e.target.value)}
          placeholder="One platform. Two sides. More opportunities to create together."
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
        <div className="grid grid-cols-1 gap-2">
          {(Array.isArray(data.pillars) ? data.pillars : []).map((pillar, idx) => (
            <input
              key={idx}
              type="text"
              value={pillar}
              onChange={(e) =>
                updateField(
                  "pillars",
                  data.pillars.map((p, i) => (i === idx ? e.target.value : p))
                )
              }
              className="px-2 py-1.5 text-xs border border-gray-200 rounded-lg"
            />
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-2">
          Journey Slider Cards ({slides.length})
        </span>
        <div className="space-y-3">
          {slides.map((slide, idx) => (
            <div key={slide.id || idx} className="p-2.5 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={slide.phase ?? ""}
                  onChange={(e) => updateSlide(idx, "phase", e.target.value)}
                  placeholder="PHASE 01"
                  className="px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <input
                  type="text"
                  value={slide.badge ?? ""}
                  onChange={(e) => updateSlide(idx, "badge", e.target.value)}
                  placeholder="Badge"
                  className="px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
              </div>
              <input
                type="text"
                value={slide.title ?? ""}
                onChange={(e) => updateSlide(idx, "title", e.target.value)}
                placeholder="Slide Title"
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white font-medium"
              />
              <textarea
                rows={2}
                value={slide.subtitle ?? ""}
                onChange={(e) => updateSlide(idx, "subtitle", e.target.value)}
                placeholder="Slide Subtitle"
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={slide.image ?? ""}
                  onChange={(e) => updateSlide(idx, "image", e.target.value)}
                  placeholder="Image URL"
                  className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <label className="px-2.5 py-1 text-[11px] font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded cursor-pointer shrink-0">
                  {uploadingIdx === idx ? "..." : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => handleImageUpload(idx, e)}
                    className="hidden"
                  />
                </label>
                <ImageSizeGuide
                  resolution="900 × 1000 px"
                  aspectRatio="9:10 Portrait"
                  tip="Background image for the About Hero journey slider."
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
