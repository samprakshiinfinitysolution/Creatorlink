"use client";

import React from "react";

export default function PrivacyPolicyEditor({ data = {}, onChange }) {
  const sections = Array.isArray(data.sections) ? data.sections : [];
  const contactBox = data.contactBox || {};

  const updateField = (field, value) => onChange({ ...data, [field]: value });

  const updateSection = (idx, field, value) => {
    updateField(
      "sections",
      sections.map((s, i) => (i === idx ? { ...s, [field]: value } : s))
    );
  };

  const updateBullet = (secIdx, bIdx, value) => {
    const sec = sections[secIdx] || {};
    const bullets = Array.isArray(sec.bulletPoints) ? sec.bulletPoints : [];
    updateSection(
      secIdx,
      "bulletPoints",
      bullets.map((b, i) => (i === bIdx ? value : b))
    );
  };

  const addBullet = (secIdx) => {
    const sec = sections[secIdx] || {};
    const bullets = Array.isArray(sec.bulletPoints) ? sec.bulletPoints : [];
    updateSection(secIdx, "bulletPoints", [...bullets, "New bullet point"]);
  };

  const removeBullet = (secIdx, bIdx) => {
    const sec = sections[secIdx] || {};
    const bullets = Array.isArray(sec.bulletPoints) ? sec.bulletPoints : [];
    updateSection(
      secIdx,
      "bulletPoints",
      bullets.filter((_, i) => i !== bIdx)
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">Eyebrow</label>
        <input
          type="text"
          value={data.eyebrow ?? ""}
          onChange={(e) => updateField("eyebrow", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">Title</label>
        <input
          type="text"
          value={data.title ?? ""}
          onChange={(e) => updateField("title", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
      <div>
        <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">Subtitle</label>
        <textarea
          rows={2}
          value={data.subtitle ?? ""}
          onChange={(e) => updateField("subtitle", e.target.value)}
          className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">Last Updated</label>
          <input
            type="text"
            value={data.lastUpdated ?? ""}
            onChange={(e) => updateField("lastUpdated", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">Effective Date</label>
          <input
            type="text"
            value={data.effectiveDate ?? ""}
            onChange={(e) => updateField("effectiveDate", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      {/* Sections */}
      <div className="pt-2 border-t border-gray-100 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Policy Sections ({sections.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("sections", [
                ...sections,
                { id: `section-${Date.now()}`, heading: "New Section", content: "", bulletPoints: [] },
              ])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100 cursor-pointer"
          >
            + Add Section
          </button>
        </div>
        {sections.map((sec, idx) => (
          <div key={sec.id || idx} className="p-3 border border-gray-200 rounded-lg space-y-2 bg-gray-50/40">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={sec.heading ?? ""}
                onChange={(e) => updateSection(idx, "heading", e.target.value)}
                placeholder="Heading"
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white font-semibold"
              />
              <button
                type="button"
                onClick={() => updateField("sections", sections.filter((_, i) => i !== idx))}
                className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded cursor-pointer"
              >
                ×
              </button>
            </div>
            <textarea
              rows={2}
              value={sec.content ?? ""}
              onChange={(e) => updateSection(idx, "content", e.target.value)}
              placeholder="Section content"
              className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
            />
            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-gray-500 uppercase">Bullet Points</span>
                <button
                  type="button"
                  onClick={() => addBullet(idx)}
                  className="text-[11px] font-semibold text-pink-600 hover:underline cursor-pointer"
                >
                  + Add Bullet
                </button>
              </div>
              {(Array.isArray(sec.bulletPoints) ? sec.bulletPoints : []).map((b, bIdx) => (
                <div key={bIdx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={b}
                    onChange={(e) => updateBullet(idx, bIdx, e.target.value)}
                    className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => removeBullet(idx, bIdx)}
                    className="px-1.5 py-1 text-xs text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Contact Box */}
      <div className="pt-2 border-t border-gray-100 space-y-2">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Contact Box</span>
        <input
          type="text"
          value={contactBox.heading ?? ""}
          onChange={(e) => updateField("contactBox", { ...contactBox, heading: e.target.value })}
          placeholder="Heading"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={contactBox.text ?? ""}
          onChange={(e) => updateField("contactBox", { ...contactBox, text: e.target.value })}
          placeholder="Description"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={contactBox.email ?? ""}
          onChange={(e) => updateField("contactBox", { ...contactBox, email: e.target.value })}
          placeholder="privacy@creatorlink.in"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
      </div>
    </div>
  );
}
