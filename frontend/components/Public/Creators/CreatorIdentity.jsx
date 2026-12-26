"use client";

import React from "react";
import Image from "next/image";
import ScrollReveal from "@/components/theme/ScrollReveal";

import { creatorsIdentityData } from "./creatorsData";

export default function CreatorIdentity({ data = creatorsIdentityData } = {}) {
  const current = { ...creatorsIdentityData, ...(data || {}) };
  const profileFeatures =
    Array.isArray(current.profileFeatures) && current.profileFeatures.length > 0
      ? current.profileFeatures
      : creatorsIdentityData.profileFeatures;
  const showcaseCards =
    Array.isArray(current.showcaseCards) && current.showcaseCards.length > 0
      ? current.showcaseCards
      : [];
  const card1 = showcaseCards[0] || {};
  const card2 = showcaseCards[1] || {};
  const card3 = showcaseCards[2] || {};
  const card4 = showcaseCards[3] || {};
  const card5 = showcaseCards[4] || {};

  return (
    <section data-theme="light" className="relative overflow-hidden bg-transparent text-foreground pt-0 pb-16 sm:pb-20 lg:pb-28 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-border-theme/60 transition-colors duration-300">
      
      {/* Background ambient glow */}
      <div className="pointer-events-none absolute right-1/4 top-1/2 -translate-y-1/2 h-[400px] w-[400px] rounded-full bg-secondary/[0.04] dark:bg-secondary/[0.02] blur-[150px]" />

      <div className="mx-auto max-w-none relative z-10">
        
        {/* =========================================================
            1. TOP AREA: EDITORIAL INTRO + CREATOR PROFILE PILL
        ========================================================= */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10 sm:mb-14">
          
          {/* Left Intro Text */}
          <ScrollReveal direction="up" delay={0} className="max-w-2xl text-left">
            <span className="text-[11px] font-bold tracking-[0.22em] uppercase text-secondary font-sans block mb-3">
              {current.eyebrow}
            </span>
            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-medium tracking-tight text-slate-900 dark:text-foreground leading-[1.15] mb-4">
              {current.title}
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary font-sans leading-relaxed">
              {current.subtitle}
            </p>
          </ScrollReveal>

          {/* Right Creator Profile Pill */}
          <ScrollReveal direction="left" delay={100} className="flex-shrink-0">
            <div className="bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 rounded-full px-5 py-3 inline-flex items-center gap-3 shadow-sm">
              <div className="w-8 h-8 rounded-full bg-secondary/15 text-secondary font-sans font-bold text-xs flex items-center justify-center">
                CP
              </div>
              <div className="text-left">
                <span className="font-sans font-bold text-xs text-slate-900 dark:text-foreground block">
                  Your Creator Identity Starts Here.
                </span>
                <p className="text-[10px] font-sans font-medium text-slate-500 dark:text-text-muted">
                  Give brands a clear picture of your creativity, experience and content style.
                </p>
              </div>
            </div>
          </ScrollReveal>

        </div>

        {/* 4 Feature Points Row */}
        <ScrollReveal direction="up" delay={60} className="mb-10 sm:mb-12">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            {profileFeatures.map((feature, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 rounded-2xl p-4 flex items-center gap-3 shadow-2xs hover:-translate-y-0.5 transition-transform"
              >
                <div className="w-5 h-5 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold flex-shrink-0">
                  ✓
                </div>
                <span className="text-xs sm:text-sm font-sans font-medium text-slate-800 dark:text-foreground text-left">
                  {feature}
                </span>
              </div>
            ))}
          </div>
        </ScrollReveal>

        {/* =========================================================
            2. MAIN ASYMMETRIC MASONRY PORTFOLIO GRID
        ========================================================= */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-6 sm:gap-7 items-start">
          
          {/* -------------------------------------------------------
              COLUMN 1 (Lg: 3 cols): BEAUTY REEL & SPACES
          ------------------------------------------------------- */}
          <ScrollReveal direction="up" delay={80} className="lg:col-span-3 space-y-6 sm:space-y-7">
            
            {/* CARD 1: BEAUTY REEL */}
            <div className="group relative w-full h-[320px] sm:h-[350px] rounded-3xl overflow-hidden bg-slate-100 dark:bg-surface border border-black/[0.06] dark:border-white/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <Image
                src={card1.image || "https://res.cloudinary.com/atr5osne/image/upload/v1792054714/creatorlink/public/editorial/se3wpecdot8jphnowzci.webp"}
                alt={card1.title || "Beauty & Wellness Content Sample"}
                fill
                unoptimized
                sizes="(max-width: 640px) 100vw, 350px"
                className="object-cover group-hover:scale-[1.05] transition-transform duration-500 ease-out"
              />
              
              {/* Top Tag Pill */}
              <div className="absolute top-4 left-4 z-10">
                <span className="bg-white/90 dark:bg-surface/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase text-slate-900 dark:text-foreground border border-black/5 shadow-xs">
                  {card1.badge || "BEAUTY & WELLNESS"}
                </span>
              </div>

              {/* Bottom Text Overlay */}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 text-white text-left z-10 flex items-end justify-between">
                <div>
                  <h4 className="font-sans font-semibold text-sm text-white">
                    {card1.title || "Video Feature & Demo"}
                  </h4>
                  <p className="text-xs text-white/80 font-sans mt-0.5">
                    Original Creator Work
                  </p>
                </div>
                <div className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-md flex items-center justify-center text-white text-xs">
                  ▶
                </div>
              </div>
            </div>

            {/* CARD 5: SPACES */}
            <div className="group relative w-full h-[220px] sm:h-[240px] rounded-3xl overflow-hidden bg-slate-100 dark:bg-surface border border-black/[0.06] dark:border-white/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <Image
                src={card5.image || "https://res.cloudinary.com/atr5osne/image/upload/v1792054740/creatorlink/public/editorial/hwajtuk9gwkhujb9glj8.webp"}
                alt={card5.title || "Interior Design Sample"}
                fill
                sizes="(max-width: 640px) 100vw, 350px"
                className="object-cover group-hover:scale-[1.05] transition-transform duration-500 ease-out"
              />
              <div className="absolute top-4 left-4 z-10">
                <span className="bg-white/90 dark:bg-surface/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase text-slate-900 dark:text-foreground border border-black/5 shadow-xs">
                  {card5.badge || "SPACES & INTERIORS"}
                </span>
              </div>
            </div>

          </ScrollReveal>

          {/* -------------------------------------------------------
              COLUMN 2 (Lg: 3 cols): TALL LOOKBOOK CARD
          ------------------------------------------------------- */}
          <ScrollReveal direction="up" delay={160} className="lg:col-span-3">
            <div className="group relative w-full h-[566px] sm:h-[617px] rounded-3xl overflow-hidden bg-slate-100 dark:bg-surface border border-black/[0.06] dark:border-white/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <Image
                src={card2.image || "https://res.cloudinary.com/atr5osne/image/upload/v1792055946/creatorlink/public/editorial/pxw6resagifvayqppnqp.webp"}
                alt={card2.title || "Fashion & Editorial Photography Sample"}
                fill
                sizes="(max-width: 640px) 100vw, 400px"
                className="object-cover object-top group-hover:scale-[1.05] transition-transform duration-500 ease-out"
              />
              
              <div className="absolute top-4 right-4 z-10">
                <span className="bg-[#FCEFEF] dark:bg-secondary/20 text-secondary border border-secondary/30 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase shadow-xs">
                  {card2.badge || "PORTFOLIO LOOKBOOK"}
                </span>
              </div>

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-6 text-white text-left z-10">
                <span className="text-[10px] font-bold tracking-widest uppercase text-pink-200 block mb-1">
                  EDITORIAL SERIES
                </span>
                <h3 className="font-serif text-2xl sm:text-3xl font-medium text-white mb-1.5">
                  {card2.title || "Visual Aesthetics & Styling"}
                </h3>
                <p className="text-xs font-sans text-white/80">
                  Curated photography and brand deliverables
                </p>
              </div>
            </div>
          </ScrollReveal>

          {/* -------------------------------------------------------
              COLUMN 3 & 4 (Lg: 6 cols): TOP UGC & GASTRONOMY, BOTTOM WIDE FEATURED TRIP
          ------------------------------------------------------- */}
          <ScrollReveal direction="up" delay={240} className="lg:col-span-6 space-y-6 sm:space-y-7">
            
            {/* TOP ROW (2 SMALLER CARDS SIDE BY SIDE) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 sm:gap-7">
              
              {/* CARD 3: UGC EDITORIAL */}
              <div className="group relative w-full h-[220px] sm:h-[240px] rounded-3xl overflow-hidden bg-slate-100 dark:bg-surface border border-black/[0.06] dark:border-white/10 shadow-sm hover:shadow-xl transition-all duration-300">
                <Image
                  src={card3.image || "https://res.cloudinary.com/atr5osne/image/upload/v1792054733/creatorlink/public/campaigns/cru8rs8ckm8iszusol6z.webp"}
                  alt={card3.title || "UGC Product Feature Sample"}
                  fill
                  sizes="(max-width: 640px) 100vw, 350px"
                  className="object-cover group-hover:scale-[1.05] transition-transform duration-500 ease-out"
                />
                <div className="absolute top-4 left-4 z-10">
                  <span className="bg-white/90 dark:bg-surface/90 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase text-slate-900 dark:text-foreground border border-black/5 shadow-xs">
                    {card3.badge || "UGC CONTENT"}
                  </span>
                </div>
              </div>

              {/* CARD 4: GASTRONOMY */}
              <div className="group relative w-full h-[220px] sm:h-[240px] rounded-3xl overflow-hidden bg-slate-100 dark:bg-surface border border-black/[0.06] dark:border-white/10 shadow-sm hover:shadow-xl transition-all duration-300">
                <Image
                  src={card4.image || "https://res.cloudinary.com/atr5osne/image/upload/v1792055958/creatorlink/public/editorial/wknylb4namiugiypc1sn.webp"}
                  alt={card4.title || "Lifestyle Content Sample"}
                  fill
                  sizes="(max-width: 640px) 100vw, 350px"
                  className="object-cover group-hover:scale-[1.05] transition-transform duration-500 ease-out"
                />
                <div className="absolute top-4 left-4 z-10">
                  <span className="bg-[#FCEFEF]/90 dark:bg-secondary/20 text-secondary border border-secondary/30 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase shadow-xs">
                    {card4.badge || "FOOD & LIFESTYLE"}
                  </span>
                </div>
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-4 text-white text-left z-10">
                  <h4 className="font-sans font-semibold text-xs text-white">
                    {card4.title || "Morning Routine & Storytelling"}
                  </h4>
                </div>
              </div>

            </div>

            {/* BOTTOM ROW (WIDE CAMPAIGN CARD) */}
            <div className="group relative w-full h-[320px] sm:h-[350px] rounded-3xl overflow-hidden bg-slate-100 dark:bg-surface border border-black/[0.06] dark:border-white/10 shadow-sm hover:shadow-xl transition-all duration-300">
              <Image
                src="https://res.cloudinary.com/atr5osne/image/upload/v1792055986/creatorlink/public/editorial/baenp9gwb0oiigc80uuz.webp"
                alt="Travel & Hospitality Campaign Showcase"
                fill
                sizes="(max-width: 640px) 100vw, 700px"
                className="object-cover group-hover:scale-[1.05] transition-transform duration-500 ease-out"
              />
              
              <div className="absolute top-4 left-4 z-10">
                <span className="bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800/40 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold tracking-wider uppercase shadow-xs">
                  TRAVEL &amp; EXPERIENCES
                </span>
              </div>

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent p-6 text-white text-left z-10">
                <h3 className="font-serif text-xl sm:text-2xl font-medium text-white mb-1">
                  Destination Storytelling
                </h3>
                <p className="text-xs font-sans text-white/80">
                  Showcase brand experiences through evocative photography &amp; video
                </p>
              </div>
            </div>

          </ScrollReveal>

        </div>

      </div>
    </section>
  );
}
