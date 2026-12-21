"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";

export default function HowItWorksHero() {
  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 100,
    damping: 22,
    mass: 0.3,
  });
  const imageY = useTransform(smoothScroll, [0, 1], [0, -45]);
  const cardY = useTransform(smoothScroll, [0, 1], [0, 35]);
  const pillsY = useTransform(smoothScroll, [0, 1], [0, -25]);
  const textY = useTransform(smoothScroll, [0, 1], [0, -30]);
  const textOpacity = useTransform(smoothScroll, [0, 0.85], [1, 0.25]);

  return (
    <section
      ref={sectionRef}
      data-theme="light"
      className="relative overflow-hidden bg-transparent text-foreground pt-24 sm:pt-28 lg:pt-32 pb-16 sm:pb-20 lg:pb-24 px-4 sm:px-5 lg:px-6 border-b border-border-theme/60 transition-colors duration-300"
    >
      <div className="mx-auto max-w-[1440px] relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* LEFT COLUMN */}
          <motion.div
            style={{ y: textY, opacity: textOpacity }}
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 text-left"
          >
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
              className="inline-flex items-center gap-2 bg-[#FCE7F3]/80 dark:bg-secondary/20 border border-pink-200/80 dark:border-pink-500/20 rounded-full px-4 py-1.5 mb-6 shadow-2xs"
            >
              <span className="w-2 h-2 rounded-full bg-[#ff4f87]" />
              <span className="text-[11px] font-bold tracking-[0.18em] uppercase text-[#ff4f87]">
                HOW CREATORLINK WORKS
              </span>
            </motion.div>

            <motion.h1
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
              className="font-serif text-4xl sm:text-5xl lg:text-[60px] xl:text-[64px] font-medium tracking-tight text-slate-950 dark:text-foreground leading-[1.08] mb-5"
            >
              Great Collaborations Start With the{" "}
              <span className="inline-block bg-[#FCE7F3] dark:bg-secondary/30 text-slate-950 dark:text-pink-100 rounded-2xl px-3.5 py-0.5 align-baseline shadow-2xs">
                Right
              </span>{" "}
              Connection.
            </motion.h1>

            <motion.p
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.65, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
              className="text-base sm:text-lg text-slate-600 dark:text-text-secondary font-sans leading-relaxed mb-8 max-w-2xl"
            >
              CreatorLink brings brands and creators together to turn ideas into meaningful collaborations. Discover the right people, connect with each other and create content that makes an impact.
            </motion.p>

            <div className="flex flex-wrap items-center gap-3.5 mb-7">
              <Link
                href="/creators"
                className="inline-flex items-center justify-center gap-2 bg-[#ff4f87] hover:bg-[#d51662] text-white font-sans font-semibold text-xs sm:text-sm px-7 py-3.5 rounded-full shadow-md shadow-[#ff4f87]/25 hover:-translate-y-0.5 transition-all duration-300"
              >
                <span>Explore Creators</span>
                <span>→</span>
              </Link>
              <Link
                href="/signup?role=creator"
                className="inline-flex items-center justify-center bg-white dark:bg-white/10 hover:bg-rose-50 dark:hover:bg-white/15 text-slate-900 dark:text-foreground font-sans font-semibold text-xs sm:text-sm px-7 py-3.5 rounded-full border border-black/10 dark:border-white/15 shadow-xs transition-all duration-300"
              >
                Join as a Creator
              </Link>
            </div>

            <p className="text-xs text-slate-500 dark:text-text-secondary font-sans">
              One platform. Two sides. Endless possibilities to create together.
            </p>
          </motion.div>

          {/* RIGHT COLUMN */}
          <motion.div
            initial={{ opacity: 0, x: 32, scale: 0.96 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            transition={{ duration: 0.75, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-6 relative"
          >
            <div className="relative mx-auto lg:ml-auto lg:mr-0 w-full max-w-[680px] pt-6 pb-8 pl-4 sm:pl-8">
              {/* Top-left floating stage pills */}
              <motion.div
                style={{ y: pillsY }}
                className="absolute top-0 left-0 z-20 flex flex-wrap gap-2 max-w-[240px]"
              >
                {["DISCOVER", "CONNECT", "COLLABORATE"].map((pill) => (
                  <span
                    key={pill}
                    className="px-3.5 py-1.5 rounded-full bg-white dark:bg-[#1b1b1b] text-slate-800 dark:text-foreground text-[10px] font-bold tracking-widest uppercase border border-black/5 dark:border-white/10 shadow-sm"
                  >
                    {pill}
                  </span>
                ))}
              </motion.div>

              {/* Main Studio Image */}
              <motion.div
                style={{ y: imageY }}
                className="relative rounded-[28px] overflow-hidden aspect-[4/3.6] bg-slate-900 shadow-xl border border-white/80 dark:border-white/10"
              >
                <img
                  src="https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1000&q=80"
                  alt="Creator filming in studio"
                  className="w-full h-full object-cover"
                />
              </motion.div>

              {/* Bottom-left overlapping Shared Campaign Card */}
              <motion.div
                style={{ y: cardY }}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.65, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
                className="absolute bottom-0 left-0 z-20 w-[260px] max-w-[calc(100%-1rem)] sm:w-[300px] rounded-2xl bg-white/95 dark:bg-[#1b1b1b]/95 backdrop-blur-md p-4 shadow-xl border border-black/5 dark:border-white/10"
              >
                <div className="flex items-center justify-between gap-2 mb-2.5">
                  <span className="text-[10px] font-bold tracking-widest uppercase text-slate-400">
                    SHARED CAMPAIGN
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    CONNECTED
                  </span>
                </div>

                <div className="flex items-center gap-2 mb-2.5">
                  <span className="w-7 h-7 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
                    B
                  </span>
                  <span className="text-xs text-[#ff4f87]">♥</span>
                  <span className="w-7 h-7 rounded-full bg-rose-100 text-[#ff4f87] text-[10px] font-bold flex items-center justify-center">
                    C
                  </span>
                </div>

                <p className="text-sm font-bold text-slate-900 dark:text-foreground leading-snug">
                  Product Launch &amp; Creative Storytelling
                </p>
                <p className="text-[11px] text-slate-500 dark:text-text-secondary mt-1">
                  Authentic Reach · Agreed Deliverables
                </p>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
