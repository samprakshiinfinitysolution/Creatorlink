'use client';

import React from 'react';
import Link from 'next/link';
import ScrollReveal from '@/components/theme/ScrollReveal';

import { aboutHorizonData } from './aboutData';

export default function AboutHorizon({ data = aboutHorizonData } = {}) {
  const current = { ...aboutHorizonData, ...(data || {}) };
  return (
    <section data-theme="light" className="relative pt-8 sm:pt-10 lg:pt-12 pb-20 lg:pb-28 bg-transparent text-foreground overflow-hidden border-t border-border-theme">
      {/* Background Ambient Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[350px] sm:w-[600px] lg:w-[900px] h-[350px] sm:h-[600px] lg:h-[900px] bg-secondary/10 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-none mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* ====================================================
            MAIN HORIZON / FINAL CTA CONTAINER
        ==================================================== */}
        <div className="flex flex-col items-center text-center max-w-none mx-auto">
          
          <ScrollReveal direction="up" delay={0}>
            {/* Eyebrow Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface border border-border-theme text-xs font-bold tracking-wider text-secondary uppercase mb-6 sm:mb-8 shadow-xs font-sans">
              <span className="text-secondary text-sm">✦</span>
              <span>{current.eyebrow}</span>
            </div>

            {/* Main Heading */}
            <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-medium tracking-tight text-foreground leading-[1.15] mb-5">
              {current.title}
            </h2>

            {/* Supporting Paragraph */}
            <p className="text-sm sm:text-base lg:text-lg font-sans text-text-secondary leading-relaxed max-w-3xl mx-auto text-center mb-8 sm:mb-10">
              {current.subtitle}
            </p>

            {/* Two Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mb-8 w-full sm:w-auto">
              <Link
                href={current.primaryCtaLink || "/signup"}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-slate-950 dark:bg-white dark:text-slate-950 text-white font-sans font-semibold text-xs tracking-wider uppercase shadow-md hover:bg-secondary dark:hover:bg-secondary dark:hover:text-white transition-all duration-300 hover:-translate-y-0.5 cursor-pointer"
              >
                <span>{current.primaryCtaText}</span>
                <span>→</span>
              </Link>

              <Link
                href={current.secondaryCtaLink || "/how-it-works"}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-surface border border-border-theme hover:border-secondary text-foreground font-sans font-semibold text-xs tracking-wider uppercase shadow-xs transition-all duration-300 hover:-translate-y-0.5 cursor-pointer"
              >
                <span>{current.secondaryCtaText}</span>
              </Link>
            </div>

            {/* Supporting Text */}
            <p className="text-xs sm:text-sm font-sans font-semibold tracking-widest uppercase text-text-secondary">
              {current.tagline}
            </p>
          </ScrollReveal>

        </div>

      </div>
    </section>
  );
}
