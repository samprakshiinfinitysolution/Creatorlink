"use client";

import React from "react";
import ScrollReveal from "@/components/theme/ScrollReveal";

// =========================================================
// CENTRALIZED MOCK DATA (UI ONLY - READY FOR API REPLACEMENT)
// =========================================================

// DESKTOP DATA (4 Horizontal Cards for Desktop & Tablet)
const DESKTOP_CARDS = [
  {
    id: "01",
    number: "01",
    title: "Discover & Match",
    description:
      "Brands find creators matching their category, audience, and campaign needs. Creators discover genuine paid brand opportunities.",
    tag: "Verified Matching",
  },
  {
    id: "02",
    number: "02",
    title: "Connect & Brief",
    description:
      "Share detailed campaign briefs, negotiate deliverables, agree on clear milestones, and communicate directly in real time.",
    tag: "Direct Briefing",
  },
  {
    id: "03",
    number: "03",
    title: "Create & Review",
    description:
      "Creators produce content according to the brief, submit drafts for brand review, and implement quick revisions seamlessly.",
    tag: "Fast Approvals",
  },
  {
    id: "04",
    number: "04",
    title: "Deliver & Earn",
    description:
      "Brands approve final deliverables, launch high-performing campaigns, and creators receive prompt, reliable payments.",
    tag: "Reliable Payments",
  },
];

// MOBILE DATA (2x2 Grid Compact Cards matching Mobile Screenshot)
const MOBILE_CARDS = [
  {
    id: "m-01",
    numberHeader: "01 DISCOVER",
    title: "Find Matches",
    description: "Search verified creators & campaigns.",
  },
  {
    id: "m-02",
    numberHeader: "02 CONNECT",
    title: "Brief & Chat",
    description: "Direct communication & clear milestones.",
  },
  {
    id: "m-03",
    numberHeader: "03 REFINE",
    title: "Content Review",
    description: "Submit drafts & get timely feedback.",
  },
  {
    id: "m-04",
    numberHeader: "04 SCALE",
    title: "Payout & Launch",
    description: "Approved content & reliable payments.",
  },
];

// =========================================================
// MAIN COMPONENT
// =========================================================
export default function ProtocolArchitecture({ data } = {}) {
  const eyebrow = data?.eyebrow ?? "HOW IT WORKS";
  const title = data?.title ?? "Simple, transparent collaboration in four steps.";
  const desktopCards = Array.isArray(data?.cards) && data.cards.length > 0 ? data.cards : DESKTOP_CARDS;
  return (
    <section data-theme="light" className="relative overflow-hidden bg-transparent text-foreground pt-0 pb-14 sm:pb-16 md:pb-20 lg:pb-24 px-4 sm:px-6 lg:px-10 xl:px-12 transition-colors duration-300">
      {/* Background Soft Pink Glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[350px] w-[700px] rounded-full bg-secondary/[0.06] dark:bg-secondary/[0.03] blur-[130px]" />

      <div className="mx-auto max-w-none relative z-10">
        {/* =========================================================
            DESKTOP HEADER (VISIBLE ON MD+)
        ========================================================= */}
        <ScrollReveal direction="up" className="hidden md:block text-center max-w-none mx-auto mb-12 lg:mb-16">
          <span className="text-[11px] font-bold tracking-[0.25em] uppercase text-secondary block mb-3">
            {eyebrow}
          </span>
          <h2 className="text-3xl md:text-4xl lg:text-[40px] font-serif font-medium tracking-tight text-foreground leading-[1.2] xl:whitespace-nowrap">
            {title}
          </h2>
        </ScrollReveal>

        {/* =========================================================
            DESKTOP LAYOUT (4 EQUAL CARDS IN ONE ROW - VISIBLE ON MD+)
        ========================================================= */}
        <div className="hidden md:grid grid-cols-4 gap-4 lg:gap-6 items-stretch">
          {desktopCards.map((card, index) => (
            <ScrollReveal
              key={card.id}
              direction="up"
              delay={index * 100}
              className="h-full"
            >
              <div
                className="group relative overflow-hidden bg-surface text-foreground rounded-[28px] p-6 lg:p-7 border border-border-theme shadow-sm transition-all duration-350 ease-out flex flex-col justify-between h-full lg:hover:-translate-y-1 lg:hover:scale-[1.01] lg:hover:border-[#ff4f87]/75 lg:hover:shadow-[0_14px_34px_-6px_rgba(255,79,135,0.28),0_6px_18px_-6px_rgba(30,58,138,0.2)] dark:lg:hover:shadow-[0_14px_34px_-6px_rgba(255,107,157,0.32),0_6px_18px_-6px_rgba(59,130,246,0.22)]"
              >
                <div>
                  {/* Large Pink Number */}
                  <span className="text-3xl lg:text-4xl font-serif font-medium text-secondary/80 block mb-3 leading-none">
                    {card.number}
                  </span>

                  {/* Card Title */}
                  <h3 className="font-serif font-medium text-lg lg:text-xl text-foreground mb-3 leading-snug">
                    {card.title}
                  </h3>

                  {/* Card Description */}
                  <p className="text-xs lg:text-[13px] text-text-secondary font-sans leading-relaxed mb-6">
                    {card.description}
                  </p>
                </div>

                {/* Bottom Tag */}
                <div className="mt-auto">
                  <span className="inline-block px-3 py-1 text-[10px] lg:text-[11px] font-semibold text-secondary bg-secondary/10 dark:bg-secondary/20 rounded-full">
                    {card.tag}
                  </span>
                </div>

                {/* Hover Expanding Pink-to-Blue Gradient Border Line */}
                <span className="pointer-events-none absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-[#ff4f87] via-[#ff4f87] to-[#1e3a8a] origin-left scale-x-0 group-hover:scale-x-100 transition-transform duration-500 ease-out" />
              </div>
            </ScrollReveal>
          ))}
        </div>

        {/* =========================================================
            MOBILE HEADER & 2-COLUMN GRID (VISIBLE ON MOBILE)
        ========================================================= */}
        <div className="block md:hidden">
          <ScrollReveal direction="up">
            <h2 className="text-2xl font-serif font-medium tracking-tight text-foreground mb-6">
              How Collaborations Work
            </h2>
          </ScrollReveal>

          <div className="grid grid-cols-2 gap-3 sm:gap-4">
            {MOBILE_CARDS.map((card, index) => (
              <ScrollReveal
                key={card.id}
                direction="up"
                delay={index * 70}
                className="h-full"
              >
                <div
                  className="bg-surface text-foreground rounded-2xl p-4 sm:p-5 border border-border-theme shadow-sm flex flex-col justify-between h-full"
                >
                  <div>
                    <span className="text-[11px] sm:text-xs font-bold tracking-wider uppercase text-secondary block mb-2 leading-none">
                      {card.numberHeader}
                    </span>
                    <h3 className="font-sans font-bold text-sm sm:text-base text-foreground mb-1.5 leading-snug">
                      {card.title}
                    </h3>
                    <p className="text-xs text-text-secondary font-sans leading-snug">
                      {card.description}
                    </p>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
