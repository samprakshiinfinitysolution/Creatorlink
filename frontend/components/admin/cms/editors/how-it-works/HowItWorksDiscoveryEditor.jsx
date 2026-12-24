"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function HowItWorksDiscoveryEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const creators = Array.isArray(data.creators) ? data.creators : [];
  const bulletPoints = Array.isArray(data.bulletPoints) ? data.bulletPoints : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateCreator = (idx, field, value) => {
    const next = creators.map((c, i) => (i === idx ? { ...c, [field]: value } : c));
    updateField("creators", next);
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

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Creator Preview Cards ({creators.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("creators", [
                ...creators,
                { id: Date.now(), name: "New Creator", niche: "Niche", tag: "Tag", image: "" },
              ])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Creator
          </button>
        </div>
        <div className="space-y-3">
          {creators.map((c, idx) => (
            <div key={c.id || idx} className="p-2.5 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={c.name ?? ""}
                  onChange={(e) => updateCreator(idx, "name", e.target.value)}
                  placeholder="Name"
                  className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white font-medium"
                />
                <input
                  type="text"
                  value={c.tag ?? ""}
                  onChange={(e) => updateCreator(idx, "tag", e.target.value)}
                  placeholder="Tag"
                  className="w-24 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateField(
                      "creators",
                      creators.filter((_, i) => i !== idx)
                    )
                  }
                  className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
                >
                  ×
                </button>
              </div>
              <input
                type="text"
                value={c.niche ?? ""}
                onChange={(e) => updateCreator(idx, "niche", e.target.value)}
                placeholder="Niche"
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={c.image ?? ""}
                  onChange={(e) => updateCreator(idx, "image", e.target.value)}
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
                  resolution="600 × 800 px"
                  aspectRatio="3:4 Portrait"
                  tip="Fits the 3 creator preview cards in Discovery (PNG / JPG / WebP)."
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Bullet Points ({bulletPoints.length})
          </span>
          <button
            type="button"
            onClick={() => updateField("bulletPoints", [...bulletPoints, "New point."])}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Point
          </button>
        </div>
        <div className="space-y-2">
          {bulletPoints.map((pt, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={pt}
                onChange={(e) =>
                  updateField(
                    "bulletPoints",
                    bulletPoints.map((p, i) => (i === idx ? e.target.value : p))
                  )
                }
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <button
                type="button"
                onClick={() =>
                  updateField(
                    "bulletPoints",
                    bulletPoints.filter((_, i) => i !== idx)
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
          Info Box
        </span>
        <input
          type="text"
          value={data.infoBoxTitle ?? ""}
          onChange={(e) => updateField("infoBoxTitle", e.target.value)}
          placeholder="Discover Creators"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <textarea
          rows={2}
          value={data.infoBoxText ?? ""}
          onChange={(e) => updateField("infoBoxText", e.target.value)}
          placeholder="Info box text"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>
    </div>
  );
}
