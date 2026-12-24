"use client";

import React from "react";

export default function HelpSupportEditor({ data = {}, onChange }) {
  const categories = Array.isArray(data.categories) ? data.categories : [];
  const faqs = Array.isArray(data.faqs) ? data.faqs : [];
  const contactCard = data.contactCard || {};

  const updateField = (field, value) => onChange({ ...data, [field]: value });

  return (
    <div className="space-y-5">
      <div className="space-y-3">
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
        <div>
          <label className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider mb-1">Search Placeholder</label>
          <input
            type="text"
            value={data.searchPlaceholder ?? ""}
            onChange={(e) => updateField("searchPlaceholder", e.target.value)}
            className="w-full px-3 py-2 text-xs border border-gray-200 rounded-lg focus:outline-none focus:border-pink-400"
          />
        </div>
      </div>

      {/* Categories */}
      <div className="pt-3 border-t border-gray-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            Help Categories ({categories.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("categories", [
                ...categories,
                { title: "New Category", description: "Category description.", link: "#faq-section" },
              ])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100 cursor-pointer"
          >
            + Add Category
          </button>
        </div>
        {categories.map((cat, idx) => (
          <div key={idx} className="p-2.5 border border-gray-200 rounded-lg space-y-1.5 bg-gray-50/40">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={cat.title ?? ""}
                onChange={(e) =>
                  updateField(
                    "categories",
                    categories.map((c, i) => (i === idx ? { ...c, title: e.target.value } : c))
                  )
                }
                placeholder="Category Title"
                className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white font-semibold"
              />
              <button
                type="button"
                onClick={() => updateField("categories", categories.filter((_, i) => i !== idx))}
                className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded cursor-pointer"
              >
                ×
              </button>
            </div>
            <input
              type="text"
              value={cat.description ?? ""}
              onChange={(e) =>
                updateField(
                  "categories",
                  categories.map((c, i) => (i === idx ? { ...c, description: e.target.value } : c))
                )
              }
              placeholder="Description"
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
            />
          </div>
        ))}
      </div>

      {/* FAQs */}
      <div className="pt-3 border-t border-gray-100 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
            FAQs ({faqs.length})
          </span>
          <button
            type="button"
            onClick={() =>
              updateField("faqs", [
                ...faqs,
                { category: "Getting Started", question: "New Question?", answer: "Answer here." },
              ])
            }
            className="px-2.5 py-1 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-md hover:bg-pink-100 cursor-pointer"
          >
            + Add FAQ
          </button>
        </div>
        {faqs.map((faq, idx) => (
          <div key={idx} className="p-2.5 border border-gray-200 rounded-lg space-y-1.5 bg-gray-50/40">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={faq.category ?? ""}
                onChange={(e) =>
                  updateField(
                    "faqs",
                    faqs.map((f, i) => (i === idx ? { ...f, category: e.target.value } : f))
                  )
                }
                placeholder="Category"
                className="w-1/3 px-2 py-1 text-xs border border-gray-200 rounded bg-white"
              />
              <input
                type="text"
                value={faq.question ?? ""}
                onChange={(e) =>
                  updateField(
                    "faqs",
                    faqs.map((f, i) => (i === idx ? { ...f, question: e.target.value } : f))
                  )
                }
                placeholder="Question"
                className="flex-1 px-2 py-1 text-xs border border-gray-200 rounded bg-white font-medium"
              />
              <button
                type="button"
                onClick={() => updateField("faqs", faqs.filter((_, i) => i !== idx))}
                className="px-2 py-1 text-xs font-semibold text-red-600 hover:bg-red-50 rounded cursor-pointer"
              >
                ×
              </button>
            </div>
            <textarea
              rows={2}
              value={faq.answer ?? ""}
              onChange={(e) =>
                updateField(
                  "faqs",
                  faqs.map((f, i) => (i === idx ? { ...f, answer: e.target.value } : f))
                )
              }
              placeholder="Answer"
              className="w-full px-2 py-1 text-xs border border-gray-200 rounded bg-white"
            />
          </div>
        ))}
      </div>

      {/* Contact Card */}
      <div className="pt-3 border-t border-gray-100 space-y-2">
        <span className="block text-[11px] font-semibold text-gray-600 uppercase tracking-wider">Contact Card</span>
        <input
          type="text"
          value={contactCard.title ?? ""}
          onChange={(e) => updateField("contactCard", { ...contactCard, title: e.target.value })}
          placeholder="Title"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <input
          type="text"
          value={contactCard.subtitle ?? ""}
          onChange={(e) => updateField("contactCard", { ...contactCard, subtitle: e.target.value })}
          placeholder="Subtitle"
          className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={contactCard.email ?? ""}
            onChange={(e) => updateField("contactCard", { ...contactCard, email: e.target.value })}
            placeholder="Email"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={contactCard.responseTime ?? ""}
            onChange={(e) => updateField("contactCard", { ...contactCard, responseTime: e.target.value })}
            placeholder="Response Time"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <input
            type="text"
            value={contactCard.buttonText ?? ""}
            onChange={(e) => updateField("contactCard", { ...contactCard, buttonText: e.target.value })}
            placeholder="Button Text"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
          <input
            type="text"
            value={contactCard.buttonLink ?? ""}
            onChange={(e) => updateField("contactCard", { ...contactCard, buttonLink: e.target.value })}
            placeholder="Button Link"
            className="px-2.5 py-1.5 text-xs border border-gray-200 rounded"
          />
        </div>
      </div>
    </div>
  );
}
