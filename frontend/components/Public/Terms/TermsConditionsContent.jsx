"use client";

import React from "react";
import { termsConditionsMainData } from "./termsConditionsData";

export default function TermsConditionsContent({ data = termsConditionsMainData } = {}) {
  const current = { ...termsConditionsMainData, ...(data || {}) };
  const sections =
    Array.isArray(current.sections) && current.sections.length > 0
      ? current.sections
      : termsConditionsMainData.sections;
  const contactBox = { ...termsConditionsMainData.contactBox, ...(current.contactBox || {}) };

  return (
    <div data-theme="light" className="min-h-screen bg-transparent text-foreground pt-24 sm:pt-28 pb-20 px-4 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-6xl">
        {/* Header Banner */}
        <div className="rounded-3xl bg-[#FFF5F8] dark:bg-surface border border-pink-200/60 dark:border-white/10 p-8 sm:p-12 mb-10 sm:mb-12 text-center">
          <span className="inline-block text-[11px] font-bold tracking-[0.22em] uppercase text-secondary mb-3 font-sans">
            {current.eyebrow}
          </span>
          <h1 className="text-3xl sm:text-5xl font-serif font-medium tracking-tight text-slate-900 dark:text-foreground mb-4">
            {current.title}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary max-w-2xl mx-auto mb-6 leading-relaxed">
            {current.subtitle}
          </p>
          <div className="inline-flex flex-wrap items-center justify-center gap-3 text-xs font-sans">
            <span className="px-3.5 py-1.5 rounded-full bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 font-semibold text-slate-700 dark:text-foreground">
              Last Updated: {current.lastUpdated}
            </span>
            <span className="px-3.5 py-1.5 rounded-full bg-white dark:bg-white/10 border border-slate-200/80 dark:border-white/10 font-semibold text-slate-700 dark:text-foreground">
              Effective: {current.effectiveDate}
            </span>
          </div>
        </div>

        {/* Main 2-Column Editorial Layout */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Left Sticky Table of Contents */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 rounded-2xl bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 p-5 shadow-2xs">
            <h2 className="text-xs font-bold tracking-[0.18em] uppercase text-secondary mb-4 font-sans">
              Table of Contents
            </h2>
            <nav className="space-y-2">
              {sections.map((sec, idx) => (
                <a
                  key={sec.id || idx}
                  href={`#${sec.id || `section-${idx}`}`}
                  className="block text-xs sm:text-sm font-medium text-slate-600 dark:text-text-secondary hover:text-secondary transition-colors py-1"
                >
                  {sec.heading}
                </a>
              ))}
            </nav>
          </aside>

          {/* Right Numbered Sections + Contact Box */}
          <div className="lg:col-span-8 space-y-8">
            {sections.map((sec, idx) => (
              <section
                key={sec.id || idx}
                id={sec.id || `section-${idx}`}
                className="rounded-2xl bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 p-6 sm:p-8 shadow-2xs scroll-mt-24"
              >
                <h2 className="text-xl sm:text-2xl font-serif font-medium text-slate-900 dark:text-foreground mb-3">
                  {sec.heading}
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary leading-relaxed mb-4">
                  {sec.content}
                </p>
                {Array.isArray(sec.bulletPoints) && sec.bulletPoints.length > 0 && (
                  <ul className="space-y-2 text-xs sm:text-sm text-slate-700 dark:text-slate-300">
                    {sec.bulletPoints.map((pt, bIdx) => (
                      <li key={bIdx} className="flex items-start gap-2.5">
                        <span className="w-1.5 h-1.5 rounded-full bg-secondary mt-2 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            ))}

            {/* Contact Box */}
            <div className="rounded-2xl bg-[#FFF5F8] dark:bg-secondary/10 border border-pink-200/80 dark:border-secondary/30 p-6 sm:p-8">
              <h3 className="text-lg sm:text-xl font-serif font-medium text-slate-900 dark:text-foreground mb-2">
                {contactBox.heading}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-text-secondary mb-3">
                {contactBox.text}
              </p>
              <a
                href={`mailto:${contactBox.email}`}
                className="inline-flex items-center gap-2 text-xs sm:text-sm font-bold text-secondary hover:underline"
              >
                {contactBox.email}
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
