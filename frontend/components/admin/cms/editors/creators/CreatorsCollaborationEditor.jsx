"use client";

import React from "react";

export default function CreatorsCollaborationEditor({ data = {}, onChange }) {
  const features = Array.isArray(data.connectionFeatures) ? data.connectionFeatures : [];
  const chatMessages = Array.isArray(data.chatMessages) ? data.chatMessages : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateFeature = (idx, value) => {
    const next = features.map((item, i) => (i === idx ? value : item));
    updateField("connectionFeatures", next);
  };

  const addFeature = () => {
    updateField("connectionFeatures", [...features, "New collaboration point."]);
  };

  const removeFeature = (idx) => {
    updateField(
      "connectionFeatures",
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
            Feature Points ({features.length})
          </span>
          <button
            type="button"
            onClick={addFeature}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Point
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

      <div className="pt-2 border-t border-gray-100 space-y-3">
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Banner Eyebrow
          </label>
          <input
            type="text"
            value={data.bannerEyebrow ?? ""}
            onChange={(e) => updateField("bannerEyebrow", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Banner Headline
          </label>
          <input
            type="text"
            value={data.bannerTitle ?? ""}
            onChange={(e) => updateField("bannerTitle", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Banner Subtitle
          </label>
          <input
            type="text"
            value={data.bannerSubtitle ?? ""}
            onChange={(e) => updateField("bannerSubtitle", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Chat Preview Messages ({chatMessages.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("chatMessages", [
                ...chatMessages,
                { sender: "Creator", initials: "CR", time: "10:35 AM", message: "New message" },
              ])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100"
          >
            + Add Message
          </button>
        </div>
        <div className="space-y-3">
          {chatMessages.map((msg, idx) => (
            <div key={idx} className="p-2.5 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
              <div className="grid grid-cols-1 gap-2">
                <input
                  type="text"
                  value={msg.sender ?? ""}
                  onChange={(e) =>
                    updateField(
                      "chatMessages",
                      chatMessages.map((m, i) => (i === idx ? { ...m, sender: e.target.value } : m))
                    )
                  }
                  placeholder="Sender"
                  className="col-span-2 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <input
                  type="text"
                  value={msg.initials ?? ""}
                  onChange={(e) =>
                    updateField(
                      "chatMessages",
                      chatMessages.map((m, i) => (i === idx ? { ...m, initials: e.target.value } : m))
                    )
                  }
                  placeholder="BR"
                  className="px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                />
                <div className="flex items-center gap-1">
                  <input
                    type="text"
                    value={msg.time ?? ""}
                    onChange={(e) =>
                      updateField(
                        "chatMessages",
                        chatMessages.map((m, i) => (i === idx ? { ...m, time: e.target.value } : m))
                      )
                    }
                    placeholder="10:24 AM"
                    className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      updateField(
                        "chatMessages",
                        chatMessages.filter((_, i) => i !== idx)
                      )
                    }
                    className="px-1.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded"
                  >
                    ×
                  </button>
                </div>
              </div>
              <textarea
                rows={2}
                value={msg.message ?? ""}
                onChange={(e) =>
                  updateField(
                    "chatMessages",
                    chatMessages.map((m, i) => (i === idx ? { ...m, message: e.target.value } : m))
                  )
                }
                placeholder="Message"
                className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
              />
            </div>
          ))}
        </div>
      </div>

      <div className="pt-2 border-t border-gray-100 space-y-3">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Collaboration Details Summary Card
        </span>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.summaryEyebrow ?? ""}
            onChange={(e) => updateField("summaryEyebrow", e.target.value)}
            placeholder="COLLABORATION DETAILS"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.summaryTitle ?? ""}
            onChange={(e) => updateField("summaryTitle", e.target.value)}
            placeholder="Mutual Agreement & Timeline Alignment"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.deliverablesLabel ?? ""}
            onChange={(e) => updateField("deliverablesLabel", e.target.value)}
            placeholder="DELIVERABLES"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.deliverablesValue ?? ""}
            onChange={(e) => updateField("deliverablesValue", e.target.value)}
            placeholder="1 Reel + 2 Stories"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
        <div className="grid grid-cols-1 gap-2">
          <input
            type="text"
            value={data.statusLabel ?? ""}
            onChange={(e) => updateField("statusLabel", e.target.value)}
            placeholder="STATUS"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={data.statusValue ?? ""}
            onChange={(e) => updateField("statusValue", e.target.value)}
            placeholder="AGREED & CONFIRMED"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
      </div>
    </div>
  );
}
