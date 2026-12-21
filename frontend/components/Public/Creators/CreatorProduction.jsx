// "use client";

// import React, { useState } from "react";
// import Image from "next/image";
// import ScrollReveal from "@/components/theme/ScrollReveal";

// export default function CreatorProduction() {
//   const [mediaData] = useState({
//     imageUrl: "https://res.cloudinary.com/atr5osne/image/upload/v1792055989/creatorlink/public/editorial/xedvtbznkr5xa0ueowdf.webp",
//     title: "CREATIVE SHOWCASE",
//     subtitle: "Original Video & Visual Content",
//     caption: "Bring campaign concepts to life through authentic personal expression.",
//   });

//   const steps = [
//     {
//       num: "STEP 01",
//       title: "Plan Your Concept",
//       desc: "Understand the brief and develop your creative idea.",
//     },
//     {
//       num: "STEP 02",
//       title: "Create",
//       desc: "Shoot, record or design content in your own style.",
//     },
//     {
//       num: "STEP 03",
//       title: "Refine",
//       desc: "Edit your content and make it ready for submission.",
//     },
//     {
//       num: "STEP 04",
//       title: "Submit",
//       desc: "Share agreed deliverables with the brand for review.",
//     },
//   ];

//   const deliverables = [
//     {
//       filename: "Primary Video Deliverable",
//       status: "Ready for Review",
//     },
//     {
//       filename: "Secondary Creative Cut",
//       status: "Ready for Review",
//     },
//     {
//       filename: "High-Resolution Photo Package",
//       status: "Ready for Review",
//     },
//   ];

//   return (
//     <section data-theme="light" className="relative overflow-hidden bg-transparent text-foreground pt-4 sm:pt-5 lg:pt-6 pb-16 sm:pb-20 lg:pb-28 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-border-theme/60 transition-colors duration-300">

//       {/* Background ambient glow */}
//       <div className="pointer-events-none absolute left-10 top-1/2 -translate-y-1/2 h-[450px] w-[450px] rounded-full bg-secondary/[0.04] dark:bg-secondary/[0.02] blur-[160px]" />

//       <div className="mx-auto max-w-none relative z-10">

//         {/* =========================================================
//             1. TOP CONTENT: LEFT ALIGNED INTRO
//         ========================================================= */}
//         <ScrollReveal direction="up" delay={0} className="max-w-2xl text-left mb-12 sm:mb-16">
//           <span className="text-[11px] font-bold tracking-[0.22em] uppercase text-secondary font-sans block mb-3">
//             CREATE YOUR CONTENT
//           </span>
//           <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-medium tracking-tight text-slate-900 dark:text-foreground leading-[1.15] mb-4">
//             Bring Your Creative Ideas to Life.
//           </h2>
//           <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary font-sans leading-relaxed">
// Create content that matches your style and the brand’s brief, then deliver it as agreed.          </p>
//         </ScrollReveal>

//         {/* =========================================================
//             2. MAIN 2-COLUMN LAYOUT
//         ========================================================= */}
//         <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">

//           {/* -------------------------------------------------------
//               LEFT COLUMN: TALL MEDIA PREVIEW CARD (Lg: 5 Cols)
//           ------------------------------------------------------- */}
//           <ScrollReveal direction="right" delay={120} className="lg:col-span-5 flex justify-center lg:justify-start">
//             <div className="group relative w-full max-w-[340px] sm:max-w-[360px] h-[520px] sm:h-[560px] rounded-[36px] overflow-hidden bg-slate-900 border-4 border-[#1C1917] shadow-2xl hover:shadow-[0_20px_45px_-10px_rgba(255,79,135,0.25)] hover:-translate-y-1 transition-all duration-300">

//               <Image
//                 src={mediaData.imageUrl}
//                 alt="Production Media Preview"
//                 fill
//                 sizes="(max-width: 640px) 100vw, 360px"
//                 className="object-cover group-hover:scale-[1.04] transition-transform duration-500 ease-out"
//               />

//               {/* Top-Left Pill Overlay */}
//               <div className="absolute top-4 left-4 z-10">
//                 <span className="bg-black/60 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase text-white border border-white/10 shadow-xs">
//                   ORIGINAL CONTENT
//                 </span>
//               </div>

