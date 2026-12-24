"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

export default function BrandsInteractiveJourneyEditor({ data = {}, onChange }) {
  const [uploadingIdx, setUploadingIdx] = useState(null);
  const steps = Array.isArray(data.steps) ? data.steps : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateStep = (idx, field, value) => {
    const next = steps.map((s, i) => (i === idx ? { ...s, [field]: value } : s));
    updateField("steps", next);
  };

  const addStep = () => {
    const num = String(steps.length + 1).padStart(2, "0");
    updateField("steps", [
      ...steps,
      {
        id: num,
        badge: `STAGE ${num}`,
        label: "New Stage",
        title: "New Stage Title.",
        desc: "Stage description.",
        image: "",
        tags: ["Tag 1", "Tag 2"],
      },
    ]);
  };

  const removeStep = (idx) => {
    updateField(
      "steps",
      steps.filter((_, i) => i !== idx)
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
      if (url) updateStep(idx, "image", url);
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
            Journey Steps ({steps.length})
          </span>
          <button
            type="button"
            onClick={addStep}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Step
          </button>
        </div>

        <div className="space-y-3">
          {steps.map((step, idx) => (
            <div key={step.id || idx} className="p-3 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={step.id ?? ""}
                  onChange={(e) => updateStep(idx, "id", e.target.value)}
                  placeholder="01"
                  className="w-12 px-2 py-1 text-xs border border-gray-200 rounded bg-white text-center font-semibold"
                />
                <input
                  type="text"
                  value={step.label ?? ""}
                  onChange={(e) => updateStep(idx, "label", e.target.value)}
                  placeholder="Stage Label"
                  className="flex-1 px-2.5 py-1 text-xs border border-gray-200 rounded bg-white font-medium"
                />
                <button
                  type="button"
                  onClick={() => removeStep(idx)}
                  className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
                >
                  ×
                </button>
              </div>
              <input
                type="text"
                value={step.title ?? ""}
                onChange={(e) => updateStep(idx, "title", e.target.value)}
                placeholder="Step Title"
                className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
              <textarea
                rows={2}
                value={step.desc ?? ""}
                onChange={(e) => updateStep(idx, "desc", e.target.value)}
                placeholder="Description"
                className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
              <input
                type="text"
                value={Array.isArray(step.tags) ? step.tags.join(", ") : ""}
                onChange={(e) =>
                  updateStep(
                    idx,
                    "tags",
                    e.target.value
                      .split(",")
                      .map((t) => t.trim())
                      .filter(Boolean)
                  )
                }
                placeholder="Tags (comma-separated)"
                className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
              />
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={step.image ?? ""}
                  onChange={(e) => updateStep(idx, "image", e.target.value)}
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
                  resolution="1200 × 750 px"
                  aspectRatio="16:10 Landscape"
                  tip="Renders inside the 3D coverflow stage carousel."
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
