"use client";

import React, { useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";

const creatorCards = [
  {
    id: "lifestyle",
    title: "Lifestyle & Visuals",
    subtitle: "Curated Visual Portfolio",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054698/creatorlink/public/avatars/gye9m9prpdv81gc9ipkp.webp",
    aspect: "h-[240px] sm:h-[270px] lg:h-[285px]",
    showDot: false,
  },
  {
    id: "culinary",
    title: "Culinary & Interior",
    subtitle: "Food & Design",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054706/creatorlink/public/avatars/qvmu4uqdqpexdchfnvys.webp",
    aspect: "h-[220px] sm:h-[240px] lg:h-[250px]",
    showDot: false,
  },
  {
    id: "beauty",
    title: "Beauty & Skincare",
    subtitle: "Available for Campaigns",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054701/creatorlink/public/avatars/qooau1mzc4okikpsrqri.webp",
    aspect: "h-[220px] sm:h-[250px] lg:h-[265px]",
    showDot: true,
  },
  {
    id: "fashion",
    title: "Fashion & Style",
    subtitle: "Original Content",
    image:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792054710/creatorlink/public/avatars/ra9dirifievmiawd57yl.webp",
    aspect: "h-[240px] sm:h-[260px] lg:h-[270px]",
    showDot: false,
  },
];

const containerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1,
      delayChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 22 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] },
  },
};

import { brandsHeroData } from "./brandsData";

