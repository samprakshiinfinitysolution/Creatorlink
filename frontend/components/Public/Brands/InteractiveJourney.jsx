"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import ScrollReveal from "@/components/theme/ScrollReveal";

const STAGES = [
  {
    id: "01",
    badge: "STAGE 01 • STEP 1 OF 7",
    label: "Create Your Brief",
    title: "Start With a Clear Campaign Idea.",
    desc: "Share your campaign details, target audience, content requirements, budget and expected timeline.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792055989/creatorlink/public/editorial/xedvtbznkr5xa0ueowdf.webp",
    tags: ["Goal", "Deliverables", "Timeline", "Budget"],
  },
  {
    id: "02",
    badge: "STAGE 02 • STEP 2 OF 7",
    label: "Discover Creators",
    title: "Explore Creators That Fit Your Brand.",
    desc: "Browse profiles across Fashion, Lifestyle, Travel & Tech to match your niche and visual style.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054698/creatorlink/public/avatars/gye9m9prpdv81gc9ipkp.webp",
    tags: ["Fashion & Beauty", "Food & Lifestyle", "Travel", "Tech"],
  },
  {
    id: "03",
    badge: "STAGE 03 • STEP 3 OF 7",
    label: "Connect With Creators",
    title: "Start a Conversation With the Right Creators.",
    desc: "Reach out with your brief, discuss creative direction, check availability and align on interest.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054710/creatorlink/public/avatars/ra9dirifievmiawd57yl.webp",
    tags: ["Share Brief", "Creative Ideas", "Availability", "Alignment"],
  },
  {
    id: "04",
    badge: "STAGE 04 • STEP 4 OF 7",
    label: "Finalize the Details",
    title: "Make Sure Everyone Is on the Same Page.",
    desc: "Confirm agreed deliverables, transparent pricing, launch deadlines and content guidelines upfront.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054701/creatorlink/public/avatars/qooau1mzc4okikpsrqri.webp",
    tags: ["Deliverables", "Compensation", "Deadlines", "Usage Rights"],
  },
  {
    id: "05",
    badge: "STAGE 05 • STEP 5 OF 7",
    label: "Content Creation",
    title: "Let Creators Bring Your Campaign to Life.",
    desc: "From concept development and filming to editing and final upload — authentic content in their style.",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054706/creatorlink/public/avatars/qvmu4uqdqpexdchfnvys.webp",
    tags: ["Concept", "Filming", "Editing", "Submission"],
  },
  {
    id: "06",
    badge: "STAGE 06 • STEP 6 OF 7",
    label: "Review Content",
    title: "Review the Work and Share Feedback.",
    desc: "Inspect submitted drafts against your brief, share clear actionable notes and approve final assets.",
    image:
      "https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=80",
    tags: ["Draft Review", "Brand Check", "Feedback", "Approval"],
  },
  {
    id: "07",
    badge: "STAGE 07 • STEP 7 OF 7",
    label: "Complete the Campaign",
    title: "Build Lasting Creative Partnerships.",
    desc: "Wrap up completed deliverables smoothly, close agreed terms and re-engage top creators anytime.",
    image:
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=1000&q=80",
    tags: ["Asset Archive", "Wrap Up", "Relationships", "Next Launch"],
  },
];

import { brandsInteractiveJourneyData } from "./brandsData";

