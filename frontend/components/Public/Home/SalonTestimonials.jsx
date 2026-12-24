"use client";

import React from "react";
import ScrollReveal from "@/components/theme/ScrollReveal";

// =========================================================
// CENTRALIZED MOCK DATA (UI ONLY - READY FOR API REPLACEMENT)
// =========================================================

// DESKTOP TESTIMONIALS (3 Cards shown in Desktop reference)
const DESKTOP_TESTIMONIALS = [
  {
    id: "nadine-rossi",
    quote:
      '"We replaced fragmented agencies with CreatorLink. Finding the right creators for our campaign took under 48 hours. The content caliber and workflow are unmatched."',
    name: "Nadine Rossi",
    role: "Marketing VP, D2C Lifestyle Brand",
    rating: 5,
  },
  {
    id: "felix-saint-laurent",
    quote:
      '"CreatorLink completely transformed my creative business. Clear briefs, direct communication, and prompt payouts let me focus 100% on creating great content."',
    name: "Félix Saint-Laurent",
    role: "Lifestyle & UGC Creator • 640K Reach",
    rating: 5,
  },
  {
    id: "david-keller",
    quote:
      '"Managing campaigns from brief to video submission and approvals in one place saved our team countless hours. The platform makes collaborations effortless."',
    name: "David H. Keller",
    role: "Head of Growth, Premium Brand",
    rating: 5,
  },
];

// MOBILE TESTIMONIALS (Stacked 1-per-row matching Mobile reference)
const MOBILE_TESTIMONIALS = [
  {
    id: "claire-monet",
    quote:
      '"CreatorLink made brand collaborations seamless. Sourcing creators and getting high-converting video deliverables happened in just days."',
    name: "Claire Monet",
    role: "Global Brand Director, Aura Luxury",
    initials: "CM",
  },
  {
    id: "nadine-rossi-m",
    quote:
      '"We replaced fragmented agencies with CreatorLink. Finding the right creators for our campaign took under 48 hours. The content caliber and workflow are unmatched."',
    name: "Nadine Rossi",
    role: "Marketing VP, D2C Lifestyle Brand",
    initials: "NR",
  },
  {
    id: "felix-m",
    quote:
      '"CreatorLink completely transformed my creative business. Clear briefs, direct communication, and prompt payouts let me focus 100% on creating great content."',
    name: "Félix Saint-Laurent",
    role: "Lifestyle & UGC Creator • 640K Reach",
    initials: "FS",
  },
];

