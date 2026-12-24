"use client";

import React from "react";
import { motion } from "framer-motion";
import { FileText, MessageSquare, Check, Sparkles } from "lucide-react";

import { howItWorksConnectionData } from "./howItWorksData";

export default function HowItWorksConnection({ data = howItWorksConnectionData } = {}) {
  const current = { ...howItWorksConnectionData, ...(data || {}) };
  return (
    <section
      data-theme="light"
      className="relative overflow-hidden bg-transparent text-foreground pt-6 sm:pt-8 lg:pt-10 pb-12 sm:pb-16 lg:pb-20 px-4 sm:px-6 lg:px-10 xl:px-12 border-b border-border-theme/60"
    >
      <div className="mx-auto max-w-[1440px] relative z-10">
        {/* Left-Aligned Editorial Header */}
        <motion.div
          initial={{ opacity: 0, x: -24 }}
          whileInView={{ opacity: 1, x: 0 }}
          viewport={{ once: false, amount: 0.15 }}
          transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
          className="text-center max-w-none mx-auto mb-5 sm:mb-7"
        >
          <span className="inline-flex items-center justify-center gap-1.5 text-[11px] font-bold tracking-[0.2em] uppercase text-[#ff4f87] mb-3">
            <span>{current.eyebrow}</span>
            <Sparkles className="w-3 h-3" />
          </span>
          <h2 className="font-serif text-3xl sm:text-4xl lg:text-[40px] xl:text-[46px] font-medium tracking-tight text-foreground leading-[1.12] mb-3.5 xl:whitespace-nowrap">
            {current.title}
          </h2>
          <p className="text-sm sm:text-base text-text-secondary leading-relaxed max-w-3xl mx-auto">
            {current.subtitle}
          </p>
        </motion.div>

        {/* Staggered Two-Card Connection Flow */}
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-4 items-center">
          {/* LEFT CARD: FOR BRANDS */}
          <motion.div
            initial={{ opacity: 0, x: -40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 rounded-3xl p-6 sm:p-7 bg-[#fff5f8]/90 dark:bg-surface border border-rose-200/80 dark:border-white/10 shadow-sm"
          >
            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase bg-white dark:bg-white/10 text-foreground/80 border border-black/5 dark:border-white/10 mb-3">
              {current.brandEyebrow || "FOR BRANDS · THE INITIATOR"}
            </span>
            <h3 className="font-serif text-2xl font-medium text-foreground mb-1.5">
              {current.brandTitle || "Reach Out with Context"}
            </h3>
            <p className="text-xs sm:text-sm text-text-secondary mb-5">
              {current.brandDescription || "Contact creators directly with your campaign brief, clear ideas and key requirements."}
            </p>

            {/* Visual Preview */}
            <div className="relative rounded-2xl overflow-hidden aspect-[16/9] mb-5 bg-rose-100/50 dark:bg-white/5 border border-black/5">
              <img
                src={current.brandImage || howItWorksConnectionData.brandImage}
                alt="Brand campaign brief collaboration"
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#18181b]/95 text-foreground text-xs font-semibold shadow-md">
                <FileText className="w-3.5 h-3.5 text-[#ff4f87]" />
                {current.brandOverlayPill || "Share Campaign Brief"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-text-secondary">
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#ff4f87] shrink-0" /> Direct discussion on deliverables
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#ff4f87] shrink-0" /> Align on creative formats
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#ff4f87] shrink-0" /> Align on vision and schedules
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#ff4f87] shrink-0" /> Set clear milestones
              </span>
            </div>
          </motion.div>

          {/* CENTER CONNECTOR NODE */}
          <div className="lg:col-span-2 flex items-center justify-center relative py-2 lg:py-0">
            <div className="hidden lg:block absolute left-0 right-1/2 top-1/3 h-px border-t border-dashed border-rose-300" />
            <div className="hidden lg:block absolute left-1/2 right-0 bottom-1/3 h-px border-t border-dashed border-rose-300" />
            <motion.div
              initial={{ opacity: 0, scale: 0.85 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: false, amount: 0.15 }}
              transition={{ duration: 0.5, delay: 0.15 }}
              className="relative z-10 w-28 h-28 rounded-full bg-white dark:bg-[#1b1b1b] border-2 border-rose-300/80 dark:border-[#ff4f87]/40 shadow-[0_0_30px_rgba(255,79,135,0.2)] flex flex-col items-center justify-center text-center p-2"
            >
              <span className="text-[10px] font-bold tracking-widest uppercase text-[#ff4f87]">
                {current.connectLabel || "✦ CONNECT ✦"}
              </span>
              <span className="text-[10px] text-text-secondary mt-0.5 leading-tight">
                {current.connectSublabel || "Direct 1:1 Dialogue"}
              </span>
            </motion.div>
          </div>

          {/* RIGHT CARD: FOR CREATORS (OFFSET SLIGHTLY DOWN ON DESKTOP) */}
          <motion.div
            initial={{ opacity: 0, x: 40 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: false, amount: 0.15 }}
            transition={{ duration: 0.7, delay: 0.1, ease: [0.22, 1, 0.36, 1] }}
            className="lg:col-span-5 lg:mt-10 rounded-3xl p-6 sm:p-7 bg-[#fff5f8]/90 dark:bg-surface border border-rose-200/80 dark:border-white/10 shadow-sm"
          >
            <span className="inline-block px-3 py-1 rounded-full text-[10px] font-bold tracking-widest uppercase bg-white dark:bg-white/10 text-foreground/80 border border-black/5 dark:border-white/10 mb-3">
              {current.creatorEyebrow || "FOR CREATORS · THE COLLABORATOR"}
            </span>
            <h3 className="font-serif text-2xl font-medium text-foreground mb-1.5">
              {current.creatorTitle || "Explore Brand Opportunities"}
            </h3>
            <p className="text-xs sm:text-sm text-text-secondary mb-5">
              {current.creatorDescription || "Review campaigns, share your creative feedback and discuss how to bring your perspective to life."}
            </p>

            {/* Visual Preview */}
            <div className="relative rounded-2xl overflow-hidden aspect-[16/9] mb-5 bg-rose-100/50 dark:bg-white/5 border border-black/5">
              <img
                src={current.creatorImage || howItWorksConnectionData.creatorImage}
                alt="Creator reviewing brand opportunities"
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/95 dark:bg-[#18181b]/95 text-foreground text-xs font-semibold shadow-md">
                <MessageSquare className="w-3.5 h-3.5 text-[#ff4f87]" />
                {current.creatorOverlayPill || "Send Feedback"}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-text-secondary">
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#ff4f87] shrink-0" /> Share content suggestions
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#ff4f87] shrink-0" /> Offer creative perspective
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#ff4f87] shrink-0" /> Clarify terms before starting
              </span>
              <span className="flex items-center gap-1.5">
                <Check className="w-3.5 h-3.5 text-[#ff4f87] shrink-0" /> Mutual collaboration terms
              </span>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
}
