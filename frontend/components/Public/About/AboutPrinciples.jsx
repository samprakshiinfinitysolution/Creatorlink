'use client';

import React from 'react';
import ScrollReveal from '@/components/theme/ScrollReveal';

import { aboutPrinciplesData } from './aboutData';

export default function AboutPrinciples({ data = aboutPrinciplesData } = {}) {
  const current = { ...aboutPrinciplesData, ...(data || {}) };
  const principles =
    Array.isArray(current.principles) && current.principles.length > 0
      ? current.principles
      : aboutPrinciplesData.principles;

  return (
    <section data-theme="light" className="relative pt-8 sm:pt-10 lg:pt-12 pb-16 sm:pb-20 lg:pb-28 bg-transparent text-foreground overflow-hidden border-t border-border-theme">
      {/* Background Ambient Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-secondary/10 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-none mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* ====================================================
            1. HEADER CONTENT
        ==================================================== */}
        <ScrollReveal direction="up" delay={0}>
          <div className="flex flex-col items-center text-center max-w-none mx-auto mb-14 sm:mb-18">
            {/* Eyebrow Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface border border-border-theme text-xs font-bold tracking-wider text-secondary uppercase mb-4 shadow-xs font-sans">
              <span className="text-secondary text-sm">✦</span>
              <span>{current.eyebrow}</span>
            </div>

            {/* Main Heading */}
            <h2 className="text-3xl sm:text-5xl lg:text-5xl font-serif font-medium tracking-tight text-foreground leading-[1.15] mb-5 max-w-none">
              {current.title}
            </h2>

            {/* Supporting Paragraph */}
            <p className="text-base sm:text-lg font-sans text-text-secondary leading-relaxed max-w-4xl">
              {current.subtitle}
            </p>
          </div>
        </ScrollReveal>

        {/* ====================================================
            2. FOUR PRINCIPLE CARDS GRID
        ==================================================== */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 items-stretch">
          {principles.map((p, idx) => (
            <ScrollReveal
              key={p.number}
              direction="up"
              delay={idx * 60}
              className="h-full"
            >
              <div className="group relative overflow-hidden h-full bg-surface border border-border-theme hover:border-sky-400 rounded-[28px] p-6 sm:p-7 flex flex-col justify-between shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-300 text-left">
                <div>
                  {/* Top Bar: Number & Icon */}
                  <div className="flex items-center justify-between mb-5 pb-3 border-b border-border-theme">
                    <span className="font-mono text-2xl font-bold text-secondary">
                      {p.number}
                    </span>
                    <span className="w-8 h-8 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold">
                      {p.icon}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="text-lg font-serif font-bold text-foreground mb-2">
                    {p.title}
                  </h3>

                  {/* Quote */}
                  <p className="text-xs sm:text-sm font-serif italic text-secondary dark:text-pink-300 mb-3 leading-snug">
                    {p.quote}
                  </p>

                  {/* Description */}
                  <p className="text-xs sm:text-sm font-sans text-text-secondary leading-relaxed">
                    {p.description}
                  </p>
                </div>

                {/* Bottom Expanding Gradient Underline */}
                <span className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff4f87] via-sky-400 to-[#8b5cf6] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-out" />
              </div>
            </ScrollReveal>
          ))}
        </div>

      </div>
    </section>
  );
}
