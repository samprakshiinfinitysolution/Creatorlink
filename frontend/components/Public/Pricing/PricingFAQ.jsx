"use client";

import React, { useState } from "react";
import ScrollReveal from "@/components/theme/ScrollReveal";

import { pricingFaqData } from "./pricingData";

export default function PricingFAQ({ data = pricingFaqData } = {}) {
  const current = { ...pricingFaqData, ...(data || {}) };
  const [activeFaq, setActiveFaq] = useState(0);

  const faqData =
    Array.isArray(current.items) && current.items.length > 0
      ? current.items
      : pricingFaqData.items;

  const toggleFaq = (index) => {
    setActiveFaq(activeFaq === index ? null : index);
  };

  return (
    <section data-theme="light" className="relative overflow-hidden bg-transparent text-foreground py-16 sm:py-20 lg:py-24 px-4 sm:px-6 lg:px-10 border-b border-border-theme/60 transition-colors duration-300">
      {/* Background ambient lighting */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[700px] rounded-full bg-secondary/[0.03] dark:bg-secondary/[0.015] blur-[180px]" />

      <div className="mx-auto max-w-none relative z-10 text-center">
        {/* Header */}
        <ScrollReveal direction="up" delay={0}>
          <span className="text-[11px] font-bold tracking-[0.22em] uppercase text-secondary font-sans block mb-3 text-center">
            {current.eyebrow}
          </span>

          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-medium tracking-tight text-slate-900 dark:text-foreground leading-tight mb-4 text-center max-w-5xl mx-auto">
            {current.title}
          </h2>

          <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary font-sans leading-relaxed text-center max-w-5xl mx-auto mb-10 sm:mb-14">
            Clear answers to common questions about plans, trials, and platform access.
          </p>
        </ScrollReveal>

        {/* FAQ Accordion List */}
        <ScrollReveal direction="up" delay={80}>
          <div className="max-w-6xl mx-auto text-left space-y-4 sm:space-y-5">
            {faqData.map((item, idx) => {
              const isOpen = activeFaq === idx;

              return (
                <div
                  key={item.id}
                  className={`group bg-white dark:bg-surface border rounded-2xl sm:rounded-[20px] overflow-hidden shadow-2xs transition-all duration-300 ${
                    isOpen
                      ? "border-slate-300 dark:border-white/20 shadow-xs"
                      : "border-slate-200/90 dark:border-white/10 hover:border-slate-300 dark:hover:border-white/20"
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleFaq(idx)}
                    aria-expanded={isOpen}
                    className="w-full px-6 sm:px-8 py-5 sm:py-6 flex items-center justify-between gap-4 text-left cursor-pointer"
                  >
                    <span className="font-sans font-semibold text-base sm:text-lg text-slate-900 dark:text-foreground">
                      {item.question}
                    </span>
                    <span
                      className={`w-6 h-6 rounded-full flex items-center justify-center bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-white text-xs shrink-0 transform transition-transform duration-200 ${
                        isOpen ? "rotate-180" : ""
                      }`}
                    >
                      ▼
                    </span>
                  </button>

                  {isOpen && (
                    <div className="px-6 sm:px-8 pb-6 pt-2 text-sm sm:text-base lg:text-[17px] text-slate-600 dark:text-text-secondary font-sans leading-relaxed border-t border-slate-100 dark:border-white/5">
                      {item.answer}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
