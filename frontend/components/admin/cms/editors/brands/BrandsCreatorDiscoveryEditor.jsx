"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function BrandsCreatorDiscoveryEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const creators = Array.isArray(data.creators) ? data.creators : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateCreator = (idx, field, value) => {
    const next = creators.map((c, i) => (i === idx ? { ...c, [field]: value } : c));
    updateField("creators", next);
  };

  const addCreator = () => {
    updateField("creators", [
      ...creators,
      {
        id: `creator-${Date.now()}`,
        label: "New Creator Style",
        category: "Fashion & Lifestyle",
        services: "Reels & Photography",
        style: "Modern Aesthetic",
        image: "",
        imgHeight: "h-[300px] sm:h-[330px]",
        tiltClass: "",
        column: 1,
      },
    ]);
  };

  const removeCreator = (idx) => {
    updateField(
      "creators",
      creators.filter((_, i) => i !== idx)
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
      if (url) updateCreator(idx, "image", url);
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
            Creator Cards ({creators.length})
          </span>
          <button
            type="button"
            onClick={addCreator}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Card
          </button>
        </div>

        <div className="space-y-3">
          {creators.map((item, idx) => (
            <div key={item.id || idx} className="p-3 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.label ?? ""}
                  onChange={(e) => updateCreator(idx, "label", e.target.value)}
                  placeholder="Label (e.g. Fashion & Editorial)"
                  className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white font-medium"
                />
                <input
                  type="text"
                  value={item.category ?? ""}
                  onChange={(e) => updateCreator(idx, "category", e.target.value)}
                  placeholder="Category"
                  className="w-1/3 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                />
                <button
                  type="button"
                  onClick={() => removeCreator(idx)}
                  className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
                >
                  ×
                </button>
              </div>
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={item.style ?? ""}
                  onChange={(e) => updateCreator(idx, "style", e.target.value)}
                  placeholder="Style"
                  className="px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                />
                <input
                  type="text"
                  value={item.services ?? ""}
                  onChange={(e) => updateCreator(idx, "services", e.target.value)}
                  placeholder="Services"
                  className="px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={item.image ?? ""}
                  onChange={(e) => updateCreator(idx, "image", e.target.value)}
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
                  resolution="800 × 1000 px"
                  aspectRatio="4:5 Portrait"
                  tip="Fits tall Bento creator discovery cards cleanly."
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-3">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Brand Invite Panel (Column 4)
        </span>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Invite Eyebrow
          </label>
          <input
            type="text"
            value={data.inviteEyebrow ?? "READY TO FIND YOUR CREATIVE PARTNER?"}
            onChange={(e) => updateField("inviteEyebrow", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Invite Title
          </label>
          <input
            type="text"
            value={data.inviteTitle ?? "Your Next Creator Collaboration Starts Here."}
            onChange={(e) => updateField("inviteTitle", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Invite Subtitle
          </label>
          <textarea
            rows={2}
            value={
              data.inviteSubtitle ??
              "Explore creator profiles, understand their creative style and find potential partners for your next campaign."
            }
            onChange={(e) => updateField("inviteSubtitle", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.inviteCtaText ?? "Join as a Brand"}
            onChange={(e) => updateField("inviteCtaText", e.target.value)}
            placeholder="CTA Text (e.g. Join as a Brand)"
            className="px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
          <input
            type="text"
            value={data.inviteCtaLink ?? "/signup?role=brand"}
            onChange={(e) => updateField("inviteCtaLink", e.target.value)}
            placeholder="CTA Link (e.g. /signup?role=brand)"
            className="px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>
    </div>
  );
}
