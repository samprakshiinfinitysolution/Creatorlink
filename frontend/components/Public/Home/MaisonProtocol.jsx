// "use client";

// import React, { useState, useEffect, useRef } from "react";
// import Link from "next/link";
// import ScrollReveal from "@/components/theme/ScrollReveal";

// // =========================================================
// // CENTRALIZED MOCK DATA (UI ONLY - READY FOR API REPLACEMENT)
// // =========================================================
// const PROTOCOL_DATA = {
//   eyebrow: "COLLABORATION WORKFLOW",
//   title: "From Campaign Brief to Final Delivery",
//   subtitle: "Manage briefs, reviews, content submissions, and payments in one clear workflow.",
//   features: [
//     {
//       id: "escrow",
//       title: "Secure Milestone Tracking",
//       description:
//         "Clear budget terms and transparent milestones protect both brands and creators throughout the project.",
//     },
//     {
//       id: "video",
//       title: "Seamless Content Review",
//       description:
//         "Direct video and asset submissions, quick revision requests, and fast approvals in one workspace.",
//     },
//   ],
//   campaign: {
//     status: "Active Live Campaign",
//     statusDesktop: "Active Campaign in Progress",
//     title: "Aura Fragrance Spring 2025",
//     vaultLabel: "Campaign Budget",
//     amount: "₹1,25,000 INR",
//     currentStageNumber: 4,
//     totalStages: 6,
//     activeStageName: "REVIEW",
//     desktopStages: [
//       { id: "brief", label: "Brief", status: "completed" },
//       { id: "creator", label: "Creator", status: "completed" },
//       { id: "deal", label: "Deal", status: "completed" },
//       { id: "review", label: "Review", status: "active" },
//       { id: "approve", label: "Approve", status: "pending" },
//       { id: "payout", label: "Payout", status: "pending" },
//     ],
//     mobileStages: [
//       { id: "brief", label: "Brief", status: "completed" },
//       { id: "creator", label: "Creator", status: "completed" },
//       { id: "deal", label: "Deal", status: "completed" },
//       { id: "review", label: "Review", status: "active" },
//       { id: "payout", label: "Payout", status: "pending" },
//     ],
//     desktopDeliverables: [
//       {
//         id: "hero-film",
//         title: "Hero Campaign Film (4K Master)",
//         type: "Video Deliverable",
//         status: "Approved",
//         statusType: "approved",
//       },
//       {
//         id: "social-cuts",
//         title: "Instagram Reels & TikTok Cuts (3x)",
//         type: "Short-form Content",
//         status: "Needs Review",
//         statusType: "needs_review",
//       },
//     ],
//     mobileDeliverables: [
//       {
//         id: "reels-unveil",
//         title: "Reels: 4K Fragrance Unveiling",
//         meta: "Elena Vance • 6Q • 9:16 ProRes",
//         status: "Approved",
//         statusType: "approved",
//       },
//       {
//         id: "lookbook-assets",
//         title: "Editorial Still Life Lookbook",
//         meta: "Lucian Atelier • 5 Assets",
//         status: "Needs Review",
//         statusType: "needs_review",
//       },
//     ],
//     mobilePills: [
//       "Milestone Payment Tracking",
//       "Direct Content Review",
//     ],
//   },
// };

// // =========================================================
// // PIPELINE STAGE CARDS DATA
// const PIPELINE_STAGES = [
//   { id: "brief", label: "BRIEF", status: "completed", iconType: "check" },
//   { id: "creator", label: "CREATOR", status: "completed", iconType: "check" },
//   { id: "deal", label: "DEAL", status: "completed", iconType: "check" },
//   { id: "review", label: "REVIEW", status: "active", iconType: "refresh" },
//   { id: "approve", label: "APPROVE", status: "pending", iconType: "circle" },
//   { id: "payout", label: "PAYOUT", status: "pending", iconType: "banknote" },
// ];

// // SVG ICONS
// // =========================================================
// function CheckIcon({ className = "w-3.5 h-3.5" }) {
//   return (
//     <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}>
//       <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
//     </svg>
//   );
// }

