"use client";

import React, { useState } from "react";
import ScrollReveal from "@/components/theme/ScrollReveal";

// =========================================================
// CENTRALIZED MOCK DATA (UI ONLY - READY FOR API REPLACEMENT)
// =========================================================
const BRANDS = [
  "BALMAIN",
  "JACQUEMUS",
  "GLOSSIER",
  "KITH",
  "BYREDO",
  "RIMOWA",
];

// =========================================================
// MAIN COMPONENT
// =========================================================
export default function TrustedBrands({ data } = {}) {
  const [isPaused, setIsPaused] = useState(false);
  const brandList = Array.isArray(data?.brands) && data.brands.length > 0 ? data.brands : BRANDS;
  const marqueeBrands = [...brandList, ...brandList, ...brandList, ...brandList];
  const eyebrow = data?.eyebrow || "TRUSTED BY LEADING BRANDS & AGENCIES";

  return (
    <section
      data-theme="dark"
      className="relative overflow-hidden bg-[#1e3a8a] text-white border-y border-white/10 py-6 sm:py-8 lg:py-10 px-3 sm:px-6 lg:px-10 xl:px-12 transition-colors duration-300"
    >
      {/* Subtle Pink + Blue Ambient Glow */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-[220px] w-[480px] rounded-full bg-[#ff4f87]/15 blur-[130px]" />

      <div className="mx-auto w-full max-w-none relative z-10">
        <ScrollReveal direction="up" className="text-center">
          <span className="text-[10px] sm:text-[11px] font-semibold tracking-[0.22em] sm:tracking-[0.25em] uppercase text-white/75 block mb-4 sm:mb-6">
            {eyebrow}
          </span>

          {/* Smooth GPU-Accelerated Infinite Marquee (Pauses on Hover) */}
          <div
            className="relative overflow-hidden [mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
            onMouseEnter={() => setIsPaused(true)}
            onMouseLeave={() => setIsPaused(false)}
          >
            <div
              className="flex w-max items-center gap-4 sm:gap-7 lg:gap-10 will-change-transform"
              style={{
                animation: "trusted-marquee 26s linear infinite",
                animationPlayState: isPaused ? "paused" : "running",
              }}
            >
              {marqueeBrands.map((brand, idx) => (
                <span
                  key={`${brand}-${idx}`}
                  className="font-serif font-medium text-sm sm:text-lg lg:text-xl tracking-[0.16em] sm:tracking-[0.2em] text-white/90 hover:text-white px-4 py-1.5 sm:px-5 sm:py-2 rounded-full border border-white/15 bg-white/[0.06] hover:bg-white/[0.14] hover:border-[#ff4f87]/75 transition-all duration-300 select-none whitespace-nowrap"
                >
                  {brand}
                </span>
              ))}
            </div>
          </div>
        </ScrollReveal>
      </div>

      <style jsx>{`
        @keyframes trusted-marquee {
          0% {
            transform: translate3d(0, 0, 0);
          }
          100% {
            transform: translate3d(-50%, 0, 0);
          }
        }
      `}</style>
    </section>
  );
}