export default function InteractiveJourney({ data = brandsInteractiveJourneyData } = {}) {
  const current = { ...brandsInteractiveJourneyData, ...(data || {}) };
  const stages =
    Array.isArray(current.steps) && current.steps.length > 0
      ? current.steps
      : STAGES;
  const [activeIndex, setActiveIndex] = useState(0);
  const total = stages.length;

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % total);
    }, 4000);
    return () => clearInterval(timer);
  }, [total]);

  const prevIndex = (activeIndex - 1 + total) % total;
  const nextIndex = (activeIndex + 1) % total;

  const handlePrev = () => setActiveIndex(prevIndex);
  const handleNext = () => setActiveIndex(nextIndex);

  // Calculate shortest circular offset (-1 = left, 0 = center, +1 = right)
  const getRelativePosition = (idx) => {
    if (idx === activeIndex) return 0;
    if (idx === prevIndex) return -1;
    if (idx === nextIndex) return 1;
    return null;
  };

  return (
    <section
      data-theme="light"
      className="relative overflow-hidden bg-transparent text-foreground py-16 sm:py-20 lg:py-24 px-0 border-b border-border-theme/60 transition-colors duration-300"
    >
      {/* Ambient Glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[460px] w-[620px] rounded-full bg-secondary/[0.06] blur-[150px]" />

      <div className="mx-auto max-w-none relative z-10">
        {/* =========================================================
            1. CENTERED EDITORIAL HEADER
        ========================================================= */}
        <ScrollReveal
          direction="up"
          delay={0}
          className="text-center max-w-none mx-auto mb-10 sm:mb-14"
        >
          <span className="text-[11px] font-bold tracking-[0.22em] uppercase text-secondary font-sans inline-flex items-center gap-1.5 mb-3">
            <span>✦</span>
            <span>{current.eyebrow}</span>
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-[40px] xl:text-5xl font-serif font-medium tracking-tight text-foreground leading-[1.15] mb-3.5 xl:whitespace-nowrap">
            {current.title}
          </h2>
          <p className="text-sm sm:text-base text-text-secondary font-sans leading-relaxed max-w-none mx-auto xl:whitespace-nowrap">
            {current.subtitle}
          </p>
        </ScrollReveal>

        {/* =========================================================
            2. 3D CENTER-FOCUS COVERFLOW CAROUSEL
        ========================================================= */}
        <div
          className="relative w-full h-[330px] sm:h-[360px] lg:h-[390px] flex items-center justify-center"
          style={{ perspective: "1200px" }}
        >
          {stages.map((stage, idx) => {
            const pos = getRelativePosition(idx);
            if (pos === null) return null;

            const isCenter = pos === 0;
            const isLeft = pos === -1;
            const isRight = pos === 1;

            return (
              <motion.div
                key={stage.id}
                initial={false}
                animate={{
                  x: isCenter ? "0%" : isLeft ? "-62%" : "62%",
                  scale: isCenter ? 1 : 0.82,
                  rotateY: isCenter ? 0 : isLeft ? 14 : -14,
                  opacity: isCenter ? 1 : 0.5,
                  zIndex: isCenter ? 20 : 10,
                }}
                transition={{
                  type: "spring",
                  stiffness: 220,
                  damping: 26,
                  mass: 0.9,
                }}
                onClick={() => {
                  if (isLeft) handlePrev();
                  if (isRight) handleNext();
                }}
                className={`absolute w-full max-w-[320px] sm:max-w-[520px] lg:max-w-[700px] xl:max-w-[760px] h-[310px] sm:h-[360px] lg:h-[400px] rounded-[24px] overflow-hidden bg-slate-900 shadow-2xl border border-white/15 select-none ${isCenter
                  ? "cursor-default"
                  : "hidden md:block cursor-pointer hover:opacity-75 transition-opacity"
                  }`}
                style={{ transformStyle: "preserve-3d" }}
              >
                {/* Background Image */}
                <img
                  src={stage.image || "https://res.cloudinary.com/atr5osne/image/upload/v1792055989/creatorlink/public/editorial/xedvtbznkr5xa0ueowdf.webp"}
                  alt={stage.label}
                  className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-700"
                />

                {/* Smooth Dark Editorial Gradient Overlay */}
                <div
                  className={`absolute inset-0 transition-opacity duration-300 ${isCenter
                    ? "bg-gradient-to-t from-black/85 via-black/35 to-black/15"
                    : "bg-black/45"
                    }`}
                />

                {/* Top Badge */}
                <div className="absolute top-4 left-4 sm:top-6 sm:left-6 z-10">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md border border-white/25 text-[10px] font-bold tracking-[0.14em] uppercase text-white shadow-xs">
                    <span className="text-secondary">✦</span>
                    <span>{stage.badge}</span>
                  </span>
                </div>

                {/* Bottom Content Overlay */}
                <div className="absolute inset-x-0 bottom-0 p-5 sm:p-7 lg:p-8 z-10 text-left text-white">
                  <h3 className="text-xl sm:text-2xl lg:text-[28px] font-serif font-medium tracking-tight leading-snug mb-1.5">
                    {stage.id} · {stage.label}
                  </h3>

                  {isCenter && (
                    <>
                      <p className="text-xs sm:text-sm text-white/85 font-sans leading-relaxed max-w-xl mb-4">
                        {stage.desc}
                      </p>

                      {/* Crisp Mini Pills */}
                      <div className="flex flex-wrap items-center gap-2">
                        {stage.tags.map((tag) => (
                          <span
                            key={tag}
                            className="px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 text-[10px] sm:text-[11px] font-medium text-white/95 font-sans"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </motion.div>
            );
          })}

          {/* Left Navigation Arrow */}
          <button
            type="button"
            onClick={handlePrev}
            aria-label="Previous stage"
            className="absolute left-2 sm:left-[calc(50%-285px)] lg:left-[calc(50%-375px)] xl:left-[calc(50%-405px)] z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/95 backdrop-blur-md border border-border-theme text-foreground hover:border-secondary hover:text-secondary shadow-lg flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M15 19l-7-7 7-7"
              />
            </svg>
          </button>

          {/* Right Navigation Arrow */}
          <button
            type="button"
            onClick={handleNext}
            aria-label="Next stage"
            className="absolute right-2 sm:right-[calc(50%-285px)] lg:right-[calc(50%-375px)] xl:right-[calc(50%-405px)] z-30 w-10 h-10 sm:w-11 sm:h-11 rounded-full bg-surface/95 backdrop-blur-md border border-border-theme text-foreground hover:border-secondary hover:text-secondary shadow-lg flex items-center justify-center transition-all duration-200 hover:scale-105 active:scale-95 cursor-pointer"
          >
            <svg
              className="w-4 h-4 sm:w-5 sm:h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9 5l7 7-7 7"
              />
            </svg>
          </button>
        </div>

        {/* =========================================================
            3. BOTTOM PAGINATION DOTS
        ========================================================= */}
        <div className="flex items-center justify-center gap-2 mt-7 sm:mt-9">
          {stages.map((stage, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={stage.id}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Go to stage ${stage.id}: ${stage.label}`}
                className={`h-2 rounded-full transition-all duration-300 cursor-pointer ${isActive
                  ? "w-8 bg-secondary shadow-xs"
                  : "w-2 bg-secondary/25 hover:bg-secondary/50"
                  }`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}