// function CheckCircleIcon({ className = "w-4 h-4 sm:w-4.5 sm:h-4.5 text-emerald-600 dark:text-emerald-400" }) {
//   return (
//     <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
//       <path strokeLinecap="round" strokeLinejoin="round" d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
//     </svg>
//   );
// }

// function RefreshIcon({ className = "w-4 h-4 sm:w-4.5 sm:h-4.5 text-secondary" }) {
//   return (
//     <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}>
//       <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
//     </svg>
//   );
// }

// function CircleOutlineIcon({ className = "w-4 h-4 sm:w-4.5 sm:h-4.5 text-neutral-400 dark:text-neutral-500" }) {
//   return (
//     <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
//       <circle cx="12" cy="12" r="8" />
//     </svg>
//   );
// }

// function BanknoteIcon({ className = "w-4 h-4 sm:w-4.5 sm:h-4.5 text-neutral-400 dark:text-neutral-500" }) {
//   return (
//     <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
//       <rect x="2" y="6" width="20" height="12" rx="2" />
//       <circle cx="12" cy="12" r="3" />
//       <path d="M6 12h.01M18 12h.01" />
//     </svg>
//   );
// }

// function ShieldCheckIcon({ className = "w-5 h-5" }) {
//   return (
//     <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//       <path
//         strokeLinecap="round"
//         strokeLinejoin="round"
//         d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z"
//       />
//     </svg>
//   );
// }

// function FilmIcon({ className = "w-5 h-5" }) {
//   return (
//     <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
//       <path
//         strokeLinecap="round"
//         strokeLinejoin="round"
//         d="M7 4v16M17 4v16M3 8h4m10 0h4M3 12h18M3 16h4m10 0h4M4 20h16a1 1 0 001-1V5a1 1 0 00-1-1H4a1 1 0 00-1 1v14a1 1 0 001 1z"
//       />
//     </svg>
//   );
// }

// // =========================================================
// // MAIN COMPONENT
// // =========================================================
// export default function MaisonProtocol() {
//   const [isIntersecting, setIsIntersecting] = useState(false);
//   const sectionRef = useRef(null);

//   // IntersectionObserver to trigger progress line animation on viewport entry
//   useEffect(() => {
//     const observer = new IntersectionObserver(
//       ([entry]) => {
//         if (entry.isIntersecting) {
//           setIsIntersecting(true);
//         }
//       },
//       { threshold: 0.25 }
//     );

//     const currentSection = sectionRef.current;
//     if (currentSection) {
//       observer.observe(currentSection);
//     }

//     return () => {

//     if (currentSection) {
//         observer.unobserve(currentSection);
//       }
//     };
//   }, []);

//   const { campaign, features } = PROTOCOL_DATA;

//   return (
//     <section
//       ref={sectionRef}
//       data-theme="light"
//       className="relative overflow-hidden bg-transparent text-foreground transition-colors duration-300 pt-6 md:pt-8 pb-12 md:pb-24 px-4 sm:px-6 lg:px-10 xl:px-12 border-t border-border-theme"
//     >
//       <style>{`
//         @keyframes progressLightSweep {
//           0% {
//             transform: translateX(-150%);
//           }

//           100% {
//             transform: translateX(350%);
//           }
//         }

//         .progress-light-sweep {
//           position: absolute;
//           top: 0;
//           bottom: 0;
//           width: 40%;
//           background: linear-gradient(90deg,
//               transparent 0%,
//               rgba(255, 255, 255, 0.15) 30%,
//               rgba(255, 255, 255, 0.65) 50%,
//               rgba(255, 255, 255, 0.15) 70%,
//               transparent 100%);
//           animation: progressLightSweep 2.5s ease-in-out infinite;
//         }
//       `}</style>
//       {/* Background Soft Glow */}
//       <div className="pointer-events-none absolute left-0 top-1/3 h-[380px] w-[380px] rounded-full bg-secondary/[0.04] dark:bg-secondary/[0.03] blur-[130px]" />

