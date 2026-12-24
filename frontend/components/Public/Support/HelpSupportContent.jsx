"use client";

import React, { useState } from "react";
import { helpSupportMainData } from "./helpSupportData";

export default function HelpSupportContent({ data = helpSupportMainData } = {}) {
  const current = { ...helpSupportMainData, ...(data || {}) };
  const categories =
    Array.isArray(current.categories) && current.categories.length > 0
      ? current.categories
      : helpSupportMainData.categories;
  const faqs =
    Array.isArray(current.faqs) && current.faqs.length > 0
      ? current.faqs
      : helpSupportMainData.faqs;
  const contactCard = { ...helpSupportMainData.contactCard, ...(current.contactCard || {}) };

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [openFaqIdx, setOpenFaqIdx] = useState(0);

  const filterCategories = ["All", ...Array.from(new Set(faqs.map((f) => f.category).filter(Boolean)))];

  const filteredFaqs = faqs.filter((item) => {
    const matchesCat = selectedCategory === "All" || item.category === selectedCategory;
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q ||
      item.question?.toLowerCase().includes(q) ||
      item.answer?.toLowerCase().includes(q) ||
      item.category?.toLowerCase().includes(q);
    return matchesCat && matchesQuery;
  });

  return (
    <div data-theme="light" className="min-h-screen bg-transparent text-foreground pt-24 sm:pt-28 pb-20 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-6xl space-y-14">
        {/* Hero + Live Search */}
        <div className="rounded-3xl bg-[#FFF5F8] dark:bg-surface border border-pink-200/60 dark:border-white/10 p-8 sm:p-14 text-center">
          <span className="inline-block text-[11px] font-bold tracking-[0.22em] uppercase text-secondary mb-3 font-sans">
            {current.eyebrow}
          </span>
          <h1 className="text-3xl sm:text-5xl font-serif font-medium tracking-tight text-slate-900 dark:text-foreground mb-4">
            {current.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary max-w-2xl mx-auto mb-8 leading-relaxed">
            {current.subtitle}
          </p>
          <div className="max-w-xl mx-auto">
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={current.searchPlaceholder || "Search help articles, FAQs, or topics..."}
              className="w-full px-5 py-3.5 rounded-full bg-white dark:bg-white/10 border border-slate-200 dark:border-white/15 text-sm text-slate-900 dark:text-foreground shadow-sm focus:outline-none focus:border-secondary"
            />
          </div>
        </div>

        {/* Help Categories Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {categories.map((cat, idx) => (
            <a
              key={idx}
              href={cat.link || "#faq-section"}
              onClick={() => {
                if (filterCategories.includes(cat.title)) {
                  setSelectedCategory(cat.title);
                }
              }}
              className="rounded-2xl bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 p-6 shadow-2xs hover:border-secondary/60 hover:-translate-y-0.5 transition-all duration-200 text-left"
            >
              <h2 className="text-lg font-serif font-medium text-slate-900 dark:text-foreground mb-2">
                {cat.title}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-text-secondary leading-relaxed">
                {cat.description}
              </p>
            </a>
          ))}
        </div>

        {/* Filterable FAQ Accordion */}
        <div id="faq-section" className="scroll-mt-24 space-y-6">
          <div className="flex flex-wrap items-center justify-center gap-2">
            {filterCategories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => {
                  setSelectedCategory(cat);
                  setOpenFaqIdx(0);
                }}
                className={`px-4 py-2 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                  selectedCategory === cat
                    ? "bg-secondary text-white shadow-xs"
                    : "bg-white dark:bg-surface border border-slate-200 dark:border-white/10 text-slate-700 dark:text-text-secondary hover:border-secondary/40"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="max-w-4xl mx-auto space-y-3.5">
            {filteredFaqs.length === 0 ? (
              <p className="text-center text-sm text-slate-500 py-8">
                No matching FAQs found. Try a different search term or contact our support team below.
              </p>
            ) : (
              filteredFaqs.map((item, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-2xl bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 overflow-hidden shadow-2xs"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="w-full px-6 py-4 flex items-center justify-between gap-4 text-left cursor-pointer"
                    >
                      <div>
                        <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block mb-1">
                          {item.category}
                        </span>
                        <span className="font-sans font-semibold text-sm sm:text-base text-slate-900 dark:text-foreground">
                          {item.question}
                        </span>
                      </div>
                      <span className={`text-xs transition-transform ${isOpen ? "rotate-180" : ""}`}>
                        ▼
                      </span>
                    </button>
                    {isOpen && (
                      <div className="px-6 pb-5 pt-2 text-xs sm:text-sm text-slate-600 dark:text-text-secondary leading-relaxed border-t border-slate-100 dark:border-white/5">
                        {item.answer}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* Bottom Contact Support Card */}
        <div className="rounded-3xl bg-[#FFF5F8] dark:bg-secondary/10 border border-pink-200/80 dark:border-secondary/30 p-8 sm:p-12 text-center">
          <h2 className="text-2xl sm:text-3xl font-serif font-medium text-slate-900 dark:text-foreground mb-2">
            {contactCard.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary max-w-xl mx-auto mb-4">
            {contactCard.subtitle}
          </p>
          <p className="text-xs font-semibold text-slate-500 dark:text-text-muted mb-6">
            {contactCard.email} · {contactCard.responseTime}
          </p>
          <a
            href={contactCard.buttonLink || `mailto:${contactCard.email}`}
            className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-full bg-secondary hover:bg-secondary-dark text-white text-xs sm:text-sm font-semibold shadow-md transition-all"
          >
            <span>{contactCard.buttonText}</span>
            <span>→</span>
          </a>
        </div>
      </div>
    </div>
  );
}
