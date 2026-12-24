"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import ScrollReveal from "@/components/theme/ScrollReveal";

const discoveryFeatures = [
  "Explore available campaigns.",
  "Discover opportunities across different niches.",
  "Understand campaign requirements.",
  "Find projects that suit your creative interests.",
];

const opportunities = [
  {
    id: "skincare",
    category: "SKINCARE & WELLNESS",
    badge: "98% MATCH",
    title: "Your Next Collaboration",
    subtitle: "Daily Routine · 1 Short Video + 2 Stories",
    campaignType: "Product Feature",
    deliverables: "1 Short Video + 2 Story frames",
    timeline: "Agreed before work starts",
    description:
      "Seeking creators who love authentic, relatable content and clean product demonstration for an everyday skincare routine.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792055924/creatorlink/public/avatars/icd4u9aqoj90ycvmdt1m.webp",
  },
  {
    id: "activewear",
    category: "ACTIVEWEAR & MOVEMENT",
    badge: "OPEN BRIEF",
    title: "Activewear Campaign",
    subtitle: "Routine integration · 1 Reel + 2 Stories",
    campaignType: "Routine Integration",
    deliverables: "1 Reel + 2 Story frames",
    timeline: "Agreed before work starts",
    description:
      "Seeking lifestyle creators for routine integration featuring workout & active leisure apparel in natural outdoor or gym settings.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054758/creatorlink/public/editorial/avjxgors8karuxcb8p43.webp",
  },
  {
    id: "heritage-villa",
    category: "BOUTIQUE STAYS & TRAVEL",
    badge: "FEATURED",
    title: "Heritage Villa Experience",
    subtitle: "Architectural storytelling · Photo + Video Series",
    campaignType: "Travel Storytelling",
    deliverables: "Short Video + Photo Series",
    timeline: "Flexible stay dates",
    description:
      "Authentic travel storytelling showcasing architectural spaces, culinary experiences and local hospitality at a heritage boutique stay.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054745/creatorlink/public/campaigns/tt4slqpoo1tprmx7ndss.webp",
  },
  {
    id: "morning-ritual",
    category: "LIFESTYLE & DESIGN",
    badge: "NEW MATCH",
    title: "Aesthetic Morning Ritual",
    subtitle: "Natural wellness · 1 Video + Image Carousel",
    campaignType: "Visual Showcase",
    deliverables: "1 Video + Image Carousel",
    timeline: "Agreed before work starts",
    description:
      "Curated lifestyle content highlighting calm morning routines, minimalist homeware, and natural wellness products.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054860/creatorlink/public/campaigns/tmkqzb5b64olyrrvyscm.webp",
  },
];

import { creatorsDiscoveryData } from "./creatorsData";