//       <div className="mx-auto max-w-none">
//         {/* =========================================================
//             TWO COLUMN EDITORIAL LAYOUT (DESKTOP) / STACKED (MOBILE)
//         ========================================================= */}
//         <div className="grid grid-cols-1 md:grid-cols-12 gap-10 lg:gap-16 items-center">
//           {/* =========================================================
//               LEFT COLUMN: HEADER & SUPPORTING FEATURES (DESKTOP)
//           ========================================================= */}
//           <ScrollReveal direction="up" className="md:col-span-5 flex flex-col justify-center">
//             <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-secondary block mb-2">
//               {PROTOCOL_DATA.eyebrow}
//             </span>
//             <h2 className="text-3xl md:text-4xl lg:text-5xl font-serif font-medium tracking-tight text-foreground leading-[1.15] mb-4">
//               {PROTOCOL_DATA.title}
//             </h2>
//             <p className="text-sm lg:text-base text-text-secondary leading-relaxed mb-8">
//               {PROTOCOL_DATA.subtitle}
//             </p>

//             {/* Supporting Feature Rows (Desktop Only) */}
//             <div className="hidden md:flex flex-col space-y-6 pt-2 border-t border-border-theme">
//               {features.map((feature, idx) => (
//                 <div key={feature.id} className="flex items-start gap-4">
//                   <div className="p-2.5 rounded-xl bg-surface-muted border border-border-theme text-secondary shrink-0 mt-0.5">
//                     {idx === 0 ? <ShieldCheckIcon /> : <FilmIcon />}
//                   </div>
//                   <div>
//                     <h3 className="text-sm font-semibold text-foreground">
//                       {feature.title}
//                     </h3>
//                     <p className="text-xs text-text-secondary leading-relaxed mt-1">
//                       {feature.description}
//                     </p>
//                   </div>
//                 </div>
//               ))}
//             </div>
//           </ScrollReveal>

//           {/* =========================================================
//               RIGHT COLUMN: CAMPAIGN GOVERNANCE CARD
//           ========================================================= */}
//           <ScrollReveal direction="left" delay={150} className="md:col-span-7">
//             <div className="relative overflow-hidden rounded-2xl border border-border-theme bg-surface p-5 sm:p-7 shadow-sm transition-all duration-300">
//               {/* CARD HEADER: STATUS & CAMPAIGN DETAILS */}
//               <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-border-theme">
//                 <div>
//                   {/* Status Indicator with Subtle Pulse */}
//                   <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 mb-2">
//                     <span className="relative flex h-2 w-2">
//                       <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
//                       <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
//                     </span>
//                     <span className="text-[11px] font-semibold text-emerald-600 dark:text-emerald-400">
//                       <span className="hidden sm:inline">{campaign.statusDesktop}</span>
//                       <span className="sm:hidden">{campaign.status}</span>
//                     </span>
//                   </div>

//                   <h3 className="text-lg sm:text-xl font-bold font-serif text-foreground tracking-tight">
//                     {campaign.title}
//                   </h3>
//                 </div>

//                 {/* Vault & Amount + Actions Button */}
//                 <div className="flex items-center justify-between sm:justify-end gap-4">
//                   <div className="text-left sm:text-right">
//                     <span className="text-[10px] uppercase tracking-wider text-text-secondary font-medium block">
//                       {campaign.vaultLabel}
//                     </span>
//                     <span className="text-sm sm:text-base font-bold text-foreground">
//                       {campaign.amount}
//                     </span>
//                   </div>

//                   <Link
//                     href="/how-it-works"
//                     className="inline-flex items-center justify-center px-4 py-2 rounded-xl bg-primary text-white dark:bg-white dark:text-black hover:bg-secondary hover:text-white dark:hover:bg-secondary dark:hover:text-white hover:shadow-[0_0_20px_rgba(255,79,135,0.35)] text-xs font-semibold shadow-xs transition-all duration-300 cursor-pointer whitespace-nowrap"
//                   >
//                     Campaign Actions
//                   </Link>
//                 </div>
//               </div>

//               {/* =========================================================
//                   MILESTONE PIPELINE (MATCHES REFERENCE SCREENSHOT)
//               ========================================================= */}
//               <div className="py-6 border-b border-border-theme">
//                 {/* Pipeline Header */}
//                 <div className="flex items-center justify-between mb-4">
//                   <span className="text-xs font-bold uppercase tracking-wider text-foreground">
//                     MILESTONE PIPELINE
//                   </span>
//                   <span className="text-xs font-semibold text-secondary flex items-center gap-1.5">
//                     <span className="w-2 h-2 rounded-full bg-secondary inline-block shrink-0" />
//                     <span>Stage 4 of 6 Active</span>
//                   </span>
//                 </div>

