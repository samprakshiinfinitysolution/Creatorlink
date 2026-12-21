// "use client";

// import React from "react";
// import Link from "next/link";
// import ScrollReveal from "@/components/theme/ScrollReveal";

// // =========================================================
// // CENTRALIZED MOCK DATA (UI ONLY - READY FOR API REPLACEMENT)
// // =========================================================
// const ENTERPRISE_DATA = {
//   eyebrow: "FOR BRANDS & ENTERPRISES",
//   title: "Brands, meet your creative advantage.",
//   description:
//     "Eliminate weeks of messy agency emails. Discover creators, launch campaigns, review content, and manage collaborations in one place.",
//   metrics: [
//     {
//       id: "roi",
//       value: "+340%",
//       label: "Avg Campaign ROI",
//       indicator: "Performance",
//       indicatorColor: "emerald",
//     },
//     {
//       id: "reach",
//       value: "18.2M",
//       label: "Audited Reach",
//       indicator: "Audited",
//       indicatorColor: "zinc",
//     },
//     {
//       id: "delivery",
//       value: "99.4%",
//       label: "On-Time Delivery",
//       indicator: "SLA Guaranteed",
//       indicatorColor: "zinc",
//     },
//     {
//       id: "escrow",
//       value: "₹2.5Cr+",
//       label: "Campaigns Powered",
//       indicator: "Total Volume",
//       indicatorColor: "zinc",
//     },
//   ],
//   cta: {
//     heading: "Launch high-impact brand campaigns in minutes.",
//     subheading:
//       "The all-in-one platform from creator discovery to content approval and delivery.",
//     desktopButtonText: "Launch Your Campaign",
//     mobileButtonText: "LAUNCH CAMPAIGN NOW",
//   },
// };

// // =========================================================
// // MAIN COMPONENT
// // =========================================================
// export default function EnterpriseLuxury() {
//   const { eyebrow, title, description, metrics, cta } = ENTERPRISE_DATA;

//   return (
//     <section data-theme="dark" className="relative overflow-hidden bg-transparent text-foreground md:text-white pt-6 pb-6 md:pt-10 md:pb-24 px-0 md:px-6 lg:px-10 xl:px-12 border-t border-border-theme/40 md:border-zinc-800/80 transition-colors duration-300">
//       {/* Background Subtle Pink Ambient Glow */}
//       <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[450px] w-[450px] rounded-full bg-secondary/[0.05] blur-[150px] hidden md:block" />

//       <div className="mx-auto max-w-none relative z-10">
//         {/* =========================================================
//             DESKTOP LAYOUT (VISIBLE ON MD+)
//         ========================================================= */}
//         <div className="hidden md:block">
//           {/* HEADER AREA */}
//           <ScrollReveal direction="up" className="mb-10 max-w-none">
//             <span className="text-xs font-bold tracking-[0.2em] uppercase text-secondary block mb-3">
//               {eyebrow}
//             </span>
//             <h2 className="text-3xl md:text-4xl lg:text-5xl font-serif font-medium tracking-tight text-white mb-4 xl:whitespace-nowrap">
//               {title}
//             </h2>
//             <p className="text-base text-zinc-400 leading-relaxed max-w-2xl">
//               {description}
//             </p>
//           </ScrollReveal>

//           {/* 4 METRIC CARDS (Responsive: 1 col on mobile, 2 on tablet, 4 on desktop) */}
//           <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6 mb-8">
//             {metrics.map((metric, index) => (
//               <ScrollReveal
//                 key={metric.id}
//                 direction="up"
//                 delay={index * 100}
//                 className="relative group overflow-hidden rounded-2xl border border-zinc-800/90 bg-zinc-900/60 p-5 lg:p-6 transition-all duration-300 hover:border-secondary/60 hover:shadow-[0_0_25px_rgba(255,79,135,0.22)] hover:bg-zinc-900/80"
//               >
//                 {/* Accent / Status Indicator */}
//                 <div className="flex items-center justify-between mb-4">
//                   <span
//                     className={`text-[10px] font-semibold tracking-wider uppercase px-2.5 py-1 rounded-full border transition-colors ${
//                       metric.indicatorColor === "emerald"
//                         ? "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
//                         : "bg-zinc-800/60 text-zinc-400 border-zinc-700/50 group-hover:border-secondary/30 group-hover:text-secondary"
//                     }`}
//                   >
//                     {metric.indicator}
//                   </span>

