'use client';

import React from 'react';
import ScrollReveal from '@/components/theme/ScrollReveal';

const COMMUNITY_CARDS = [
  {
    id: '01',
    title: 'Creative Expression',
    description:
      'Give creators space to showcase their unique ideas, skills and content style.',
    badge: 'FOR CREATORS',
    icon: '✦',
  },
  {
    id: '02',
    title: 'Brand Discovery',
    description:
      'Help businesses explore creative talent and discover potential collaboration partners.',
    badge: 'FOR BRANDS',
    icon: '🔍',
  },
  {
    id: '03',
    title: 'Meaningful Relationships',
    description:
      'Encourage clear conversations, shared expectations and professional connections.',
    badge: 'FOR PARTNERSHIPS',
    icon: '🤝',
  },
];

export default function AboutImpact() {
  return (
    <section data-theme="light" className="relative pt-8 sm:pt-10 lg:pt-12 pb-16 sm:pb-20 lg:pb-28 bg-transparent text-foreground overflow-hidden border-t border-border-theme">
      {/* Ambient Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[700px] bg-secondary/10 blur-[150px] rounded-full pointer-events-none" />

      <div className="max-w-none mx-auto px-2 sm:px-4 relative z-10">
        
        {/* ====================================================
            1. SECTION HEADER
        ==================================================== */}
        <ScrollReveal direction="up" delay={0}>
          <div className="flex flex-col items-center text-center max-w-none mx-auto mb-14 sm:mb-18">
            {/* Eyebrow Pill */}
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-surface border border-border-theme text-xs font-bold tracking-wider text-secondary uppercase mb-4 shadow-xs font-sans">
              <span className="text-secondary text-sm">✦</span>
              <span>BETTER TOGETHER</span>
            </div>

            {/* Main Heading */}
            <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif font-medium tracking-tight text-foreground leading-[1.15] mb-5">
              Different Talents. Shared Possibilities.
            </h2>

            {/* Supporting Paragraph */}
            <p className="text-base sm:text-lg font-sans text-text-secondary leading-relaxed max-w-4xl mx-auto text-center">
              Every creator brings a different perspective, and every brand has a different story. CreatorLink is designed to bring those differences together and create opportunities for people to work towards shared goals.
            </p>
          </div>
        </ScrollReveal>

        {/* ====================================================
            2. THREE COMMUNITY CARDS
        ==================================================== */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 items-stretch max-w-none mx-auto">
          {COMMUNITY_CARDS.map((card, idx) => (
            <ScrollReveal
              key={card.id}
              direction="up"
              delay={idx * 60}
              className="h-full"
            >
              <div className="group relative overflow-hidden h-full bg-surface border border-border-theme rounded-lg lg:rounded-xl p-7 flex flex-col justify-between shadow-sm hover:shadow-[0_14px_34px_-6px_rgba(255,79,135,0.24),0_6px_18px_-6px_rgba(30,58,138,0.18)] hover:-translate-y-1 transition-all duration-300 text-left">
                {/* Clockwise Hover Border Trace (Top -> Right -> Bottom -> Left) */}
                <span className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#ff4f87] to-[#1e3a8a] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-150 ease-linear delay-0" />
                <span className="pointer-events-none absolute top-0 right-0 bottom-0 w-[2px] bg-gradient-to-b from-[#1e3a8a] to-[#ff4f87] origin-top scale-y-0 group-hover:scale-y-100 transition-transform duration-150 ease-linear delay-150" />
                <span className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-l from-[#ff4f87] to-[#1e3a8a] origin-right scale-x-0 group-hover:scale-x-100 transition-transform duration-150 ease-linear delay-300" />
                <span className="pointer-events-none absolute top-0 left-0 bottom-0 w-[2px] bg-gradient-to-t from-[#1e3a8a] to-[#ff4f87] origin-bottom scale-y-0 group-hover:scale-y-100 transition-transform duration-150 ease-linear delay-[450ms]" />
                <div>
                  {/* Top Badge & Icon */}
                  <div className="flex items-center justify-between mb-5 pb-3 border-b border-border-theme">
                    <span className="px-3 py-1 rounded-full bg-secondary/15 text-secondary text-[10px] font-sans font-bold uppercase tracking-wider">
                      {card.badge}
                    </span>
                    <span className="text-lg">
                      {card.icon}
                    </span>
                  </div>

                  {/* Title */}
                  <h3 className="text-xl font-serif font-bold text-foreground mb-3">
                    {card.title}
                  </h3>

                  {/* Description */}
                  <p className="text-xs sm:text-sm text-text-secondary font-sans leading-relaxed">
                    {card.description}
                  </p>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>

      </div>
    </section>
  );
}