//                 {/* CONTINUOUS 7PX PROGRESS LINE (ABOVE CARDS) */}
//                 <div className="relative mt-4 mb-5 w-full">
//                   {/* Base Inactive Track (7px height, rounded full) */}
//                   <div className="w-full h-[7px] bg-neutral-200/80 dark:bg-white/10 rounded-full overflow-hidden relative">
//                     {/* Active Gradient Track (Green -> Pink gradient covering ~62% of track length) */}
//                     <div
//                       className="absolute top-0 left-0 h-full overflow-hidden transition-[width] duration-[1600ms] ease-out rounded-full"
//                       style={{ width: isIntersecting ? "62%" : "0%" }}
//                     >
//                       <div className="relative w-full h-full bg-gradient-to-r from-emerald-500 via-emerald-600 to-secondary overflow-hidden">
//                         {/* Moving Light / Pulse Sweep Effect on Active Line */}
//                         <div className="progress-light-sweep pointer-events-none" />
//                       </div>
//                     </div>
//                   </div>
//                 </div>

//                 {/* 6 MILESTONE CARDS (Responsive: 2 cols on mobile, 3 on tablet, 6 on desktop) */}
//                 <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 sm:gap-3 lg:gap-3.5 items-stretch w-full">
//                   {PIPELINE_STAGES.map((stage) => {
//                     const isCompleted = stage.status === "completed";
//                     const isActive = stage.status === "active";

//                     return (
//                       <div
//                         key={stage.id}
//                         className={`py-3 px-1 sm:px-3 rounded-xl sm:rounded-[16px] text-center flex flex-col items-center justify-center transition-all duration-300 ${
//                           isActive
//                             ? "bg-[#ffeef3] dark:bg-secondary/20 border border-secondary text-secondary shadow-[0_0_15px_rgba(255,79,135,0.2)]"
//                             : isCompleted
//                             ? "bg-[#f5eded]/80 dark:bg-white/[0.06] border border-border-theme/40 text-foreground"
//                             : "bg-[#f5eded]/50 dark:bg-white/[0.03] border border-border-theme/30 text-text-secondary/60"
//                         }`}
//                       >
//                         {/* Step Icon */}
//                         <div className="mb-1.5 flex items-center justify-center">
//                           {stage.iconType === "check" && <CheckCircleIcon />}
//                           {stage.iconType === "refresh" && <RefreshIcon />}
//                           {stage.iconType === "circle" && <CircleOutlineIcon />}
//                           {stage.iconType === "banknote" && <BanknoteIcon />}
//                         </div>

//                         {/* Step Label */}
//                         <span
//                           className={`text-[9px] sm:text-xs font-bold uppercase tracking-wider block ${
//                             isActive
//                               ? "text-secondary font-extrabold"
//                               : isCompleted
//                               ? "text-foreground font-bold"
//                               : "text-text-secondary/60 font-semibold"
//                           }`}
//                         >
//                           {stage.label}
//                         </span>
//                       </div>
//                     );
//                   })}
//                 </div>
//               </div>

//               {/* =========================================================
//                   APPROVAL / DELIVERABLE ROWS (DESKTOP)
//               ========================================================= */}
//               <div className="hidden md:block pt-6 space-y-3">
//                 <span className="text-xs font-bold uppercase tracking-wider text-text-secondary block mb-3">
//                   DELIVERABLE REVIEWS
//                 </span>

//                 {campaign.desktopDeliverables.map((item) => (
//                   <div
//                     key={item.id}
//                     className="group/row flex items-center justify-between p-3.5 rounded-xl border border-border-theme bg-surface-muted hover:border-secondary/60 hover:shadow-[0_0_20px_rgba(255,79,135,0.18)] hover:-translate-y-0.5 transition-all duration-300 cursor-pointer"
//                   >
//                     <div>
//                       <h4 className="text-xs sm:text-sm font-semibold text-foreground group-hover/row:text-secondary transition-colors">
//                         {item.title}
//                       </h4>
//                       <span className="text-[11px] text-text-secondary block mt-0.5">
//                         {item.type}
//                       </span>
//                     </div>

