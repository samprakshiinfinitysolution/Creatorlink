"use client";

import React from "react";
import Link from "next/link";
import ScrollReveal from "@/components/theme/ScrollReveal";

import { howItWorksFinalCtaData } from "./howItWorksData";

export default function HowItWorksFinalCTA({ data = howItWorksFinalCtaData } = {}) {
  const current = { ...howItWorksFinalCtaData, ...(data || {}) };
  return (
    <section data-theme="light" className="relative overflow-hidden bg-transparent text-foreground pt-4 sm:pt-6 lg:pt-8 pb-16 sm:pb-20 lg:pb-28 px-4 sm:px-6 lg:px-10 xl:px-12 transition-colors duration-300">

      {/* Ambient soft glow background lighting */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[500px] w-[700px] rounded-full bg-secondary/[0.04] dark:bg-secondary/[0.02] blur-[180px]" />

      <div className="mx-auto max-w-none relative z-10">

        {/* Large Centered Pale-Rose CTA Card */}
        <ScrollReveal direction="scale" delay={80}>
          <div className="bg-[#FCE7F3]/75 dark:bg-secondary/[0.14] border border-pink-200/80 dark:border-pink-500/20 rounded-[32px] sm:rounded-[44px] py-6 sm:py-10 lg:py-12 px-8 sm:px-14 lg:px-20 shadow-xs text-center max-w-none mx-auto">

            {/* Eyebrow */}
            <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-slate-700 dark:text-slate-300 block mb-5 font-sans text-center">
              {current.eyebrow}
            </span>

            {/* Editorial Main Heading */}
            <h2 className="text-3xl sm:text-5xl lg:text-[56px] font-serif font-medium tracking-tight text-slate-900 dark:text-foreground leading-[1.12] mb-6 text-center max-w-none mx-auto">
              {current.title}
            </h2>

            {/* Description */}
            <p className="text-sm sm:text-base text-slate-700 dark:text-text-secondary font-sans font-medium leading-relaxed mb-10 text-center max-w-3xl mx-auto">
              {current.subtitle}
            </p>

            {/* Two Action Buttons Row */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-4 mb-10 max-w-md mx-auto sm:max-w-none">

              {/* Button 1: Join CreatorLink */}
              <Link
                href={current.primaryCtaLink || "/signup"}
                className="text-center bg-slate-900 dark:bg-foreground text-white dark:text-slate-900 font-sans font-semibold text-xs sm:text-sm px-8 py-3.5 rounded-full hover:bg-secondary hover:text-white dark:hover:bg-secondary dark:hover:text-white hover:-translate-y-[2px] hover:scale-[1.02] hover:shadow-lg transition-all duration-300 cursor-pointer shadow-md"
              >
                {current.primaryCtaText}
              </Link>

              {/* Button 2: Explore Creators */}
              <Link
                href={current.secondaryCtaLink || "/creators"}
                className="text-center bg-white dark:bg-slate-900/90 text-slate-900 dark:text-foreground border border-slate-200/80 dark:border-white/20 font-sans font-semibold text-xs sm:text-sm px-8 py-3.5 rounded-full hover:bg-secondary hover:text-white dark:hover:bg-secondary dark:hover:text-white hover:border-secondary hover:-translate-y-[2px] hover:scale-[1.02] hover:shadow-lg transition-all duration-300 cursor-pointer shadow-2xs"
              >
                {current.secondaryCtaText || "Explore Creators"}
              </Link>

            </div>

            {/* Bottom Supporting Text */}
            <p className="text-xs sm:text-sm font-sans font-medium text-slate-600 dark:text-slate-400 text-center max-w-xl mx-auto">
              {current.footerText || "Discover opportunities. Connect with people. Create together."}
            </p>

          </div>
        </ScrollReveal>

      </div>

    </section>
  );
}