//                   {/* Subtle Glowing Accent Dot */}
//                   <span className="h-2 w-2 rounded-full bg-zinc-700 group-hover:bg-secondary group-hover:shadow-[0_0_8px_#ff4f87] transition-all duration-300" />
//                 </div>

//                 {/* Large Metric Value */}
//                 <div className="text-3xl lg:text-4xl font-bold font-serif text-white tracking-tight mb-1">
//                   {metric.value}
//                 </div>

//                 {/* Small Supporting Label */}
//                 <div className="text-xs lg:text-sm text-zinc-400 font-medium">
//                   {metric.label}
//                 </div>
//               </ScrollReveal>
//             ))}
//           </div>

//           {/* WIDE DARK BOTTOM CTA PANEL */}
//           <ScrollReveal direction="up" delay={200} className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-6 lg:p-8 flex flex-row items-center justify-between gap-6 shadow-xl backdrop-blur-xs">
//             <div className="max-w-2xl">
//               <h3 className="text-lg lg:text-xl font-serif font-medium text-white">
//                 {cta.heading}
//               </h3>
//               <p className="text-xs lg:text-sm text-zinc-400 mt-1">
//                 {cta.subheading}
//               </p>
//             </div>

//             {/* Pink Button CTA */}
//             <Link
//               href="/signup?role=brand"
//               className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-secondary text-white text-xs lg:text-sm font-semibold shadow-[0_0_20px_rgba(255,79,135,0.35)] hover:bg-secondary-dark hover:shadow-[0_0_30px_rgba(255,79,135,0.5)] transition-all duration-300 group cursor-pointer whitespace-nowrap shrink-0"
//             >
//               <span>{cta.desktopButtonText}</span>
//               <span className="group-hover:translate-x-1 transition-transform duration-300 text-sm">
//                 →
//               </span>
//             </Link>
//           </ScrollReveal>
//         </div>

//         {/* =========================================================
//             MOBILE LAYOUT (BLACK ROUNDED CONTAINER - VISIBLE ON MOBILE)
//         ========================================================= */}
//         <div className="block md:hidden mx-3.5 rounded-[32px] bg-black border border-zinc-800/90 p-6 shadow-2xl relative overflow-hidden text-white">
//           {/* Subtle Mobile Glow */}
//           <div className="pointer-events-none absolute right-0 top-0 h-48 w-48 rounded-full bg-secondary/[0.06] blur-[70px]" />

//           {/* HEADER */}
//           <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-secondary block mb-2">
//             {eyebrow}
//           </span>
//           <h2 className="text-2xl font-serif font-medium tracking-tight text-white leading-snug mb-3">
//             {title}
//           </h2>
//           <p className="text-xs text-zinc-400 leading-relaxed mb-6">
//             {description}
//           </p>

//           {/* 2 x 2 METRIC GRID */}
//           <div className="grid grid-cols-2 gap-3 mb-6">
//             {metrics.map((metric) => (
//               <div
//                 key={metric.id}
//                 className="p-4 rounded-2xl bg-zinc-900/80 border border-zinc-800 flex flex-col justify-between min-h-[100px]"
//               >
//                 {/* Metric Value */}
//                 <div className="text-2xl font-bold font-serif tracking-tight text-white">
//                   {metric.value}
//                 </div>

//                 {/* Supporting Label Below */}
//                 <div className="text-[11px] text-zinc-400 font-medium leading-tight mt-2">
//                   {metric.label}
//                 </div>
//               </div>
//             ))}
//           </div>