//                     {/* Status Badge */}
//                     <span
//                       className={`px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
//                         item.statusType === "approved"
//                           ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
//                           : "bg-secondary/10 text-secondary border border-secondary/20 animate-pulse"
//                       }`}
//                     >
//                       {item.status}
//                     </span>
//                   </div>
//                 ))}
//               </div>

//               {/* =========================================================
//                   APPROVAL / DELIVERABLE ROWS (MOBILE - MATCHES SCREENSHOT)
//               ========================================================= */}
//               <div className="block md:hidden pt-6 space-y-3">
//                 <span className="text-xs font-bold uppercase tracking-wider text-text-secondary block mb-3">
//                   DELIVERABLE REVIEWS
//                 </span>

//                 {campaign.mobileDeliverables.map((item) => (
//                   <div
//                     key={item.id}
//                     className="flex items-center justify-between p-3.5 rounded-xl border border-border-theme bg-surface-muted"
//                   >
//                     <div>
//                       <h4 className="text-xs font-semibold text-foreground">
//                         {item.title}
//                       </h4>
//                       <span className="text-[11px] text-text-secondary block mt-0.5">
//                         {item.meta}
//                       </span>
//                     </div>

//                     {/* Status Badge */}
//                     <span
//                       className={`px-3 py-1 rounded-full text-[11px] font-semibold shrink-0 ml-2 ${
//                         item.statusType === "approved"
//                           ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
//                           : "bg-secondary/10 text-secondary border border-secondary/20 animate-pulse"
//                       }`}
//                     >
//                       {item.status}
//                     </span>
//                   </div>
//                 ))}

//                 {/* Mobile Bottom Pills */}
//                 <div className="flex flex-wrap gap-2 pt-3">
//                   {campaign.mobilePills.map((pill, idx) => (
//                     <span
//                       key={idx}
//                       className="px-3 py-1.5 rounded-full text-[11px] font-semibold bg-surface border border-border-theme text-foreground"
//                     >
//                       {pill}
//                     </span>
//                   ))}
//                 </div>
//               </div>
//             </div>
//           </ScrollReveal>
//         </div>
//       </div>
//     </section>
//   );
// }







"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";
import {
  FileText,
  Users,
  Handshake,
  RefreshCw,
  CheckCircle2,
  Wallet,
} from "lucide-react";

const BLUE = "#254492";
const PINK = "#ff4f87";

// =========================================================
// ACTUAL 6 CREATORLINK WORKFLOW STAGES
// =========================================================
const WORKFLOW_STEPS = [
  {
    number: "1",
    label: "BRIEF",
    title: "Post Your Brief",
    description: "Share goals, deliverables, timeline & budget in one clear brief.",
    icon: FileText,
    cardPos: "md:left-[1%] md:top-[6%]",
    nodePos: "left-[9%] top-[68%]",
    range: [0.02, 0.16],
  },
  {
    number: "2",
    label: "CREATOR",
    title: "Match Creators",
    description: "Discover & shortlist verified creators suited to your niche.",
    icon: Users,
    cardPos: "md:left-[17%] md:top-[68%]",
    nodePos: "left-[25%] top-[28%]",
    range: [0.12, 0.26],
  },
  {
    number: "3",
    label: "DEAL",
    title: "Lock the Deal",
    description: "Agree on scope, terms & transparent milestone pricing.",
    icon: Handshake,
    cardPos: "md:left-[33%] md:top-[6%]",
    nodePos: "left-[42%] top-[72%]",
    range: [0.22, 0.36],
  },
  {
    number: "4",
    label: "REVIEW",
    title: "Review Content",
    description: "Receive drafts & request quick revisions in one workspace.",
    icon: RefreshCw,
    cardPos: "md:left-[50%] md:top-[68%]",
    nodePos: "left-[58%] top-[26%]",
    range: [0.32, 0.46],
  },
  {
    number: "5",
    label: "APPROVE",
    title: "Approve Final Cut",
    description: "Sign off on final assets & greenlight content going live.",
    icon: CheckCircle2,
    cardPos: "md:left-[67%] md:top-[6%]",
    nodePos: "left-[75%] top-[70%]",
    range: [0.42, 0.56],
  },
  {
    number: "6",
    label: "PAYOUT",
    title: "Release Payout",
    description: "Instant, secure escrow payout once deliverables are live.",
    icon: Wallet,
    cardPos: "md:left-[83%] md:top-[68%]",
    nodePos: "left-[91%] top-[34%]",
    range: [0.52, 0.66],
  },
];