//               {/* Top-Right Title Overlay */}
//               <div className="absolute top-4 right-4 z-10 text-right">
//                 <span className="font-bold text-xs uppercase tracking-wider text-white block">
//                   {mediaData.title}
//                 </span>
//                 <span className="text-[10px] font-sans text-white/80 block">
//                   {mediaData.subtitle}
//                 </span>
//               </div>

//               {/* Center Play Button Icon */}
//               <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-full bg-white/25 backdrop-blur-md border border-white/40 text-white flex items-center justify-center text-xl shadow-lg transition-transform duration-300 group-hover:scale-110 z-10">
//                 ▶
//               </div>

//               {/* Bottom Frosted Overlay Card */}
//               <div className="absolute inset-x-3 bottom-3 z-10 bg-black/75 backdrop-blur-md border border-white/10 rounded-2xl p-3.5 text-left text-white">
//                 <div className="flex items-center gap-3">
//                   <div className="w-8 h-8 rounded-full bg-secondary/30 text-white font-sans font-bold text-xs flex items-center justify-center shrink-0">
//                     CL
//                   </div>
//                   <div>
//                     <span className="text-xs font-bold font-sans text-white block">
//                       From Creative Idea to Final Content.
//                     </span>
//                     <p className="text-[11px] font-sans text-white/80 leading-snug mt-0.5">
//                       Create content that feels authentic while meeting the campaign requirements.
//                     </p>
//                   </div>
//                 </div>
//               </div>

//             </div>
//           </ScrollReveal>

//           {/* -------------------------------------------------------
//               RIGHT COLUMN: STEP CARDS & SUBMISSION CARD (Lg: 7 Cols)
//           ------------------------------------------------------- */}
//           <div className="lg:col-span-7 space-y-6 sm:space-y-7">

//             {/* 4 STEP CARDS */}
//             <ScrollReveal direction="up" delay={160}>
//               <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
//                 {steps.map((step, idx) => (
//                   <div
//                     key={idx}
//                     className="p-5 rounded-2xl border text-left transition-all duration-300 bg-white dark:bg-surface border-slate-200/80 dark:border-white/10 hover:border-secondary/60 hover:shadow-[0_8px_20px_-6px_rgba(255,79,135,0.18)] hover:-translate-y-0.5"
//                   >
//                     <span className="text-[10px] font-bold tracking-widest uppercase text-secondary font-sans block mb-1.5">
//                       {step.num}
//                     </span>
//                     <h4 className="font-serif font-semibold text-base text-slate-900 dark:text-foreground mb-1">
//                       {step.title}
//                     </h4>
//                     <p className="text-xs font-sans text-slate-600 dark:text-text-secondary leading-relaxed">
//                       {step.desc}
//                     </p>
//                   </div>
//                 ))}
//               </div>
//             </ScrollReveal>

//             {/* WHITE SUBMISSION CARD */}
//             <ScrollReveal direction="up" delay={220}>
//               <div className="group bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 hover:border-secondary/60 rounded-[32px] p-6 sm:p-8 shadow-sm hover:shadow-[0_12px_32px_-8px_rgba(255,79,135,0.2)] hover:-translate-y-1 transition-all duration-300 relative text-left">

//                 {/* Card Header */}
//                 <div className="flex flex-wrap items-start justify-between gap-3 mb-6">
//                   <div>
//                     <span className="text-[10px] font-bold tracking-widest uppercase text-slate-500 dark:text-text-muted font-sans block mb-1">
//                       DELIVERABLE SUBMISSION
//                     </span>
//                     <h3 className="font-serif text-xl sm:text-2xl font-medium text-slate-900 dark:text-foreground">
//                       Campaign Deliverables
//                     </h3>
//                   </div>

//                   <span className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-400 text-xs font-bold px-3 py-1 rounded-full inline-flex items-center gap-1.5 flex-shrink-0">
//                     <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
//                     Status: In Review
//                   </span>
//                 </div>

//                 {/* Deliverable List */}
//                 <div className="space-y-3 mb-6">
//                   {deliverables.map((item, idx) => (
//                     <div
//                       key={idx}
//                       className="border-t border-slate-100 dark:border-white/10 pt-3 flex items-center justify-between text-xs font-sans"
//                     >
//                       <span className="text-slate-800 dark:text-foreground font-medium truncate max-w-[280px] sm:max-w-md">
//                         {item.filename}
//                       </span>
//                       <span className="text-emerald-600 dark:text-emerald-400 font-bold flex-shrink-0">
//                         {item.status}
//                       </span>
//                     </div>
//                   ))}
//                 </div>