export default function CreatorDiscovery({ data = creatorsDiscoveryData } = {}) {
  const current = { ...creatorsDiscoveryData, ...(data || {}) };
  const activeOpportunities =
    Array.isArray(current.opportunities) && current.opportunities.length > 0
      ? current.opportunities
      : opportunities;
  const [selectedBrief, setSelectedBrief] = useState(null);

  return (
    <section
      data-theme="light"
      className="relative overflow-hidden bg-transparent text-foreground pt-12 sm:pt-16 lg:pt-20 pb-16 sm:pb-20 lg:pb-28 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-border-theme/60 transition-colors duration-300"
    >
      {/* Subtle Ambient Glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[480px] w-[480px] rounded-full bg-secondary/[0.04] dark:bg-secondary/[0.02] blur-[160px]" />

      <div className="mx-auto max-w-[1360px] relative z-10">
        {/* =========================================================
            1. TOP CONTENT: CENTERED INTRO
        ========================================================= */}
        <ScrollReveal
          direction="up"
          delay={0}
          className="text-center max-w-6xl mx-auto mb-8 sm:mb-12 lg:mb-14"
        >
          <span className="text-[11px] font-bold tracking-[0.22em] uppercase text-secondary font-sans inline-flex items-center gap-1.5 mb-3">
            <span>{current.eyebrow}</span>
          </span>
          <h2 className="text-[28px] sm:text-4xl lg:text-[42px] xl:text-5xl font-serif font-medium tracking-tight text-slate-900 dark:text-foreground leading-[1.15] mb-3 sm:mb-4 xl:whitespace-nowrap">
            {current.title}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary font-sans leading-relaxed max-w-4xl mx-auto px-1">
            {current.subtitle}
          </p>
        </ScrollReveal>

        {/* =========================================================
            2. LOOKBOOK STRIP
            - Mobile (<640px): Horizontal scroll + snap
            - Tablet (640px–1023px): 2-column grid
            - Desktop (1024px+): 4-column grid
        ========================================================= */}
        <ScrollReveal direction="up" delay={80}>
          <div
            className="
              flex overflow-x-auto snap-x snap-mandatory gap-4 pb-4 -mx-4 px-4
              sm:grid sm:grid-cols-2 sm:overflow-visible sm:mx-0 sm:px-0 sm:pb-0 sm:gap-5
              lg:grid-cols-4 lg:gap-6
              mb-8 sm:mb-12
              [scrollbar-width:none] [&::-webkit-scrollbar]:hidden
            "
          >
            {activeOpportunities.map((item) => (
              <div
                key={item.id}
                className="
                  group relative flex-shrink-0 w-[82vw] max-w-[300px] snap-center
                  sm:w-auto sm:max-w-none
                  h-[400px] sm:h-[420px] lg:h-[440px] xl:h-[460px]
                  rounded-[26px] overflow-hidden bg-slate-200 dark:bg-surface
                  shadow-sm hover:shadow-[0_20px_45px_-12px_rgba(255,79,135,0.22)]
                  sm:hover:-translate-y-1.5 transition-all duration-500 ease-out
                "
              >
                {/* Background Image */}
                <Image
                  src={item.image}
                  alt={item.title}
                  fill
                  sizes="(max-width: 640px) 82vw, (max-width: 1024px) 50vw, 25vw"
                  className="object-cover object-center group-hover:scale-[1.06] transition-transform duration-700 ease-out"
                />

                {/* Top Subtle Gradient for Badge Readability */}
                <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/30 to-transparent pointer-events-none" />

                {/* Bottom Rich Gradient Overlay */}
                <div className="absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-black/85 via-black/45 to-transparent pointer-events-none" />

                {/* Top Pills Row */}
                <div className="absolute top-4 inset-x-4 flex items-center justify-between gap-2 z-10">
                  <span className="bg-white/90 backdrop-blur-md text-slate-900 text-[9px] sm:text-[9.5px] font-bold tracking-[0.08em] uppercase px-2.5 py-1 rounded-full shadow-xs truncate">
                    {item.category}
                  </span>
                  <span className="bg-[#FCE7EB]/95 backdrop-blur-md text-slate-900 text-[9px] sm:text-[9.5px] font-bold tracking-[0.08em] uppercase px-2.5 py-1 rounded-full shadow-xs whitespace-nowrap flex-shrink-0">
                    {item.badge}
                  </span>
                </div>

                {/* Bottom Typography & CTA */}
                <div className="absolute bottom-5 inset-x-5 text-left z-10">
                  <h3 className="font-serif text-[21px] sm:text-[22px] leading-snug font-medium text-white mb-1">
                    {item.title}
                  </h3>
                  <p className="text-xs font-sans text-white/85 mb-4 truncate">
                    {item.subtitle}
                  </p>
                  <button
                    type="button"
                    onClick={() => setSelectedBrief(item)}
                    className="inline-flex items-center gap-1.5 bg-white hover:bg-[#FCE7EB] text-slate-900 font-sans font-bold text-[10.5px] tracking-wider uppercase px-4 py-2 rounded-full shadow-sm hover:shadow-md transition-all duration-200 cursor-pointer"
                  >
                    <span>VIEW BRIEF</span>
                    <span className="group-hover:translate-x-0.5 transition-transform duration-200">
                      →
                    </span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Mobile swipe hint */}
          <p className="sm:hidden text-center text-[11px] font-sans text-slate-400 dark:text-text-muted -mt-4 mb-6">
            Swipe to explore more opportunities →
          </p>
        </ScrollReveal>

        {/* =========================================================
            3. BOTTOM CTA & MINIMAL FEATURE STRIP
        ========================================================= */}
        <ScrollReveal
          direction="up"
          delay={140}
          className="flex flex-col items-center text-center"
        >
          <Link
            href={current.ctaLink || "/signup?role=creator"}
            className="group inline-flex items-center justify-center gap-2 bg-[#1C1917] dark:bg-white text-white dark:text-black hover:bg-secondary dark:hover:bg-secondary dark:hover:text-white font-sans font-bold text-xs tracking-wider uppercase py-3.5 px-7 rounded-full shadow-sm hover:shadow-[0_12px_28px_rgba(255,79,135,0.28)] hover:-translate-y-0.5 transition-all duration-300 mb-6"
          >
            <span>{current.ctaText}</span>
            <span className="group-hover:translate-x-1 transition-transform duration-200">
              →
            </span>
          </Link>

          {/* Clean Borderless 4-Point Strip */}
          <div className="flex flex-wrap xl:flex-nowrap items-center justify-center gap-x-3 lg:gap-x-4 gap-y-2 text-xs sm:text-[13px] font-sans text-slate-500 dark:text-text-muted max-w-none xl:whitespace-nowrap">
            {(Array.isArray(current.tickerItems) && current.tickerItems.length > 0
              ? current.tickerItems
              : discoveryFeatures
            ).map((feature, idx, arr) => (
              <React.Fragment key={feature + idx}>
                <span>{feature}</span>
                {idx < arr.length - 1 && (
                  <span className="hidden sm:inline-block w-1.5 h-1.5 rounded-full bg-secondary/40 flex-shrink-0" />
                )}
              </React.Fragment>
            ))}
          </div>
        </ScrollReveal>
      </div>

      {/* =========================================================
          4. INTERACTIVE "VIEW BRIEF" MODAL
      ========================================================= */}
      {selectedBrief && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4"
          onClick={() => setSelectedBrief(null)}
        >
          <div
            className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-[28px] bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 shadow-2xl text-left"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header Image */}
            <div className="relative h-44 sm:h-48 w-full flex-shrink-0">
              <Image
                src={selectedBrief.image}
                alt={selectedBrief.title}
                fill
                sizes="(max-width: 640px) 100vw, 512px"
                className="object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
              <button
                type="button"
                aria-label="Close brief"
                onClick={() => setSelectedBrief(null)}
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-white/90 hover:bg-white text-slate-900 flex items-center justify-center text-sm font-bold shadow-sm cursor-pointer transition-colors"
              >
                ✕
              </button>
              <div className="absolute bottom-4 left-5 right-5 flex items-center justify-between gap-2">
                <span className="bg-white/90 text-slate-900 text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full truncate">
                  {selectedBrief.category}
                </span>
                <span className="bg-[#FCE7EB] text-slate-900 text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full flex-shrink-0">
                  {selectedBrief.badge}
                </span>
              </div>
            </div>

            {/* Modal Content */}
            <div className="p-5 sm:p-7">
              <h3 className="font-serif text-2xl font-medium text-slate-900 dark:text-foreground mb-2">
                {selectedBrief.title}
              </h3>
              <p className="text-sm text-slate-600 dark:text-text-secondary leading-relaxed mb-5">
                {selectedBrief.description}
              </p>

              <div className="bg-[#FDF0F3] dark:bg-secondary/10 border border-[#F7D8DF] dark:border-secondary/20 rounded-2xl p-4 text-xs sm:text-sm font-sans space-y-2.5 mb-6">
                <div className="flex justify-between items-center gap-4">
                  <span className="text-slate-500 dark:text-text-muted">
                    Campaign Type:
                  </span>
                  <span className="font-bold text-slate-900 dark:text-foreground text-right">
                    {selectedBrief.campaignType}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span className="text-slate-500 dark:text-text-muted">
                    Deliverables:
                  </span>
                  <span className="font-medium text-slate-800 dark:text-foreground text-right">
                    {selectedBrief.deliverables}
                  </span>
                </div>
                <div className="flex justify-between items-center gap-4">
                  <span className="text-slate-500 dark:text-text-muted">
                    Timeline:
                  </span>
                  <span className="font-medium text-slate-800 dark:text-foreground text-right">
                    {selectedBrief.timeline}
                  </span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <Link
                  href="/signup?role=creator"
                  className="flex-1 inline-flex items-center justify-center gap-2 bg-[#1C1917] dark:bg-white text-white dark:text-black hover:bg-secondary dark:hover:bg-secondary dark:hover:text-white font-sans font-bold text-xs tracking-wider uppercase py-3.5 px-6 rounded-full transition-colors duration-200"
                >
                  <span>APPLY / EXPLORE</span>
                  <span>→</span>
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedBrief(null)}
                  className="px-5 py-3.5 rounded-full border border-slate-300 dark:border-white/20 text-slate-700 dark:text-foreground hover:border-secondary text-xs font-semibold uppercase tracking-wider cursor-pointer transition-colors"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}