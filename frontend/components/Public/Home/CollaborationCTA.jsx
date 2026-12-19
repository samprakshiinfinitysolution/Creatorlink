// "use client";

// import React from "react";
// import Link from "next/link";
// import ScrollReveal from "@/components/theme/ScrollReveal";

// // =========================================================
// // MAIN COMPONENT: COLLABORATION CTA
// // =========================================================
// export default function CollaborationCTA() {
//   return (
//     <section data-theme="light" className="relative bg-background text-foreground pt-4 sm:pt-6 md:pt-8 lg:pt-8 pb-14 sm:pb-16 md:pb-20 lg:pb-24 px-4 sm:px-6 lg:px-10 xl:px-12 transition-colors duration-300">
//       <div className="mx-auto max-w-none">
//         {/* Outer Dark CTA Box Container */}
//         <ScrollReveal direction="scale" delay={100} className="relative overflow-hidden bg-primary dark:bg-[#161616] text-white rounded-[28px] sm:rounded-[36px] lg:rounded-[40px] pt-6 sm:pt-8 md:pt-10 lg:pt-12 pb-8 sm:pb-12 md:pb-16 lg:pb-20 px-8 sm:px-12 md:px-16 lg:px-20 shadow-2xl border border-white/10">
//           {/* Subtle Ambient Pink/Burgundy Gradient Glow (Right Side) */}
//           <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-1/2 bg-gradient-to-l from-secondary/25 via-secondary/[0.08] to-transparent blur-[70px] opacity-70" />

//           {/* Top/Left Subtle Ambient Glow */}
//           <div className="pointer-events-none absolute left-1/4 -top-20 h-[250px] w-[250px] rounded-full bg-secondary/[0.05] blur-[90px]" />

//           {/* Centered CTA Content */}
//           <div className="relative z-10 max-w-none mx-auto text-center flex flex-col items-center">
//             {/* Eyebrow */}
//             <span className="text-[11px] font-bold tracking-[0.25em] uppercase text-secondary block mb-4">
//               ONE PLATFORM. ENDLESS COLLABORATIONS.
//             </span>

//             {/* Heading */}
//             <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-[52px] font-serif font-medium tracking-tight text-white leading-[1.15] mb-5 xl:whitespace-nowrap">
//               Your next great collaboration starts here.
//             </h2>

//             {/* Description */}
//             <p className="text-sm sm:text-base md:text-lg text-white/70 font-sans leading-relaxed max-w-2xl mb-8 sm:mb-10">
//               Join thousands of forward-thinking brands and creators connecting,
//               collaborating, and growing together on one powerful platform.
//             </p>

//             {/* Buttons Row (Stacked on Mobile, Side-by-side on Desktop) */}
//             <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-5 w-full sm:w-auto">
//               {/* Button 1: Find Your Creator -> */}
//               <Link
//                 href="/creators"
//                 className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-secondary hover:bg-secondary-dark text-white font-sans font-semibold text-sm sm:text-base tracking-wide shadow-[0_4px_22px_rgba(255,79,135,0.35)] hover:shadow-[0_6px_28px_rgba(213,22,98,0.55)] hover:-translate-y-0.5 hover:scale-[1.02] active:translate-y-0 active:scale-100 transition-all duration-300 ease-out cursor-pointer select-none"
//               >
//                 <span>Find Creators</span>
//                 <span className="text-base leading-none">→</span>
//               </Link>

//               {/* Button 2: Join as Creator */}
//               <Link
//                 href="/signup?role=creator"
//                 className="w-full sm:w-auto inline-flex items-center justify-center px-8 py-3.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-sans font-semibold text-sm sm:text-base tracking-wide border border-white/20 hover:border-white/40 hover:-translate-y-0.5 hover:scale-[1.02] active:translate-y-0 active:scale-100 transition-all duration-300 ease-out cursor-pointer select-none"
//               >
//                 <span>Join as a Creator</span>
//               </Link>
//             </div>
//           </div>
//         </ScrollReveal>
//       </div>
//     </section>
//   );
// }