//                 {/* Bottom Info Panel */}
//                 <div className="bg-pink-50/60 dark:bg-secondary/10 border border-pink-200/60 dark:border-secondary/20 rounded-2xl p-4 flex items-start gap-3 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
//                   <span className="text-secondary font-bold flex-shrink-0 mt-0.5">
//                     ✓
//                   </span>
//                   <p>
//                     <strong className="font-bold text-slate-900 dark:text-white">Review &amp; Feedback:</strong> Share deliverables and collaborate on any necessary refinements with the brand.
//                   </p>
//                 </div>

//               </div>
//             </ScrollReveal>

//           </div>

//         </div>

//       </div>
//     </section>
//   );
// }




"use client";

import React, { useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import ScrollReveal from "@/components/theme/ScrollReveal";

export default function CreatorProduction() {
  const [activeStep, setActiveStep] = useState(0);

  const [mediaData] = useState({
    imageUrl:
      "https://res.cloudinary.com/atr5osne/image/upload/v1792055989/creatorlink/public/editorial/xedvtbznkr5xa0ueowdf.webp",
    title: "CREATIVE SHOWCASE",
    subtitle: "Original Video & Visual Content",
    caption:
      "Create content that feels authentic while meeting the campaign requirements.",
  });

  const steps = [
    {
      num: "01",
      label: "STEP 01",
      title: "Plan Your Concept",
      desc: "Understand the brief and develop your creative idea.",
    },
    {
      num: "02",
      label: "STEP 02",
      title: "Create",
      desc: "Shoot, record or design content in your own style.",
    },
    {
      num: "03",
      label: "STEP 03",
      title: "Refine",
      desc: "Edit your content and make it ready for submission.",
    },
    {
      num: "04",
      label: "STEP 04",
      title: "Submit",
      desc: "Share agreed deliverables with the brand for review.",
    },
  ];

  const deliverables = [
    {
      filename: "Primary Video Deliverable",
      status: "Ready for Review",
    },
    {
      filename: "Secondary Creative Cut",
      status: "Ready for Review",
    },
    {
      filename: "High-Resolution Photo Package",
      status: "Ready for Review",
    },
  ];

  return (
    <section
      data-theme="light"
      className="relative overflow-hidden bg-transparent text-foreground pt-12 sm:pt-16 lg:pt-20 pb-16 sm:pb-20 lg:pb-28 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-border-theme/60 transition-colors duration-300"
    >
      {/* Background ambient glow */}
      <div className="pointer-events-none absolute left-10 top-1/2 -translate-y-1/2 h-[450px] w-[450px] rounded-full bg-secondary/[0.04] dark:bg-secondary/[0.02] blur-[160px]" />

      <div className="mx-auto max-w-[1440px] relative z-10">
        {/* =========================================================
            1. TOP CONTENT: CENTERED INTRO
        ========================================================= */}
        <ScrollReveal
          direction="up"
          delay={0}
          className="text-center max-w-4xl mx-auto mb-12 sm:mb-16"
        >
          <span className="text-[11px] font-bold tracking-[0.22em] uppercase text-secondary font-sans inline-flex items-center gap-1.5 mb-3">
            <span>✦</span>
            <span>CREATE YOUR CONTENT</span>
          </span>
          <h2 className="text-3xl sm:text-4xl lg:text-5xl font-serif font-medium tracking-tight text-slate-900 dark:text-foreground leading-[1.15] mb-4">
            Bring Your Creative Ideas to Life.
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-text-secondary font-sans leading-relaxed max-w-2xl mx-auto">
            Create content that matches your style and the brand’s brief, then
            deliver it as agreed.
          </p>
        </ScrollReveal>

        {/* =========================================================
            2. MAIN 2-COLUMN LAYOUT
        ========================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 xl:gap-16 items-center">
          {/* -------------------------------------------------------
              LEFT COLUMN: FRAMELESS TALL MEDIA PREVIEW (Lg: 4 Cols)
          ------------------------------------------------------- */}
          <motion.div
            initial={{ opacity: 0, x: -32, scale: 0.97 }}
            whileInView={{ opacity: 1, x: 0, scale: 1 }}
            viewport={{ once: false, amount: 0.25 }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-4 flex justify-center lg:justify-start"
          >
            <div className="group relative w-full max-w-[340px] sm:max-w-[360px] lg:max-w-none h-[460px] sm:h-[500px] lg:h-[520px] rounded-[28px] overflow-hidden bg-slate-200 dark:bg-surface shadow-lg hover:shadow-[0_20px_45px_-12px_rgba(255,79,135,0.24)] hover:-translate-y-1 transition-all duration-500 ease-out">
              <Image
                src={mediaData.imageUrl}
                alt="Production Media Preview"
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 360px, 380px"
                className="object-cover group-hover:scale-[1.05] transition-transform duration-700 ease-out"
              />

              {/* Top gradient for readability */}
              <div className="absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-black/40 to-transparent pointer-events-none" />

              {/* Top-Left Pill Overlay */}
              <div className="absolute top-4 left-4 z-10">
                <span className="bg-white/25 backdrop-blur-md px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase text-white border border-white/25 shadow-xs">
                  ORIGINAL CONTENT
                </span>
              </div>

              {/* Top-Right Title Overlay */}
              <div className="absolute top-4 right-4 z-10 text-right">
                <span className="font-bold text-[11px] uppercase tracking-wider text-white block">
                  {mediaData.title}
                </span>
                <span className="text-[10px] font-sans text-white/85 block">
                  {mediaData.subtitle}
                </span>
              </div>

              {/* Center Play Button with Soft Ambient Pulse Ring */}
              <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10">
                <motion.span
                  animate={{ scale: [1, 1.35, 1], opacity: [0.55, 0, 0.55] }}
                  transition={{
                    duration: 2.6,
                    repeat: Infinity,
                    ease: "easeInOut",
                  }}
                  className="absolute inset-0 rounded-full border border-white/60 pointer-events-none"
                />
                <motion.div
                  whileHover={{ scale: 1.12 }}
                  whileTap={{ scale: 0.95 }}
                  className="relative w-14 h-14 rounded-full bg-white/30 backdrop-blur-md border border-white/50 text-white flex items-center justify-center text-lg pl-0.5 shadow-lg cursor-pointer"
                >
                  ▶
                </motion.div>
              </div>

              {/* Bottom Frosted Caption Strip */}
              <div className="absolute inset-x-3 bottom-3 z-10 bg-black/70 backdrop-blur-md border border-white/10 rounded-2xl p-3.5 text-left text-white">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-secondary/40 text-white font-sans font-bold text-xs flex items-center justify-center shrink-0">
                    CL
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold font-sans text-white block truncate">
                      From Creative Idea to Final Content.
                    </span>
                    <p className="text-[11px] font-sans text-white/80 leading-snug mt-0.5">
                      {mediaData.caption}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* -------------------------------------------------------
              RIGHT COLUMN: OPEN EDITORIAL STEPPER & DELIVERABLES (Lg: 8 Cols)
          ------------------------------------------------------- */}
          <div className="lg:col-span-8 flex flex-col justify-center w-full lg:pt-10 xl:pt-12">
            {/* 4-STEP HORIZONTAL EDITORIAL STEPPER */}
            <div className="relative pb-8 mb-8 border-b border-slate-200/80 dark:border-white/10">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-8 xl:gap-10 relative">
                {steps.map((step, idx) => {
                  const isActive = activeStep === idx;
                  const isLast = idx === steps.length - 1;

                  return (
                    <motion.div
                      key={step.num}
                      initial={{ opacity: 0, x: -24 }}
                      whileInView={{ opacity: 1, x: 0 }}
                      viewport={{ once: false, amount: 0.25 }}
                      transition={{
                        duration: 0.5,
                        delay: idx * 0.12,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      onMouseEnter={() => setActiveStep(idx)}
                      onClick={() => setActiveStep(idx)}
                      className="relative text-left cursor-pointer group pr-1"
                    >
                      {/* Connector Line strictly BETWEEN badges */}
                      {!isLast && (
                        <div className="hidden lg:block absolute top-[18px] left-10 -right-8 xl:-right-10 h-[1.5px] pointer-events-none z-0 overflow-hidden">
                          <motion.div
                            initial={{ scaleX: 0 }}
                            whileInView={{ scaleX: 1 }}
                            viewport={{ once: false, amount: 0.25 }}
                            transition={{
                              duration: 0.45,
                              delay: 0.18 + idx * 0.12,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            style={{ transformOrigin: "left center" }}
                            className="w-full h-full bg-secondary/45"
                          />
                        </div>
                      )}

                      {/* Numbered Circle Badge */}
                      <motion.div
                        animate={{ scale: isActive ? 1.08 : 1 }}
                        transition={{
                          type: "spring",
                          stiffness: 360,
                          damping: 22,
                        }}
                        className={`relative z-10 w-9 h-9 rounded-full border font-sans font-bold text-xs flex items-center justify-center mb-4 transition-colors duration-300 ${
                          isActive
                            ? "bg-secondary border-secondary text-white shadow-sm"
                            : "bg-[#FFE6EE] dark:bg-[#2A1720] border-secondary/35 text-secondary"
                        }`}
                      >
                        {step.num}
                      </motion.div>

                      <span className="text-[10.5px] font-bold tracking-[0.16em] uppercase text-secondary font-sans block mb-1.5">
                        {step.label}
                      </span>
                      <h4 className="font-serif font-semibold text-[17px] text-slate-900 dark:text-foreground group-hover:text-secondary transition-colors duration-200 mb-2">
                        {step.title}
                      </h4>
                      <p className="text-[13px] font-sans text-slate-600 dark:text-text-secondary leading-relaxed">
                        {step.desc}
                      </p>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* CLEAN HAIRLINE DELIVERABLES LIST */}
            <div className="text-left">
              {/* Header */}
              <motion.div
                initial={{ opacity: 0, x: -20 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: false, amount: 0.25 }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                className="flex flex-wrap items-center justify-between gap-3 mb-6"
              >
                <div>
                  <span className="text-[10px] font-bold tracking-widest uppercase text-slate-500 dark:text-text-muted font-sans block mb-1">
                    DELIVERABLE SUBMISSION
                  </span>
                  <h3 className="font-serif text-2xl sm:text-[26px] font-medium text-slate-900 dark:text-foreground">
                    Campaign Deliverables
                  </h3>
                </div>

                <span className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 text-emerald-700 dark:text-emerald-400 text-xs font-bold px-3.5 py-1 rounded-full inline-flex items-center gap-1.5 flex-shrink-0">
                  <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                  Status: In Review
                </span>
              </motion.div>

              {/* Hairline Rows with Stagger */}
              <div className="divide-y divide-slate-200/70 dark:divide-white/10 border-t border-b border-slate-200/70 dark:border-white/10 mb-6">
                {deliverables.map((item, idx) => (
                  <motion.div
                    key={item.filename}
                    initial={{ opacity: 0, x: -18 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: false, amount: 0.25 }}
                    transition={{
                      duration: 0.45,
                      delay: 0.1 + idx * 0.08,
                      ease: [0.22, 1, 0.36, 1],
                    }}
                    className="py-4 flex items-center justify-between gap-4 text-xs sm:text-sm font-sans hover:bg-secondary/[0.03] -mx-2 px-2 rounded-lg transition-colors duration-200"
                  >
                    <span className="text-slate-800 dark:text-foreground font-medium truncate">
                      {item.filename}
                    </span>
                    <span className="bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 font-bold text-[11px] sm:text-xs px-3 py-1 rounded-full flex-shrink-0">
                      {item.status}
                    </span>
                  </motion.div>
                ))}
              </div>

              {/* Subtle Inline Info Callout */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: false, amount: 0.25 }}
                transition={{ duration: 0.45, delay: 0.28 }}
                className="bg-pink-50/60 dark:bg-secondary/10 border border-pink-200/60 dark:border-secondary/20 rounded-2xl p-4 flex items-start gap-3 text-xs sm:text-[13px] text-slate-700 dark:text-slate-300 leading-relaxed"
              >
                <span className="text-secondary font-bold flex-shrink-0 mt-0.5">
                  ✓
                </span>
                <p>
                  <strong className="font-bold text-slate-900 dark:text-white">
                    Review &amp; Feedback:
                  </strong>{" "}
                  Share deliverables and collaborate on any necessary refinements
                  with the brand.
                </p>
              </motion.div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}