// Scroll-linked Step Card (scrubs forward scrolling down, reverses scrolling back up)
function ScrollStepBlock({ step, progress }) {
  const [start, end] = step.range;
  const opacity = useTransform(progress, [start, end], [0, 1]);
  const x = useTransform(progress, [start, end], [-28, 0]);
  const y = useTransform(progress, [start, end], [14, 0]);

  return (
    <motion.div
      style={{ opacity, x, y }}
      className={`absolute ${step.cardPos} w-[180px] lg:w-[205px] will-change-transform`}
    >
      {/* Clean Faded White Giant Number */}
      <span
        aria-hidden="true"
        className="pointer-events-none select-none absolute -top-11 right-1 text-[80px] font-bold leading-none"
        style={{
          color: "rgba(255, 255, 255, 0.14)",
          maskImage: "linear-gradient(180deg, #000 35%, transparent 95%)",
          WebkitMaskImage: "linear-gradient(180deg, #000 35%, transparent 95%)",
        }}
      >
        {step.number}
      </span>

      <span
        className="relative z-10 inline-block text-[10px] font-bold tracking-[0.18em] uppercase mb-1"
        style={{ color: PINK }}
      >
        {step.label}
      </span>
      <h3 className="relative z-10 text-base lg:text-[17px] font-semibold text-white tracking-tight leading-snug mb-1.5">
        {step.title}
      </h3>
      <p className="relative z-10 text-xs text-white/80 leading-relaxed">
        {step.description}
      </p>
    </motion.div>
  );
}

// Scroll-linked Floating Icon Node on the Wave
function ScrollIconNode({ step, progress }) {
  const Icon = step.icon;
  const [start, end] = step.range;
  const scale = useTransform(progress, [start, end], [0.55, 1]);
  const opacity = useTransform(progress, [start, end], [0, 1]);

  return (
    <motion.div
      style={{ scale, opacity }}
      className={`absolute ${step.nodePos} -translate-x-1/2 -translate-y-1/2 w-14 h-14 rounded-2xl bg-white flex items-center justify-center border border-white/20 will-change-transform z-20`}
    >
      <div
        className="w-full h-full rounded-2xl flex items-center justify-center"
        style={{
          boxShadow: "0 16px 34px rgba(0, 0, 0, 0.25)",
        }}
      >
        <Icon className="w-6 h-6" style={{ color: BLUE }} strokeWidth={2} />
      </div>
    </motion.div>
  );
}

