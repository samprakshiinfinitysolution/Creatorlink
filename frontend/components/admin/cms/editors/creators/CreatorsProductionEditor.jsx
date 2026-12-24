"use client";

import React, { useState } from "react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

const DEFAULT_DELIVERABLES = [
  { filename: "Primary Video Deliverable", status: "Ready for Review" },
  { filename: "Secondary Creative Cut", status: "Ready for Review" },
  { filename: "High-Resolution Photo Package", status: "Ready for Review" },
];

export default function CreatorsProductionEditor({ data = {}, onChange }) {
  const [uploading, setUploading] = useState(false);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const steps = Array.isArray(data.steps) ? data.steps : [];
  const deliverables =
    Array.isArray(data.deliverables) && data.deliverables.length > 0
      ? data.deliverables
      : DEFAULT_DELIVERABLES;

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateStep = (idx, field, value) => {
    const next = steps.map((s, i) => (i === idx ? { ...s, [field]: value } : s));
    updateField("steps", next);
  };

  const handleVideoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideo(true);
    try {
      const fd = new FormData();
      fd.append("video", file);
      const res = await axiosInstance.post("/admin/upload/video", fd);
      const url =
        res?.data?.data?.secureUrl ||
        res?.data?.data?.url ||
        res?.data?.secureUrl ||
        res?.data?.url;
      if (url) updateField("videoUrl", url);
    } catch (err) {
      console.error("Video upload failed:", err);
    } finally {
      setUploadingVideo(false);
    }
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
      if (url) updateField("imageUrl", url);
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
          Showcase Image
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={data.imageUrl ?? ""}
            onChange={(e) => updateField("imageUrl", e.target.value)}
            placeholder="https://..."
            className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
          <label className="px-3 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg cursor-pointer shrink-0">
            {uploading ? "Uploading..." : "Upload"}
            <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
          </label>
          <ImageSizeGuide
            resolution="900 × 1000 px"
            aspectRatio="9:10 Portrait"
            tip="Left showcase media card in Create Your Content."
          />
        </div>
      </div>

      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
          Showcase Video (Optional)
        </label>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={data.videoUrl ?? ""}
            onChange={(e) => updateField("videoUrl", e.target.value)}
            placeholder="https://... (.mp4, .webm)"
            className="flex-1 px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
          <label className="px-3 py-2 text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg cursor-pointer shrink-0">
            {uploadingVideo ? "Uploading..." : "Upload Video"}
            <input type="file" accept="video/*" onChange={handleVideoUpload} className="hidden" />
          </label>
          <ImageSizeGuide
            resolution="900 × 1000 px"
            aspectRatio="9:10 Portrait Video"
            tip="MP4 / WebM / MOV up to 50 MB."
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-2">
          Production Steps ({steps.length})
        </span>
        <div className="space-y-2.5">
          {steps.map((step, idx) => (
            <div key={idx} className="p-2.5 border border-gray-200 rounded-lg space-y-1.5 bg-gray-50/40">
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={step.label ?? ""}
                  onChange={(e) => updateStep(idx, "label", e.target.value)}
                  placeholder="STEP 01"
                  className="px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <input
                  type="text"
                  value={step.title ?? ""}
                  onChange={(e) => updateStep(idx, "title", e.target.value)}
                  placeholder="Title"
                  className="col-span-2 px-2 py-1 text-xs border border-gray-200 rounded bg-white font-medium"
                />
              </div>
              <input
                type="text"
                value={step.desc ?? ""}
                onChange={(e) => updateStep(idx, "desc", e.target.value)}
                placeholder="Description"
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-3">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Image Overlay Card
        </span>
        <input
          type="text"
          value={data.overlayTitle ?? "From Creative Idea to Final Content."}
          onChange={(e) => updateField("overlayTitle", e.target.value)}
          placeholder="From Creative Idea to Final Content."
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.overlaySubtitle ?? "Create content that feels authentic while meeting the campaign requirements."}
          onChange={(e) => updateField("overlaySubtitle", e.target.value)}
          placeholder="Overlay Subtitle"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Deliverables ({deliverables.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("deliverables", [
                ...deliverables,
                { filename: "New Deliverable", status: "Ready for Review" },
              ])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Deliverable
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.deliverablesEyebrow ?? "DELIVERABLE SUBMISSION"}
            onChange={(e) => updateField("deliverablesEyebrow", e.target.value)}
            placeholder="DELIVERABLE SUBMISSION"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.deliverablesTitle ?? "Campaign Deliverables"}
            onChange={(e) => updateField("deliverablesTitle", e.target.value)}
            placeholder="Campaign Deliverables"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
        <div className="space-y-2">
          {deliverables.map((del, idx) => (
            <div key={idx} className="flex items-center gap-2">
              <input
                type="text"
                value={del.filename ?? ""}
                onChange={(e) =>
                  updateField(
                    "deliverables",
                    deliverables.map((d, i) => (i === idx ? { ...d, filename: e.target.value } : d))
                  )
                }
                placeholder="Filename"
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <input
                type="text"
                value={del.status ?? ""}
                onChange={(e) =>
                  updateField(
                    "deliverables",
                    deliverables.map((d, i) => (i === idx ? { ...d, status: e.target.value } : d))
                  )
                }
                placeholder="Ready for Review"
                className="w-32 px-2.5 py-1.5 text-xs border border-gray-200 rounded"
              />
              <button
                type="button"
                onClick={() =>
                  updateField(
                    "deliverables",
                    deliverables.filter((_, i) => i !== idx)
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
          Feedback Note
        </span>
        <input
          type="text"
          value={data.feedbackLabel ?? "Review & Feedback:"}
          onChange={(e) => updateField("feedbackLabel", e.target.value)}
          placeholder="Review & Feedback:"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={data.feedbackText ?? "Share deliverables and collaborate on any necessary refinements with the brand."}
          onChange={(e) => updateField("feedbackText", e.target.value)}
          placeholder="Feedback text"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>
    </div>
  );
}