// =========================================================
// MAIN COMPONENT
// =========================================================
export default function SalonTestimonials({ data } = {}) {
  return (
    <section data-theme="light" className="relative overflow-hidden bg-background text-foreground pt-4 sm:pt-8 md:pt-10 lg:pt-12 pb-14 sm:pb-16 md:pb-20 lg:pb-24 px-4 sm:px-6 lg:px-10 xl:px-12 transition-colors duration-300">
      {/* Background Soft Pink Center Glow */}
      <div className="pointer-events-none absolute left-1/2 top-0 -translate-x-1/2 h-[320px] w-[600px] rounded-full bg-secondary/[0.08] dark:bg-secondary/[0.04] blur-[120px]" />

      <div className="mx-auto max-w-none relative z-10">
        {/* =========================================================
            HEADER: EYEBROW & HEADING
        ========================================================= */}
        <ScrollReveal direction="up" className="text-center max-w-3xl mx-auto mb-10 sm:mb-12 md:mb-16">
          <span className="text-[11px] font-bold tracking-[0.25em] uppercase text-secondary block mb-3">
            COMMUNITY STORIES
          </span>
          <h2 className="text-2xl sm:text-3xl md:text-4xl lg:text-[40px] font-serif font-medium tracking-tight text-foreground leading-[1.2]">
            {data?.title || "Trusted by Brands and Creators Alike."}
          </h2>
        </ScrollReveal>

        {/* =========================================================
            DESKTOP LAYOUT (3 EQUAL CARDS - VISIBLE ON MD+)
        ========================================================= */}
        <div className="hidden md:grid grid-cols-3 gap-6 lg:gap-8 items-stretch">
          {(Array.isArray(data?.items) && data.items.length > 0 ? data.items : DESKTOP_TESTIMONIALS).map((item, index) => (
            <ScrollReveal
              key={item.id}
              direction="up"
              delay={index * 120}
              className="h-full"
            >
              <div
                className="group relative overflow-hidden bg-surface text-foreground rounded-lg lg:rounded-xl p-6 lg:p-8 border border-border-theme shadow-sm transition-all duration-350 ease-out flex flex-col justify-between h-full lg:hover:-translate-y-1 lg:hover:scale-[1.01] lg:hover:shadow-[0_14px_34px_-6px_rgba(255,79,135,0.24),0_6px_18px_-6px_rgba(30,58,138,0.18)]"
              >
                {/* Clockwise Hover Border Trace (Top -> Right -> Bottom -> Left) */}
                <span className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-[#ff4f87] to-[#1e3a8a] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-150 ease-linear delay-0" />
                <span className="pointer-events-none absolute top-0 right-0 bottom-0 w-[2px] bg-gradient-to-b from-[#1e3a8a] to-[#ff4f87] origin-top scale-y-0 group-hover:scale-y-100 transition-transform duration-150 ease-linear delay-150" />
                <span className="pointer-events-none absolute bottom-0 left-0 right-0 h-[2px] bg-gradient-to-l from-[#ff4f87] to-[#1e3a8a] origin-right scale-x-0 group-hover:scale-x-100 transition-transform duration-150 ease-linear delay-300" />
                <span className="pointer-events-none absolute top-0 left-0 bottom-0 w-[2px] bg-gradient-to-t from-[#1e3a8a] to-[#ff4f87] origin-bottom scale-y-0 group-hover:scale-y-100 transition-transform duration-150 ease-linear delay-[450ms]" />
                {/* Top Pink 5-Star Rating */}
                <div className="flex items-center gap-1 text-secondary text-xs sm:text-sm mb-4">
                  {Array.from({ length: item.rating }).map((_, i) => (
                    <span key={i} className="text-secondary select-none">
                      ★
                    </span>
                  ))}
                </div>

                {/* Quote Text */}
                <p className="font-serif italic text-xs sm:text-sm lg:text-[14px] text-foreground/90 leading-relaxed mb-6 flex-1">
                  {item.quote}
                </p>

                {/* Divider & Author Info */}
                <div className="border-t border-border-theme/60 pt-4 mt-auto">
                  <h3 className="font-serif font-medium text-sm lg:text-base text-foreground">
                    {item.name}
                  </h3>
                  <p className="text-xs text-text-secondary font-sans mt-0.5">
                    {item.role}
                  </p>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>

        {/* =========================================================
            MOBILE LAYOUT (1 CARD PER ROW STACKED - VISIBLE ON MOBILE)
        ========================================================= */}
        <div className="block md:hidden space-y-5">
          {MOBILE_TESTIMONIALS.map((item, index) => (
            <ScrollReveal
              key={item.id}
              direction="up"
              delay={index * 80}
            >
              <div className="bg-surface text-foreground rounded-[24px] p-6 relative border border-border-theme shadow-sm">
                {/* Subtle Pale-Pink Quotation Mark Top-Right */}
                <span className="absolute top-5 right-6 text-4xl sm:text-5xl font-serif text-secondary/30 leading-none select-none pointer-events-none">
                  “
                </span>

                {/* Quote Text */}
                <p className="font-serif italic text-[16px] sm:text-[18px] text-foreground leading-snug mb-6 pr-6">
                  {item.quote}
                </p>

                {/* Author Row with Black Initials Badge */}
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-black dark:bg-white text-white dark:text-black flex items-center justify-center font-bold text-xs tracking-tight shrink-0">
                    {item.initials}
                  </div>
                  <div>
                    <h3 className="font-bold text-sm text-foreground font-sans">
                      {item.name}
                    </h3>
                    <p className="text-xs text-text-secondary font-sans">
                      {item.role}
                    </p>
                  </div>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </section>
  );
}
