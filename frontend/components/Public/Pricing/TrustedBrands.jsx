"use client";

import React from "react";
import ScrollReveal from "@/components/theme/ScrollReveal";

import { pricingTrustedBrandsData } from "./pricingData";

export default function TrustedBrands({ data = pricingTrustedBrandsData } = {}) {
  const current = { ...pricingTrustedBrandsData, ...(data || {}) };
  const categories = (
    Array.isArray(current.categories) && current.categories.length > 0
      ? current.categories
      : pricingTrustedBrandsData.categories
  ).map((c) => (typeof c === "string" ? { name: c } : c));

  return (
    <section data-theme="light" className="w-full bg-transparent text-foreground py-6 sm:py-8 lg:py-10 px-4 sm:px-6 lg:px-10 border-t border-b border-border-theme/60 transition-colors duration-300">
      <ScrollReveal direction="up" delay={0} className="mx-auto max-w-none text-center">
        {/* Eyebrow */}
        <span className="text-[10px] sm:text-[11px] font-bold tracking-[0.22em] uppercase text-secondary font-sans block mb-3">
          {current.eyebrow}
        </span>

        {/* Heading */}
        <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-medium text-slate-900 dark:text-foreground mb-4">
          {current.title}
        </h2>

        {/* Description */}
        <p className="text-sm sm:text-base lg:text-[17px] text-slate-600 dark:text-text-secondary max-w-2xl mx-auto mb-8 font-sans leading-relaxed">
          {current.subtitle}
        </p>

        {/* Category Labels Row */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4 items-center text-center">
          {categories.map((cat) => (
            <div
              key={cat.name}
              className="bg-slate-100/70 dark:bg-surface border border-slate-200/80 dark:border-white/10 rounded-2xl py-3 px-4 shadow-2xs hover:border-secondary/50 transition-colors"
            >
              <span className="text-xs sm:text-sm font-sans font-semibold text-slate-800 dark:text-slate-200">
                {cat.name}
              </span>
            </div>
          ))}
        </div>
      </ScrollReveal>
    </section>
  );
}