//           {/* FULL-WIDTH PINK MOBILE CTA */}
//           <Link
//             href="/signup?role=brand"
//             className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-full bg-secondary text-white font-semibold text-xs tracking-wider uppercase shadow-[0_0_20px_rgba(255,79,135,0.4)] active:scale-[0.98] transition-all cursor-pointer"
//           >
//             <span>{cta.mobileButtonText}</span>
//             <span className="text-sm">⚡</span>
//           </Link>
//         </div>
//       </div>
//     </section>
//   );
// }






"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { motion, useMotionValue, useSpring, useMotionTemplate } from "framer-motion";
import ScrollReveal from "@/components/theme/ScrollReveal";

// =========================================================
// CENTRALIZED MOCK DATA
// =========================================================
const ENTERPRISE_DATA = {
  eyebrow: "FOR BRANDS & ENTERPRISES",
  title: "Brands, meet your creative advantage.",
  description:
    "Eliminate weeks of messy agency emails. Discover creators, launch campaigns, review content, and manage collaborations in one place.",
  metrics: [
    {
      id: "roi",
      value: "+340%",
      label: "Avg Campaign ROI",
      indicator: "Performance",
      indicatorColor: "emerald",
    },
    {
      id: "reach",
      value: "18.2M",
      label: "Audited Reach",
      indicator: "Audited",
      indicatorColor: "zinc",
    },
    {
      id: "delivery",
      value: "99.4%",
      label: "On-Time Delivery",
      indicator: "SLA Guaranteed",
      indicatorColor: "zinc",
    },
    {
      id: "escrow",
      value: "₹2.5Cr+",
      label: "Campaigns Powered",
      indicator: "Total Volume",
      indicatorColor: "zinc",
    },
  ],
  cta: {
    heading: "Launch high-impact brand campaigns in minutes.",
    subheading:
      "The all-in-one platform from creator discovery to content approval and delivery.",
    desktopButtonText: "Launch Your Campaign",
    mobileButtonText: "LAUNCH CAMPAIGN NOW",
  },
};

