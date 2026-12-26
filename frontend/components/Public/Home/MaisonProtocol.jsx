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
  const opacity = useTransform(progress, [start, end], [0.55, 1]);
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
  const opacity = useTransform(progress, [start, end], [0.55, 1]);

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

export default function MaisonProtocol({ data } = {}) {
  const eyebrow = data?.eyebrow ?? "Collaboration Workflow";
  const title = data?.title ?? "From Campaign Brief to Final Delivery";
  const subtitle =
    data?.subtitle ??
    "Manage briefs, creator matching, deals, reviews, approvals, and secure payouts in one clear 6-step workflow.";
  const ctaText = data?.ctaText ?? "Explore Workflow";
  const ctaLink = data?.ctaLink ?? "/how-it-works";
  const steps = Array.isArray(data?.steps) && data.steps.length > 0
    ? WORKFLOW_STEPS.map((s, idx) => ({
      ...s,
      ...(data.steps[idx] || {}),
      label: data.steps[idx]?.tag || data.steps[idx]?.label || s.label,
    }))
    : WORKFLOW_STEPS;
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
            {eyebrow}
          </span>

          <h2 className="text-3xl sm:text-4xl lg:text-[42px] xl:text-[44px] font-semibold tracking-tight text-white leading-[1.15] mb-4 xl:whitespace-nowrap">
            {title}
          </h2>

          <p className="text-sm sm:text-base text-white/80 leading-relaxed max-w-none mx-auto mb-7 xl:whitespace-nowrap">
            {subtitle}
          </p>

          <Link
            href={ctaLink}
            className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl text-white text-sm font-medium transition-all duration-300 hover:opacity-95 hover:-translate-y-0.5 cursor-pointer"
            style={{
              backgroundColor: PINK,
              boxShadow: "0 12px 26px rgba(255, 79, 135, 0.35)",
            }}
          >
            <span>{ctaText}</span>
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
          {steps.map((step) => (
            <ScrollIconNode
              key={`node-${step.number}`}
              step={step}
              progress={smoothProgress}
            />
          ))}

          {/* 6 Step Text Blocks Synced to Scroll */}
          {steps.map((step) => (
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

          {steps.map((step, idx) => {
            const Icon = step.icon;
            return (
              <motion.div
                key={step.number}
                initial={{ opacity: 0, x: -18 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: false, amount: 0.2 }}
                transition={{ duration: 0.45, delay: idx * 0.08, ease: "easeOut" }}
                className="relative"
              >
                <motion.div
                  initial={{ scale: 0.85, opacity: 0 }}
                  whileInView={{ scale: 1, opacity: 1 }}
                  viewport={{ once: false, amount: 0.2 }}
                  transition={{ duration: 0.35, delay: idx * 0.08 + 0.05, ease: "easeOut" }}
                  className="absolute -left-12 top-0 w-10 h-10 rounded-xl bg-white flex items-center justify-center"
                  style={{
                    boxShadow: "0 10px 22px rgba(0, 0, 0, 0.25)",
                  }}
                >
                  <Icon className="w-5 h-5" style={{ color: BLUE }} />
                </motion.div>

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
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}