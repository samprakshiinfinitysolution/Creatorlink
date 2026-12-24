"use client";

import React from "react";
import ScrollReveal from "@/components/theme/ScrollReveal";

// =========================================================
// CENTRALIZED MOCK DATA (UI ONLY - READY FOR API REPLACEMENT)
// =========================================================
const STATS_DATA = [
  {
    id: "creators",
    number: "10K+",
    label: "VETTED CREATORS",
  },
  {
    id: "campaigns",
    number: "1.5K+",
    label: "ACTIVE CAMPAIGNS",
  },
  {
    id: "collab-rate",
    number: "98%",
    label: "REPEAT COLLAB RATE",
  },
  {
    id: "paid",
    number: "₹5Cr+",
    label: "PAID TO CREATORS",
  },
];

// =========================================================
// MAIN COMPONENT
// =========================================================
export default function PlatformStats({ data } = {}) {
  const stats = [
    { id: "creators", number: data?.stat1Value ?? STATS_DATA[0].number, label: data?.stat1Label ?? STATS_DATA[0].label },
    { id: "campaigns", number: data?.stat2Value ?? STATS_DATA[1].number, label: data?.stat2Label ?? STATS_DATA[1].label },
    { id: "collab-rate", number: data?.stat3Value ?? STATS_DATA[2].number, label: data?.stat3Label ?? STATS_DATA[2].label },
    { id: "paid", number: data?.stat4Value ?? STATS_DATA[3].number, label: data?.stat4Label ?? STATS_DATA[3].label },
  ];
  return (
    <section data-theme="light" className="relative overflow-hidden bg-background text-foreground pt-2 md:pt-4 pb-0 px-4 sm:px-6 lg:px-10 xl:px-12 transition-colors duration-300">
      <div className="mx-auto max-w-none">
        {/* STATS ROW / GRID WITH BOTTOM DIVIDER */}
        <div className="pb-8 md:pb-10 border-b border-border-theme">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8 sm:gap-10 md:gap-12 lg:gap-16 items-center">
            {stats.map((stat, index) => (
              <ScrollReveal
                key={stat.id}
                direction="up"
                delay={index * 100}
                className="flex flex-col items-center justify-center text-center group"
              >
                {/* Large Editorial Serif Number */}
                <span className="text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-serif font-medium tracking-tight text-foreground mb-2 leading-none transition-transform duration-300 group-hover:scale-[1.03]">
                  {stat.number}
                </span>

                {/* Uppercase Label */}
                <span className="text-[10px] sm:text-xs font-bold tracking-[0.16em] uppercase text-text-secondary leading-tight">
                  {stat.label}
                </span>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