export default function BrandsHero({ data = brandsHeroData } = {}) {
  const current = { ...brandsHeroData, ...(data || {}) };
  const activeCards =
    Array.isArray(current.creatorCards) && current.creatorCards.length > 0
      ? creatorCards.map((c, idx) => ({ ...c, ...(current.creatorCards[idx] || {}) }))
      : creatorCards;
  const heroRef = useRef(null);
  const [hoveredId, setHoveredId] = useState(null);

  // Silky scroll-linked parallax for the two bento columns
  const { scrollYProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 22,
    mass: 0.4,
  });

  const leftColY = useTransform(smoothProgress, [0, 1], [0, -45]);
  const rightColY = useTransform(smoothProgress, [0, 1], [0, 45]);

  return (
    <section
      ref={heroRef}
      data-theme="light"
      className="relative overflow-hidden bg-transparent text-foreground pt-24 pb-14 sm:pt-28 sm:pb-16 lg:pt-36 lg:pb-20 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-border-theme/60 transition-colors duration-300"
    >
      {/* Ambient Breathing Glows */}
      <motion.div
        animate={{ scale: [1, 1.12, 1], opacity: [0.55, 0.9, 0.55] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute left-1/4 top-1/3 -translate-x-1/2 -translate-y-1/2 h-[450px] w-[450px] rounded-full bg-secondary/[0.08] dark:bg-secondary/[0.05] blur-[140px]"
      />
      <motion.div
        animate={{ scale: [1, 1.15, 1], opacity: [0.45, 0.8, 0.45] }}
        transition={{
          duration: 8.5,
          delay: 1,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        className="pointer-events-none absolute right-1/4 bottom-1/4 translate-x-1/3 h-[420px] w-[420px] rounded-full bg-tertiary/[0.06] dark:bg-tertiary/[0.04] blur-[150px]"
      />

      <div className="mx-auto max-w-[1360px] relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 xl:gap-14 items-center">
          {/* =========================================================
              LEFT COLUMN: STAGGERED EDITORIAL CONTENT
          ========================================================= */}
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="lg:col-span-6 text-left"
          >
            {/* Small Pill */}
            <motion.div
              variants={itemVariants}
              className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-secondary/10 border border-secondary/20 mb-6"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-secondary animate-pulse" />
              <span className="text-[11px] font-bold tracking-[0.18em] uppercase text-secondary font-sans">
                {current.eyebrow}
              </span>
            </motion.div>

            {/* Main Heading */}
            <motion.h1
              variants={itemVariants}
              className="text-4xl sm:text-5xl lg:text-[54px] xl:text-6xl font-serif font-medium tracking-tight text-foreground leading-[1.12] mb-6"
            >
              {current.title}
            </motion.h1>

            {/* Supporting Text */}
            <motion.p
              variants={itemVariants}
              className="text-base sm:text-lg text-text-secondary font-sans leading-relaxed max-w-xl mb-8 sm:mb-10"
            >
              {current.subtitle}
            </motion.p>

            {/* CTA Buttons */}
            <motion.div
              variants={itemVariants}
              className="flex flex-wrap items-center gap-4 sm:gap-5 mb-10"
            >
              <motion.div whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href={current.primaryCtaLink || "/signup?role=brand"}
                  className="btn-primary-anim group inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 py-2.5 sm:px-7 sm:py-3.5 rounded-full bg-secondary hover:bg-secondary-dark text-white font-sans font-semibold text-xs sm:text-sm tracking-wide whitespace-nowrap shadow-md hover:shadow-[0_12px_28px_rgba(255,79,135,0.32)]"
                >
                  <span>{current.primaryCtaText}</span>
                  <span className="text-base leading-none group-hover:translate-x-1 transition-transform duration-200">
                    →
                  </span>
                </Link>
              </motion.div>

              <motion.div whileHover={{ y: -2, scale: 1.02 }} whileTap={{ scale: 0.98 }}>
                <Link
                  href={current.secondaryCtaLink || "/creators"}
                  className="btn-secondary-anim group inline-flex items-center justify-center gap-1.5 sm:gap-2 px-4 py-2.5 sm:px-7 sm:py-3.5 rounded-full bg-surface hover:bg-surface-muted border border-foreground/30 text-foreground font-sans font-semibold text-xs sm:text-sm tracking-wide whitespace-nowrap hover:border-secondary"
                >
                  <span>{current.secondaryCtaText}</span>
                  <span className="text-base leading-none group-hover:translate-x-1 transition-transform duration-200">
                    →
                  </span>
                </Link>
              </motion.div>
            </motion.div>

            {/* Divider Line & Trust Statement */}
            <motion.div
              variants={itemVariants}
              className="pt-6 border-t border-border-theme/60 flex items-center gap-3"
            >
              <div className="w-6 h-6 rounded-full bg-secondary/15 text-secondary flex items-center justify-center text-xs font-bold shrink-0">
                ✓
              </div>
              <p className="text-xs sm:text-sm text-text-secondary font-sans leading-snug">
                Discover creative talent · Build genuine connections · Create
                meaningful campaigns.
              </p>
            </motion.div>
          </motion.div>

          {/* =========================================================
              RIGHT COLUMN: FLOATING + PARALLAX + SPOTLIGHT BENTO GRID
          ========================================================= */}
          <div className="lg:col-span-6 grid grid-cols-2 gap-4 sm:gap-5 items-start">
            {/* LEFT BENTO COLUMN */}
            <motion.div
              style={{ y: leftColY }}
              className="flex flex-col gap-4 sm:gap-5"
            >
              {activeCards.slice(0, 2).map((card, idx) => {
                const isDimmed = hoveredId && hoveredId !== card.id;
                return (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 28, scale: 0.95 }}
                    animate={{
                      opacity: isDimmed ? 0.65 : 1,
                      scale: isDimmed ? 0.97 : 1,
                      y: hoveredId === card.id ? -6 : 0,
                    }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    onMouseEnter={() => setHoveredId(card.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  >
                    <motion.div
                      animate={{ y: [0, idx === 0 ? -8 : 8, 0] }}
                      transition={{
                        duration: idx === 0 ? 5.2 : 6.1,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className={`group relative w-full ${card.aspect} rounded-[24px] overflow-hidden bg-surface-muted shadow-md hover:shadow-[0_22px_45px_-12px_rgba(255,79,135,0.28)] transition-shadow duration-300 cursor-pointer`}
                    >
                      <Image
                        src={card.image || creatorCards[idx]?.image}
                        alt={card.title}
                        fill
                        unoptimized
                        priority={idx === 0}
                        sizes="(max-width: 640px) 46vw, (max-width: 1024px) 42vw, 320px"
                        className="object-cover object-center group-hover:scale-[1.07] transition-transform duration-700 ease-out"
                      />

                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />

                      <div className="absolute bottom-3 left-3 right-3 z-10">
                        <div className="inline-flex flex-col px-3 py-2 rounded-2xl bg-black/45 backdrop-blur-md border border-white/20 text-white max-w-full group-hover:bg-black/60 transition-colors duration-300">
                          <span className="text-[10px] font-bold tracking-[0.08em] uppercase leading-tight truncate">
                            {card.title}
                          </span>
                          <span className="text-[11px] font-sans text-white/85 leading-tight mt-0.5 truncate">
                            {card.subtitle}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                );
              })}
            </motion.div>

            {/* RIGHT BENTO COLUMN */}
            <motion.div
              style={{ y: rightColY }}
              className="flex flex-col gap-4 sm:gap-5 pt-8 sm:pt-12"
            >
              {activeCards.slice(2, 4).map((card, idx) => {
                const isDimmed = hoveredId && hoveredId !== card.id;
                return (
                  <motion.div
                    key={card.id}
                    initial={{ opacity: 0, y: 32, scale: 0.95 }}
                    animate={{
                      opacity: isDimmed ? 0.65 : 1,
                      scale: isDimmed ? 0.97 : 1,
                      y: hoveredId === card.id ? -6 : 0,
                    }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    onMouseEnter={() => setHoveredId(card.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  >
                    <motion.div
                      animate={{ y: [0, idx === 0 ? 8 : -8, 0] }}
                      transition={{
                        duration: idx === 0 ? 5.8 : 6.4,
                        delay: 0.4,
                        repeat: Infinity,
                        ease: "easeInOut",
                      }}
                      className={`group relative w-full ${card.aspect} rounded-[24px] overflow-hidden bg-surface-muted shadow-md hover:shadow-[0_22px_45px_-12px_rgba(255,79,135,0.28)] transition-shadow duration-300 cursor-pointer`}
                    >
                      <Image
                        src={card.image || creatorCards[idx + 2]?.image}
                        alt={card.title}
                        fill
                        unoptimized
                        sizes="(max-width: 640px) 46vw, (max-width: 1024px) 42vw, 320px"
                        className="object-cover object-center group-hover:scale-[1.07] transition-transform duration-700 ease-out"
                      />

                      <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-black/60 to-transparent pointer-events-none" />

                      <div className="absolute bottom-3 left-3 right-3 z-10">
                        <div className="inline-flex flex-col px-3 py-2 rounded-2xl bg-black/45 backdrop-blur-md border border-white/20 text-white max-w-full group-hover:bg-black/60 transition-colors duration-300">
                          <span className="text-[10px] font-bold tracking-[0.08em] uppercase leading-tight flex items-center gap-1.5 truncate">
                            {card.showDot && (
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                            )}
                            <span className="truncate">{card.title}</span>
                          </span>
                          <span className="text-[11px] font-sans text-white/85 leading-tight mt-0.5 truncate">
                            {card.subtitle}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  </motion.div>
                );
              })}
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}