// =========================================================
// BLUE & PINK LIQUID SILK WAVES + DUAL AMBIENT GLOW
// =========================================================
function CreatorLinkBg() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden hidden md:block">
      {/* 1. Pink Glow (Right Top) */}
      <motion.div
        animate={{ scale: [1, 1.12, 1], opacity: [0.65, 0.9, 0.65] }}
        transition={{ duration: 9, repeat: Infinity, ease: "easeInOut" }}
        className="absolute right-[4%] -top-24 h-[520px] w-[700px] rounded-full blur-[130px]"
        style={{
          background:
            "radial-gradient(ellipse, rgba(255,79,135,0.34) 0%, rgba(59,130,246,0.18) 50%, transparent 72%)",
        }}
      />

      {/* 2. Blue Glow (Bottom Left) */}
      <motion.div
        animate={{ scale: [1.05, 0.95, 1.05], opacity: [0.5, 0.78, 0.5] }}
        transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
        className="absolute -left-24 bottom-[-60px] h-[420px] w-[580px] rounded-full blur-[125px]"
        style={{
          background:
            "radial-gradient(circle, rgba(59,130,246,0.32) 0%, rgba(255,79,135,0.14) 55%, transparent 75%)",
        }}
      />

      {/* 3. Smooth Flowing Blue & Pink Liquid Silk Waves */}
      <svg
        viewBox="0 0 1440 520"
        fill="none"
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full opacity-80"
      >
        <defs>
          <linearGradient id="silkBluePink" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0" />
            <stop offset="35%" stopColor="#3b82f6" stopOpacity="0.6" />
            <stop offset="70%" stopColor="#ff4f87" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#ff4f87" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="silkPinkBlue" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ff4f87" stopOpacity="0" />
            <stop offset="35%" stopColor="#ff7aa2" stopOpacity="0.48" />
            <stop offset="72%" stopColor="#60a5fa" stopOpacity="0.55" />
            <stop offset="100%" stopColor="#3b82f6" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="silkFillBP" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3b82f6" stopOpacity="0.14" />
            <stop offset="55%" stopColor="#ff4f87" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#08090d" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Wave 1 (Filled Blue-Pink ribbon) */}
        <motion.path
          d="M -100 320 C 260 180, 620 420, 1020 240 C 1220 150, 1380 210, 1540 160 L 1540 540 L -100 540 Z"
          fill="url(#silkFillBP)"
          animate={{
            d: [
              "M -100 320 C 260 180, 620 420, 1020 240 C 1220 150, 1380 210, 1540 160 L 1540 540 L -100 540 Z",
              "M -100 280 C 300 390, 680 150, 1060 280 C 1260 350, 1390 200, 1540 220 L 1540 540 L -100 540 Z",
              "M -100 320 C 260 180, 620 420, 1020 240 C 1220 150, 1380 210, 1540 160 L 1540 540 L -100 540 Z",
            ],
          }}
          transition={{ duration: 12, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Wave 2 (Glowing Blue → Pink stroke) */}
        <motion.path
          d="M -100 250 C 300 90, 680 380, 1100 180 C 1280 95, 1410 170, 1540 120"
          stroke="url(#silkBluePink)"
          strokeWidth="2.5"
          animate={{
            d: [
              "M -100 250 C 300 90, 680 380, 1100 180 C 1280 95, 1410 170, 1540 120",
              "M -100 190 C 340 340, 720 100, 1120 240 C 1300 300, 1420 140, 1540 180",
              "M -100 250 C 300 90, 680 380, 1100 180 C 1280 95, 1410 170, 1540 120",
            ],
          }}
          transition={{ duration: 14, repeat: Infinity, ease: "easeInOut" }}
        />

        {/* Wave 3 (Counter-moving Pink → Blue stroke) */}
        <motion.path
          d="M -100 370 C 360 440, 760 220, 1180 330 C 1340 370, 1440 280, 1540 260"
          stroke="url(#silkPinkBlue)"
          strokeWidth="1.8"
          animate={{
            d: [
              "M -100 370 C 360 440, 760 220, 1180 330 C 1340 370, 1440 280, 1540 260",
              "M -100 330 C 320 240, 780 420, 1160 260 C 1320 200, 1420 330, 1540 310",
              "M -100 370 C 360 440, 760 220, 1180 330 C 1340 370, 1440 280, 1540 260",
            ],
          }}
          transition={{ duration: 11, repeat: Infinity, ease: "easeInOut" }}
        />
      </svg>
    </div>
  );
}