export default function MaisonProtocol() {
  const sectionRef = useRef(null);

  // Completes smoothly while section is clearly in view, and reverses when scrolling back up
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start 90%", "end 60%"],
  });

  const smoothProgress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 22,
    mass: 0.3,
  });

  // Solid Pink S-Curve draws 0 -> 1 scrolling down, and 1 -> 0 scrolling back up
  const pathLength = useTransform(smoothProgress, [0.02, 0.68], [0, 1]);

  return (
    <section
      ref={sectionRef}
      data-theme="dark"
      className="relative w-full overflow-hidden bg-[#1e3a8a] text-white -mt-24 pt-24 sm:pt-28 lg:pt-32 pb-16 sm:pb-20 lg:pb-24 px-5 sm:px-8 lg:px-14"
    >
      <div className="mx-auto max-w-[1380px] relative z-10">
        {/* TOP CENTERED HEADER */}
        <div className="text-center max-w-none mx-auto mb-14 md:mb-16">
          <span
            className="inline-flex items-center justify-center px-4 py-1.5 rounded-full text-xs font-semibold tracking-[0.14em] uppercase border mb-5"
            style={{
              color: "#ffffff",
              borderColor: "rgba(255, 79, 135, 0.55)",
              background: "rgba(255, 79, 135, 0.16)",
            }}
          >
            Collaboration Workflow
          </span>

          <h2 className="text-3xl sm:text-4xl lg:text-[42px] xl:text-[44px] font-semibold tracking-tight text-white leading-[1.15] mb-4 xl:whitespace-nowrap">
            From Campaign Brief to Final Delivery
          </h2>

          <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-none mx-auto mb-7 xl:whitespace-nowrap">
            Manage briefs, creator matching, deals, reviews, approvals, and
            secure payouts in one clear 6-step workflow.
          </p>

          <Link
            href="/how-it-works"
            className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl text-white text-sm font-medium transition-all duration-300 hover:opacity-95 hover:-translate-y-0.5 cursor-pointer"
            style={{
              backgroundColor: PINK,
              boxShadow: "0 12px 26px rgba(255, 79, 135, 0.35)",
            }}
          >
            <span>Explore Workflow</span>
            <span>→</span>
          </Link>
        </div>

        {/* DESKTOP 6-STEP CURVED S-WAVE TIMELINE */}
        <div className="hidden md:block relative w-full h-[410px] lg:h-[430px]">
          {/* Solid Pink Animated Wave SVG */}
          <svg
            viewBox="0 0 1200 320"
            fill="none"
            preserveAspectRatio="none"
            className="absolute inset-x-0 top-12 w-full h-[260px] pointer-events-none"
          >
            {/* Faint White Ghost Track */}
            <path
              d="M 10 190 C 90 250, 150 250, 210 160 C 270 70, 320 40, 385 110 C 450 180, 490 250, 560 220 C 630 190, 660 60, 735 70 C 810 80, 855 245, 935 225 C 1015 205, 1075 80, 1185 95"
              stroke="rgba(255, 255, 255, 0.18)"
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {/* Active Solid Pink Line (Left -> Right & Right -> Left) */}
            <motion.path
              d="M 10 190 C 90 250, 150 250, 210 160 C 270 70, 320 40, 385 110 C 450 180, 490 250, 560 220 C 630 190, 660 60, 735 70 C 810 80, 855 245, 935 225 C 1015 205, 1075 80, 1185 95"
              stroke={PINK}
              strokeWidth="3.5"
              strokeLinecap="round"
              style={{ pathLength }}
            />
          </svg>

          {/* 6 Icon Nodes Synced to Scroll */}
          {WORKFLOW_STEPS.map((step) => (
            <ScrollIconNode
              key={`node-${step.number}`}
              step={step}
              progress={smoothProgress}
            />
          ))}

          {/* 6 Step Text Blocks Synced to Scroll */}
          {WORKFLOW_STEPS.map((step) => (
            <ScrollStepBlock
              key={step.number}
              step={step}
              progress={smoothProgress}
            />
          ))}
        </div>

        {/* MOBILE VERTICAL 6-STEP LAYOUT */}
        <div className="md:hidden relative pl-12 space-y-8">
          {/* Vertical Solid Pink Connecting Line */}
          <div
            className="absolute left-[21px] top-2 bottom-2 w-[3px] rounded-full overflow-hidden"
            style={{ backgroundColor: "rgba(255, 255, 255, 0.18)" }}
          >
            <motion.div
              style={{
                scaleY: pathLength,
                transformOrigin: "top",
                backgroundColor: PINK,
              }}
              className="w-full h-full"
            />
          </div>

          {WORKFLOW_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div key={step.number} className="relative">
                <div
                  className="absolute -left-12 top-0 w-10 h-10 rounded-xl bg-white flex items-center justify-center"
                  style={{
                    boxShadow: "0 10px 22px rgba(0, 0, 0, 0.25)",
                  }}
                >
                  <Icon className="w-5 h-5" style={{ color: BLUE }} />
                </div>

                <span
                  className="text-[10px] font-bold uppercase tracking-[0.16em]"
                  style={{ color: PINK }}
                >
                  Step {step.number} • {step.label}
                </span>
                <h3 className="text-base font-semibold text-white mt-0.5 mb-1">
                  {step.title}
                </h3>
                <p className="text-xs text-white/80 leading-relaxed">
                  {step.description}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}