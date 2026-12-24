"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function CreatorsIdentityEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const features = Array.isArray(data.profileFeatures) ? data.profileFeatures : [];
  const showcaseCards = Array.isArray(data.showcaseCards) ? data.showcaseCards : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateFeature = (idx, value) => {
    const next = features.map((item, i) => (i === idx ? value : item));
    updateField("profileFeatures", next);
  };

  const addFeature = () => {
    updateField("profileFeatures", [...features, "New profile feature."]);
  };

  const removeFeature = (idx) => {
    updateField(
      "profileFeatures",
      features.filter((_, i) => i !== idx)
    );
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
            Profile Feature Pills ({features.length})
          </span>
          <button
            type="button"
            onClick={addFeature}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Feature
          </button>
        </div>
        <div className="space-y-2">
          {features.map((feat, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={feat}
                onChange={(e) => updateFeature(idx, e.target.value)}
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <button
                type="button"
                onClick={() => removeFeature(idx)}
                className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Showcase Cards ({showcaseCards.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("showcaseCards", [
                ...showcaseCards,
                { badge: "NEW CATEGORY", title: "New Showcase Card", image: "" },
              ])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Card
          </button>
        </div>
        <div className="space-y-3">
          {showcaseCards.map((card, idx) => (
            <div key={idx} className="p-2.5 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={card.badge ?? ""}
                  onChange={(e) =>
                    updateField(
                      "showcaseCards",
                      showcaseCards.map((c, i) => (i === idx ? { ...c, badge: e.target.value } : c))
                    )
                  }
                  placeholder="Badge"
                  className="w-1/2 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <input
                  type="text"
                  value={card.title ?? ""}
                  onChange={(e) =>
                    updateField(
                      "showcaseCards",
                      showcaseCards.map((c, i) => (i === idx ? { ...c, title: e.target.value } : c))
                    )
                  }
                  placeholder="Title"
                  className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <button
                  type="button"
                  onClick={() =>
                    updateField(
                      "showcaseCards",
                      showcaseCards.filter((_, i) => i !== idx)
                    )
                  }
                  className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
                >
                  ×
                </button>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={card.image ?? ""}
                  onChange={(e) =>
                    updateField(
                      "showcaseCards",
                      showcaseCards.map((c, i) => (i === idx ? { ...c, image: e.target.value } : c))
                    )
                  }
                  placeholder="Image URL"
                  className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <label className="px-2.5 py-1 text-[11px] font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded cursor-pointer shrink-0">
                  {uploadingIdx === idx ? "..." : "Upload"}
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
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
                        if (url) {
                          updateField(
                            "showcaseCards",
                            showcaseCards.map((c, i) => (i === idx ? { ...c, image: url } : c))
                          );
                        }
                      } catch (err) {
                        console.error("Upload failed:", err);
                      } finally {
                        setUploadingIdx(null);
                      }
                    }}
                    className="hidden"
                  />
                </label>
                <ImageSizeGuide
                  resolution="800 × 1000 px"
                  aspectRatio="4:5 Portrait"
                  tip="Fits the creator portfolio showcase cards."
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