// =========================================================
// MAIN COMPONENT
// =========================================================
export default function EnterpriseLuxury() {
  const { eyebrow, title, description, metrics, cta } = ENTERPRISE_DATA;
  const sectionRef = useRef(null);

  // Interactive cursor-follow Blue-Pink spotlight
  const mouseX = useMotionValue(-350);
  const mouseY = useMotionValue(-350);
  const smoothX = useSpring(mouseX, { stiffness: 130, damping: 24 });
  const smoothY = useSpring(mouseY, { stiffness: 130, damping: 24 });
  const spotlight = useMotionTemplate`radial-gradient(460px circle at ${smoothX}px ${smoothY}px, rgba(59, 130, 246, 0.16), rgba(255, 79, 135, 0.12) 45%, transparent 72%)`;

  const handleMouseMove = (e) => {
    const rect = sectionRef.current?.getBoundingClientRect();
    if (!rect) return;
    mouseX.set(e.clientX - rect.left);
    mouseY.set(e.clientY - rect.top);
  };

  return (
    <section
      ref={sectionRef}
      onMouseMove={handleMouseMove}
      data-theme="dark"
      className="relative overflow-hidden bg-transparent text-foreground md:text-white pt-8 pb-8 md:pt-14 md:pb-24 px-0 md:px-6 lg:px-10 xl:px-12 border-t border-border-theme/40 md:border-zinc-800/80 transition-colors duration-300"
    >
      {/* Blue & Pink Liquid Silk Waves Background */}
      <CreatorLinkBg />

      {/* Interactive Cursor Blue-Pink Spotlight (Desktop) */}
      <motion.div
        style={{ background: spotlight }}
        className="pointer-events-none absolute inset-0 hidden md:block z-0"
      />

      <div className="mx-auto max-w-none relative z-10">
        {/* =========================================================
            DESKTOP LAYOUT (MD+)
        ========================================================= */}
        <div className="hidden md:block">
          {/* HEADER AREA */}
          <ScrollReveal direction="up" className="mb-10 max-w-none">
            <span className="text-xs font-bold tracking-[0.2em] uppercase text-secondary block mb-3">
              {eyebrow}
            </span>
            <h2 className="text-3xl md:text-4xl lg:text-5xl font-serif font-medium tracking-tight text-white mb-4 xl:whitespace-nowrap">
              {title}
            </h2>
            <p className="text-base text-zinc-300/85 leading-relaxed max-w-2xl">
              {description}
            </p>
          </ScrollReveal>

          {/* 4 METRIC CARDS WITH BLUE + PINK BORDER SHIMMER */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 lg:gap-6 mb-8">
            {metrics.map((metric, index) => (
              <ScrollReveal
                key={metric.id}
                direction="up"
                delay={index * 100}
                className="relative group overflow-hidden rounded-2xl border border-blue-500/25 bg-[#12121a]/75 backdrop-blur-md p-5 lg:p-6 transition-all duration-300 hover:border-[#ff4f87]/70 hover:shadow-[0_0_16px_rgba(59,130,246,0.12),0_0_18px_rgba(255,79,135,0.12)] hover:-translate-y-1 hover:bg-[#171722]/85"
              >
                {/* Animated Top Border Shimmer (Blue → Pink) */}
                <motion.div
                  animate={{ x: ["-100%", "220%"] }}
                  transition={{
                    duration: 4.2,
                    repeat: Infinity,
                    delay: index * 1.0,
                    ease: "easeInOut",
                    repeatDelay: 1.2,
                  }}
                  className="pointer-events-none absolute top-0 left-0 h-[2px] w-1/2 bg-gradient-to-r from-transparent via-[#3b82f6] to-[#ff4f87] opacity-95"
                />

                {/* Animated Bottom Border Shimmer (Pink → Blue) */}
                <motion.div
                  animate={{ x: ["220%", "-100%"] }}
                  transition={{
                    duration: 4.8,
                    repeat: Infinity,
                    delay: index * 1.0 + 0.5,
                    ease: "easeInOut",
                    repeatDelay: 1.2,
                  }}
                  className="pointer-events-none absolute bottom-0 left-0 h-[1.5px] w-1/2 bg-gradient-to-r from-[#ff4f87] via-[#60a5fa] to-transparent opacity-80"
                />

                <div className="flex items-center justify-between mb-4">
                  <span
                    className={`text-[10px] font-semibold tracking-wider uppercase px-2.5 py-1 rounded-full border transition-colors ${
                      metric.indicatorColor === "emerald"
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : "bg-white/[0.06] text-zinc-300 border-white/10 group-hover:border-blue-400/50 group-hover:text-blue-300"
                    }`}
                  >
                    {metric.indicator}
                  </span>
                  <span className="h-2 w-2 rounded-full bg-blue-400/60 group-hover:bg-secondary group-hover:shadow-[0_0_10px_#ff4f87] transition-all duration-300" />
                </div>

                <div className="text-3xl lg:text-4xl font-bold font-serif text-white tracking-tight mb-1">
                  {metric.value}
                </div>
                <div className="text-xs lg:text-sm text-zinc-400 font-medium">
                  {metric.label}
                </div>
              </ScrollReveal>
            ))}
          </div>

          {/* WIDE DARK BOTTOM CTA PANEL WITH BLUE + PINK BORDER */}
          <ScrollReveal
            direction="up"
            delay={200}
            className="relative overflow-hidden rounded-2xl border border-blue-500/25 bg-[#12121a]/80 p-6 lg:p-8 flex flex-row items-center justify-between gap-6 shadow-2xl backdrop-blur-md hover:border-[#ff4f87]/55 transition-colors duration-300"
          >
            {/* Animated Top Border Shimmer */}
            <motion.div
              animate={{ x: ["-100%", "220%"] }}
              transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
              className="pointer-events-none absolute top-0 left-0 h-[2px] w-1/3 bg-gradient-to-r from-transparent via-[#3b82f6] to-[#ff4f87] opacity-90"
            />

            {/* Subtle Blue & Pink Inner Edge Glows */}
            <div className="pointer-events-none absolute -left-16 top-1/2 -translate-y-1/2 h-44 w-64 rounded-full bg-blue-500/20 blur-[70px]" />
            <div className="pointer-events-none absolute -right-12 top-1/2 -translate-y-1/2 h-44 w-64 rounded-full bg-[#ff4f87]/25 blur-[70px]" />

            <div className="relative z-10 max-w-2xl">
              <h3 className="text-lg lg:text-xl font-serif font-medium text-white">
                {cta.heading}
              </h3>
              <p className="text-xs lg:text-sm text-zinc-400 mt-1">
                {cta.subheading}
              </p>
            </div>

            <Link
              href="/signup?role=brand"
              className="relative z-10 inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-full bg-gradient-to-r from-[#3b82f6] to-[#ff4f87] text-white text-xs lg:text-sm font-semibold shadow-[0_0_25px_rgba(255,79,135,0.4)] hover:shadow-[0_0_35px_rgba(59,130,246,0.45),0_0_35px_rgba(255,79,135,0.55)] transition-all duration-300 group cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>{cta.desktopButtonText}</span>
              <span className="group-hover:translate-x-1 transition-transform duration-300 text-sm">
                →
              </span>
            </Link>
          </ScrollReveal>
        </div>

        {/* =========================================================
            MOBILE LAYOUT
        ========================================================= */}
        <div className="block md:hidden mx-3.5 rounded-[32px] bg-[#0d0d14] border border-blue-500/25 p-6 shadow-2xl relative overflow-hidden text-white">
          <div className="pointer-events-none absolute -left-8 -bottom-8 h-48 w-48 rounded-full bg-blue-500/20 blur-[70px]" />
          <div className="pointer-events-none absolute -right-6 -top-6 h-52 w-52 rounded-full bg-secondary/25 blur-[70px]" />

          <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-secondary block mb-2">
            {eyebrow}
          </span>
          <h2 className="text-2xl font-serif font-medium tracking-tight text-white leading-snug mb-3">
            {title}
          </h2>
          <p className="text-xs text-zinc-400 leading-relaxed mb-6">
            {description}
          </p>

          <div className="grid grid-cols-2 gap-3 mb-6">
            {metrics.map((metric) => (
              <div
                key={metric.id}
                className="p-4 rounded-2xl bg-white/[0.04] border border-blue-500/20 flex flex-col justify-between min-h-[100px]"
              >
                <div className="text-2xl font-bold font-serif tracking-tight text-white">
                  {metric.value}
                </div>
                <div className="text-[11px] text-zinc-400 font-medium leading-tight mt-2">
                  {metric.label}
                </div>
              </div>
            ))}
          </div>

          <Link
            href="/signup?role=brand"
            className="w-full flex items-center justify-center gap-2 py-3.5 px-4 rounded-full bg-gradient-to-r from-[#3b82f6] to-[#ff4f87] text-white font-semibold text-xs tracking-wider uppercase shadow-[0_0_20px_rgba(255,79,135,0.4)] active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>{cta.mobileButtonText}</span>
            <span className="text-sm">⚡</span>
          </Link>
        </div>
      </div>
    </section>
  );
}