"use client";

import React from "react";
import Link from "next/link";
import ScrollReveal from "@/components/theme/ScrollReveal";

// =========================================================
// MAIN COMPONENT: COLLABORATION CTA
// =========================================================
export default function CollaborationCTA() {
  return (
    <section
      data-theme="light"
      className="relative w-full bg-background text-foreground pt-10 sm:pt-12 md:pt-16 pb-14 sm:pb-16 md:pb-20 lg:pb-24 px-0 transition-colors duration-300"
    >
      <div className="w-full">
        {/* Full-Width Dark CTA Box Container */}
        <ScrollReveal
          data-nav-theme="dark"
          direction="scale"
          delay={100}
          className="relative w-full overflow-hidden bg-primary dark:bg-[#161616] text-white rounded-none pt-10 sm:pt-12 md:pt-14 lg:pt-16 pb-12 sm:pb-14 md:pb-16 lg:pb-20 px-6 sm:px-10 md:px-14 lg:px-20 shadow-2xl border-y border-white/10"
        >
          {/* Subtle Ambient Pink/Burgundy Gradient Glow (Right Side) */}
          <div className="pointer-events-none absolute right-0 top-0 bottom-0 w-1/2 bg-gradient-to-l from-secondary/25 via-secondary/[0.08] to-transparent blur-[70px] opacity-70" />

          {/* Top/Left Subtle Ambient Glow */}
          <div className="pointer-events-none absolute left-1/4 -top-20 h-[250px] w-[250px] rounded-full bg-secondary/[0.05] blur-[90px]" />

          {/* Centered CTA Content */}
          <div className="relative z-10 max-w-5xl mx-auto text-center flex flex-col items-center">
            {/* Eyebrow */}
            <span className="text-[11px] font-bold tracking-[0.25em] uppercase text-secondary block mb-4">
              ONE PLATFORM. ENDLESS COLLABORATIONS.
            </span>

            {/* Heading */}
            <h2 className="text-3xl sm:text-4xl md:text-5xl lg:text-[52px] font-serif font-medium tracking-tight text-white leading-[1.15] mb-5 xl:whitespace-nowrap">
              Your next great collaboration starts here.
            </h2>

            {/* Description */}
            <p className="text-sm sm:text-base md:text-lg text-white/70 font-sans leading-relaxed max-w-2xl mb-8 sm:mb-10">
              Join thousands of forward-thinking brands and creators connecting,
              collaborating, and growing together on one powerful platform.
            </p>

            {/* Buttons Row (Stacked on Mobile, Side-by-side on Desktop) */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-5 w-full sm:w-auto">
              {/* Button 1: Find Creators -> */}
              <Link
                href="/creators"
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-3.5 rounded-full bg-secondary hover:bg-secondary-dark text-white font-sans font-semibold text-sm sm:text-base tracking-wide shadow-[0_4px_22px_rgba(255,79,135,0.35)] hover:shadow-[0_6px_28px_rgba(213,22,98,0.55)] hover:-translate-y-0.5 hover:scale-[1.02] active:translate-y-0 active:scale-100 transition-all duration-300 ease-out cursor-pointer select-none"
              >
                <span>Find Creators</span>
                <span className="text-base leading-none">→</span>
              </Link>

              {/* Button 2: Join as a Creator */}
              <Link
                href="/signup?role=creator"
                className="w-full sm:w-auto inline-flex items-center justify-center px-8 py-3.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-sans font-semibold text-sm sm:text-base tracking-wide border border-white/20 hover:border-white/40 hover:-translate-y-0.5 hover:scale-[1.02] active:translate-y-0 active:scale-100 transition-all duration-300 ease-out cursor-pointer select-none"
              >
                <span>Join as a Creator</span>
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}