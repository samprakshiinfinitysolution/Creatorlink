"use client";

import React from "react";

export default function FooterEditor({ data = {}, onChange }) {
  const socials = Array.isArray(data.socials) ? data.socials : [];
  const columns = Array.isArray(data.columns) ? data.columns : [];
  const legalLinks = Array.isArray(data.legalLinks) ? data.legalLinks : [];

  const updateField = (field, value) => {
    onChange({ ...data, [field]: value });
  };

  const updateSocial = (idx, field, value) => {
    updateField(
      "socials",
      socials.map((s, i) => (i === idx ? { ...s, [field]: value } : s))
    );
  };

  const updateColumnTitle = (colIdx, title) => {
    updateField(
      "columns",
      columns.map((c, i) => (i === colIdx ? { ...c, title } : c))
    );
  };

  const updateColumnLink = (colIdx, linkIdx, field, value) => {
    updateField(
      "columns",
      columns.map((c, i) =>
        i === colIdx
          ? {
              ...c,
              links: (Array.isArray(c.links) ? c.links : []).map((l, j) =>
                j === linkIdx ? { ...l, [field]: value } : l
              ),
            }
          : c
      )
    );
  };

  const addColumnLink = (colIdx) => {
    updateField(
      "columns",
      columns.map((c, i) =>
        i === colIdx
          ? { ...c, links: [...(Array.isArray(c.links) ? c.links : []), { label: "New Link", href: "/" }] }
          : c
      )
    );
  };

  const removeColumnLink = (colIdx, linkIdx) => {
    updateField(
      "columns",
      columns.map((c, i) =>
        i === colIdx
          ? { ...c, links: (Array.isArray(c.links) ? c.links : []).filter((_, j) => j !== linkIdx) }
          : c
      )
    );
  };

  return (
    <div className="space-y-5">
      <div className="space-y-3">
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Brand Name
          </label>
          <input
            type="text"
            value={data.brandName ?? ""}
            onChange={(e) => updateField("brandName", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Tagline / Description
          </label>
          <textarea
            rows={3}
            value={data.tagline ?? ""}
            onChange={(e) => updateField("tagline", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      {/* Social Links */}
      <div className="pt-3 border-t border-gray-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Social Links ({socials.length})
          </span>
          <button
            type="button"
            onClick={() => updateField("socials", [...socials, { platform: "Instagram", url: "#" }])}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100 cursor-pointer"
          >
            + Add Social
          </button>
        </div>
        {socials.map((soc, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <select
              value={soc.platform ?? "Instagram"}
              onChange={(e) => updateSocial(idx, "platform", e.target.value)}
              className="w-28 px-2 py-1.5 text-xs border border-gray-200 rounded bg-white"
            >
              <option value="Instagram">Instagram</option>
              <option value="TikTok">TikTok</option>
              <option value="X">X</option>
              <option value="LinkedIn">LinkedIn</option>
            </select>
            <input
              type="text"
              value={soc.url ?? ""}
              onChange={(e) => updateSocial(idx, "url", e.target.value)}
              placeholder="https://..."
              className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
            />
            <button
              type="button"
              onClick={() =>
                updateField(
                  "socials",
                  socials.filter((_, i) => i !== idx)
                )
              }
              className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded cursor-pointer"
            >
              ×
            </button>
          </div>
        ))}
      </div>

      {/* Link Columns */}
      <div className="pt-3 border-t border-gray-100 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Link Columns ({columns.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("columns", [...columns, { title: "NEW COLUMN", links: [{ label: "Link", href: "/" }] }])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100 cursor-pointer"
          >
            + Add Column
          </button>
        </div>

        {columns.map((col, colIdx) => (
          <div key={colIdx} className="p-3 border border-gray-200 rounded-lg space-y-2.5 bg-gray-50/40">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={col.title ?? ""}
                onChange={(e) => updateColumnTitle(colIdx, e.target.value)}
                placeholder="Column Heading"
                className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white font-semibold uppercase"
              />
              <button
                type="button"
                onClick={() => addColumnLink(colIdx)}
                className="px-2 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded hover:bg-pink-100 cursor-pointer"
              >
                + Link
              </button>
              <button
                type="button"
                onClick={() =>
                  updateField(
                    "columns",
                    columns.filter((_, i) => i !== colIdx)
                  )
                }
                className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded cursor-pointer"
              >
                ×
              </button>
            </div>

            <div className="space-y-1.5">
              {(Array.isArray(col.links) ? col.links : []).map((link, linkIdx) => (
                <div key={linkIdx} className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={link.label ?? ""}
                    onChange={(e) => updateColumnLink(colIdx, linkIdx, "label", e.target.value)}
                    placeholder="Label"
                    className="w-1/2 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                  />
                  <input
                    type="text"
                    value={link.href ?? ""}
                    onChange={(e) => updateColumnLink(colIdx, linkIdx, "href", e.target.value)}
                    placeholder="/path"
                    className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => removeColumnLink(colIdx, linkIdx)}
                    className="px-1.5 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded cursor-pointer"
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Bar */}
      <div className="pt-3 border-t border-gray-100 space-y-3">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Bottom Bar
        </span>
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
            Copyright Text
          </label>
          <input
            type="text"
            value={data.copyrightText ?? ""}
            onChange={(e) => updateField("copyrightText", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
              Managed By Label
            </label>
            <input
              type="text"
              value={data.managedByText ?? "Managed By"}
              onChange={(e) => updateField("managedByText", e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">
              Managed By Name
            </label>
            <input
              type="text"
              value={data.managedByName ?? "Samprakshi Infinity Solution"}
              onChange={(e) => updateField("managedByName", e.target.value)}
              className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
            />
          </div>
        </div>
      </div>

      {/* Legal & Support Links */}
      <div className="pt-3 border-t border-gray-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Legal &amp; Support Links ({legalLinks.length})
          </span>
          <button
            type="button"
            onClick={() => updateField("legalLinks", [...legalLinks, { label: "", href: "" }])}
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100 cursor-pointer"
          >
            + Add Link
          </button>
        </div>
        {legalLinks.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <input
              type="text"
              value={item.label ?? ""}
              onChange={(e) =>
                updateField(
                  "legalLinks",
                  legalLinks.map((l, i) => (i === idx ? { ...l, label: e.target.value } : l))
                )
              }
              placeholder="Label (e.g. Privacy Policy)"
              className="w-1/2 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
            />
            <input
              type="text"
              value={item.href ?? ""}
              onChange={(e) =>
                updateField(
                  "legalLinks",
                  legalLinks.map((l, i) => (i === idx ? { ...l, href: e.target.value } : l))
                )
              }
              placeholder="/privacy-policy"
              className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
            />
            <button
              type="button"
              onClick={() =>
                updateField(
                  "legalLinks",
                  legalLinks.filter((_, i) => i !== idx)
                )
              }
              className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded cursor-pointer"
            >
              ×
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
