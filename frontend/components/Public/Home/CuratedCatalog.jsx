// "use client";

// import React, { useState, useEffect, useRef } from "react";
// import Link from "next/link";
// import Image from "next/image";
// import {
//   motion,
//   useAnimationFrame,
//   useMotionValue,
//   useTransform,
//   useScroll,
//   useSpring,
// } from "framer-motion";
// import axiosInstance from "@/lib/axios";
// import ScrollReveal from "@/components/theme/ScrollReveal";

// // =========================================================
// // HELPER FORMATTERS
// // =========================================================
// function getInitials(name) {
//   if (!name || typeof name !== "string") return "CR";
//   const parts = name.trim().split(/\s+/);
//   if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
//   return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
// }

// function formatAudience(count) {
//   if (count === null || count === undefined || isNaN(count)) return "New";
//   const num = Number(count);
//   if (num <= 0) return "New";
//   if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
//   if (num >= 1_000) return `${(num / 1_000).toFixed(num % 1000 === 0 ? 0 : 1).replace(/\.0$/, "")}K`;
//   return `${num}`;
// }

// function formatEngagement(rate) {
//   if (rate === null || rate === undefined || isNaN(rate)) return null;
//   const num = Number(rate);
//   if (num <= 0) return null;
//   return `${num.toFixed(1).replace(/\.0$/, "")}%`;
// }

// function formatBaseRate(amount, currency = "INR") {
//   if (amount === null || amount === undefined || isNaN(amount) || Number(amount) <= 0) {
//     return "Custom Rate";
//   }
//   const symbol = currency === "USD" ? "$" : "₹";
//   return `From ${symbol}${Number(amount).toLocaleString("en-IN")}`;
// }

// // =========================================================
// // ORBITING CREATOR CARD (BOUNDED INSIDE DEDICATED STAGE)
// // =========================================================
// function OrbitCreatorCard({
//   creator,
//   index,
//   total,
//   angleProgress,
//   isHovered,
//   onHover,
//   onLeave,
// }) {
//   const [imageError, setImageError] = useState(false);
//   const imageSrc =
//     !imageError &&
//     (creator.displayImage || creator.profileImage || creator.portfolio?.coverImage);

//   const baseAngle = (index / total) * Math.PI * 2;
//   const currentAngle = useTransform(angleProgress, (p) => baseAngle + p);

//   // Generous elliptical radius so cards float with clean spacing
//   const x = useTransform(currentAngle, (a) => Math.cos(a) * 300);
//   const y = useTransform(currentAngle, (a) => Math.sin(a) * 200);

//   const scale = useTransform(currentAngle, (a) => {
//     const depth = (Math.sin(a) + 1) / 2;
//     return 0.78 + depth * 0.28;
//   });

//   const opacity = useTransform(currentAngle, (a) => {
//     const depth = (Math.sin(a) + 1) / 2;
//     return 0.45 + depth * 0.55;
//   });

//   const zIndex = useTransform(currentAngle, (a) => {
//     if (isHovered) return 50;
//     return Math.round(((Math.sin(a) + 1) / 2) * 30);
//   });

//   const rotateZ = useTransform(currentAngle, (a) => Math.cos(a) * -4);
//   const eng = formatEngagement(creator.engagementRate);

//   return (
//     <motion.div
//       style={{
//         x,
//         y,
//         scale: isHovered ? 1.12 : scale,
//         opacity: isHovered ? 1 : opacity,
//         zIndex,
//         rotateZ: isHovered ? 0 : rotateZ,
//       }}
//       onHoverStart={onHover}
//       onHoverEnd={onLeave}
//       className="absolute left-1/2 top-1/2 -ml-[92px] -mt-[58px] w-[184px] aspect-[16/10] rounded-lg overflow-hidden border border-white/80 dark:border-white/15 bg-white dark:bg-zinc-900 shadow-[0_18px_40px_rgba(255,79,135,0.14)] dark:shadow-2xl cursor-pointer will-change-transform group"
//     >
//       <Link href="/creators" className="block w-full h-full relative">
//         {imageSrc ? (
//           <Image
//             src={imageSrc}
//             alt={creator.name || "Creator"}
//             fill
//             sizes="184px"
//             className="object-cover group-hover:scale-105 transition-transform duration-500"
//             onError={() => setImageError(true)}
//           />
//         ) : (
//           <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-rose-100 via-white to-violet-100 dark:from-zinc-800 dark:via-zinc-900 dark:to-rose-950/60 text-slate-900 dark:text-white">
//             <span className="text-lg font-bold tracking-wider">
//               {getInitials(creator.name)}
//             </span>
//           </div>
//         )}

//         <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

//         <div className="absolute inset-0 p-2.5 flex flex-col justify-between text-white">
//           <div className="flex items-center justify-between gap-1">
//             <span className="text-[8px] font-bold uppercase tracking-wider bg-black/45 backdrop-blur-md px-1.5 py-0.5 rounded-full truncate">
//               {creator.category || "Creator"}
//             </span>
//             <span className="text-[8px] font-bold text-emerald-300 bg-black/45 backdrop-blur-md px-1.5 py-0.5 rounded-full shrink-0">
//               {formatAudience(creator.followerCount)}
//             </span>
//           </div>

//           <div>
//             <p className="font-serif italic text-sm leading-tight text-white truncate">
//               {creator.name}
//             </p>
//             <div className="flex items-center justify-between gap-1 mt-0.5">
//               <p className="text-[9px] text-[#ff7aa2] font-semibold truncate">
//                 {formatBaseRate(creator.startingPrice, creator.currency)}
//               </p>
//               {eng && (
//                 <span className="text-[9px] text-white/80 shrink-0">
//                   {eng} ER
//                 </span>
//               )}
//             </div>
//           </div>
//         </div>
//       </Link>
//     </motion.div>
//   );
// }

// // =========================================================
// // MAIN SECTION COMPONENT
// // =========================================================
// export default function CuratedCatalog() {
//   const [creators, setCreators] = useState([]);
//   const [totalCount, setTotalCount] = useState(null);
//   const [loading, setLoading] = useState(true);
//   const [hoveredId, setHoveredId] = useState(null);

//   const angleProgress = useMotionValue(0);

//   useAnimationFrame((_, delta) => {
//     if (hoveredId !== null) return;
//     angleProgress.set(angleProgress.get() + delta * 0.00018);
//   });

//   useEffect(() => {
//     let isMounted = true;
//     const fetchCatalogData = async () => {
//       try {
//         const response = await axiosInstance.get("/homepage/featured");
//         if (isMounted && response.data?.success && response.data?.data) {
//           const data = response.data.data;
//           const list =
//             Array.isArray(data.latestCreators) && data.latestCreators.length > 0
//               ? data.latestCreators
//               : Array.isArray(data.topCreators)
//                 ? data.topCreators
//                 : [];
//           setCreators(list.slice(0, 7));
//           if (typeof data.totalCreatorsCount === "number" && data.totalCreatorsCount > 0) {
//             setTotalCount(data.totalCreatorsCount);
//           }
//         }
//       } catch (err) {
//         console.warn("CuratedCatalog fetch notice:", err?.message);
//       } finally {
//         if (isMounted) setLoading(false);
//       }
//     };

//     fetchCatalogData();
//     return () => {
//       isMounted = false;
//     };
//   }, []);

//   const sectionRef = useRef(null);
//   const { scrollYProgress } = useScroll({
//     target: sectionRef,
//     offset: ["start end", "end start"],
//   });
//   const smoothScroll = useSpring(scrollYProgress, {
//     stiffness: 90,
//     damping: 22,
//     mass: 0.3,
//   });
//   const orbitScrollY = useTransform(smoothScroll, [0, 1], [50, -50]);
//   const orbitScrollScale = useTransform(smoothScroll, [0, 0.5, 1], [0.92, 1.03, 0.96]);
//   const orbitScrollRotateX = useTransform(smoothScroll, [0, 0.5, 1], [10, 0, -10]);

//   const orbitItems =
//     creators.length > 0 && creators.length < 6
//       ? [...creators, ...creators].slice(0, 7)
//       : creators;

//   return (
//     <section
//       ref={sectionRef}
//       className="relative w-full overflow-hidden bg-gradient-to-b from-[#09090d] via-[#111118] to-[#09090d] text-white py-10 sm:py-12 lg:py-14 px-5 sm:px-8 lg:px-14 border-t border-white/10 transition-colors duration-300"
//     >
//       {/* Soft Ambient Glow */}
//       <div className="pointer-events-none absolute right-10 top-1/2 -translate-y-1/2 h-[480px] w-[480px] rounded-full bg-gradient-to-tr from-[#ff4f87]/20 via-[#8b5cf6]/18 to-transparent blur-[120px]" />

//       <div className="relative z-10 mx-auto max-w-[1440px] w-full grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
//         {/* LEFT COLUMN: Editorial Headline, CTA & Inline Metrics (Zero Overlap) */}
//         <ScrollReveal direction="up" className="lg:col-span-5 space-y-6">
//           <span className="inline-flex items-center gap-2 text-[11px] font-bold tracking-[0.2em] uppercase text-[#ff4f87] bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-full">
//             <span className="w-1.5 h-1.5 rounded-full bg-[#ff4f87]" />
//             Featured Creators
//           </span>

//           <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-medium tracking-tight leading-[1.2] text-white font-sans">
//             <span className="bg-gradient-to-r from-[#ff4f87] to-[#8b5cf6] bg-clip-text text-transparent font-semibold">
//               Direct
//             </span>{" "}
//             is a feature. Most campaigns take weeks of DMs. CreatorLink launches in{" "}
//             <span className="bg-gradient-to-r from-[#ff4f87] to-[#8b5cf6] bg-clip-text text-transparent font-semibold italic font-serif">
//               days
//             </span>{" "}
//             — brief, creator, and escrow moving toward your growth.
//           </h2>

//           {/* Stats tucked cleanly under headline so nothing collides */}
//           <div className="flex items-center gap-8 pt-2">
//             <div>
//               <p className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white tabular-nums">
//                 {totalCount ? `${totalCount}+` : "20+"}
//               </p>
//               <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-zinc-400">
//                 Verified Creators
//               </p>
//             </div>
//             <div className="h-10 w-px bg-rose-200 dark:bg-white/15" />
//             <div>
//               <p className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-950 dark:text-white tabular-nums">
//                 4.9
//               </p>
//               <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-zinc-400">
//                 Client Rating
//               </p>
//             </div>
//           </div>

//           <div className="pt-2">
//             <Link
//               href="/creators"
//               className="inline-flex items-center gap-2 rounded-full bg-[#ff4f87] hover:bg-[#ff3878] text-white text-xs sm:text-sm font-semibold px-7 py-3.5 shadow-lg shadow-[#ff4f87]/25 hover:scale-[1.02] transition-all duration-300 cursor-pointer"
//             >
//               <span>
//                 {totalCount
//                   ? `Explore ${totalCount.toLocaleString("en-IN")} Curated Creators`
//                   : "Explore Curated Creators"}
//               </span>
//               <span>→</span>
//             </Link>
//           </div>
//         </ScrollReveal>

//         {/* RIGHT COLUMN: Dedicated Contained 3D Orbit Stage (Desktop) */}
//         <motion.div
//           style={{
//             y: orbitScrollY,
//             scale: orbitScrollScale,
//             rotateX: orbitScrollRotateX,
//             perspective: 1100,
//           }}
//           className="hidden lg:flex lg:col-span-7 relative h-[460px] xl:h-[540px] 2xl:h-[600px] items-center justify-center lg:scale-[0.78] xl:scale-[0.92] 2xl:scale-100 origin-center"
//         >
//           {/* Subtle Concentric Orbit Guide Rings */}
//           <div className="pointer-events-none absolute w-[620px] h-[400px] rounded-full border border-white/10" />
//           <div className="pointer-events-none absolute w-[380px] h-[250px] rounded-full border border-dashed border-white/15" />

//           {/* Center Minimal Brand Pill */}
//           <div className="pointer-events-none absolute z-10 flex flex-col items-center justify-center text-center">
//             <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-rose-500/80 dark:text-rose-400">
//               Live Roster
//             </span>
//           </div>

//           {loading ? (
//             <div className="w-56 h-56 rounded-full border-2 border-dashed border-rose-300/50 animate-spin" />
//           ) : orbitItems.length > 0 ? (
//             <div className="relative w-full h-full">
//               {orbitItems.map((creator, index) => (
//                 <OrbitCreatorCard
//                   key={`${creator.id || index}-${index}`}
//                   creator={creator}
//                   index={index}
//                   total={orbitItems.length}
//                   angleProgress={angleProgress}
//                   isHovered={hoveredId === `${creator.id}-${index}`}
//                   onHover={() => setHoveredId(`${creator.id}-${index}`)}
//                   onLeave={() => setHoveredId(null)}
//                 />
//               ))}
//             </div>
//           ) : null}
//         </motion.div>
//       </div>

//       {/* MOBILE & TABLET HORIZONTAL SWIPE STRIP */}
//       <div className="lg:hidden relative z-20 mt-10 -mx-5 sm:-mx-8 px-5 sm:px-8 flex gap-3.5 overflow-x-auto pb-3 snap-x snap-mandatory">
//         {loading
//           ? [0, 1, 2].map((idx) => (
//             <div
//               key={idx}
//               className="w-[210px] aspect-[16/10] shrink-0 rounded-lg bg-rose-100/60 dark:bg-white/5 border border-rose-200/50 dark:border-white/10 animate-pulse"
//             />
//           ))
//           : creators.slice(0, 6).map((creator, idx) => {
//             const src =
//               creator.displayImage ||
//               creator.profileImage ||
//               creator.portfolio?.coverImage;
//             return (
//               <Link
//                 key={creator.id || idx}
//                 href="/creators"
//                 className="relative w-[210px] aspect-[16/10] shrink-0 snap-start rounded-lg overflow-hidden border border-white/80 dark:border-white/15 bg-white dark:bg-zinc-900 shadow-md"
//               >
//                 {src ? (
//                   <Image
//                     src={src}
//                     alt={creator.name || "Creator"}
//                     fill
//                     sizes="210px"
//                     className="object-cover"
//                   />
//                 ) : (
//                   <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-rose-100 to-violet-100 dark:from-zinc-800 dark:to-zinc-900 text-slate-900 dark:text-white font-bold">
//                     {getInitials(creator.name)}
//                   </div>
//                 )}
//                 <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
//                 <div className="absolute inset-x-0 bottom-0 p-3 text-white">
//                   <p className="font-serif italic text-sm leading-tight truncate">
//                     {creator.name}
//                   </p>
//                   <p className="text-[10px] text-[#ff7aa2] font-semibold truncate mt-0.5">
//                     {formatBaseRate(creator.startingPrice, creator.currency)} •{" "}
//                     {formatAudience(creator.followerCount)}
//                   </p>
//                 </div>
//               </Link>
//             );
//           })}
//       </div>
//     </section>
//   );
// }




"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  motion,
  useAnimationFrame,
  useMotionValue,
  useTransform,
  useScroll,
  useSpring,
  useVelocity,
} from "framer-motion";
import axiosInstance from "@/lib/axios";
import ScrollReveal from "@/components/theme/ScrollReveal";

// =========================================================
// HELPER FORMATTERS
// =========================================================
function getInitials(name) {
  if (!name || typeof name !== "string") return "CR";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatAudience(count) {
  if (count === null || count === undefined || isNaN(count)) return "New";
  const num = Number(count);
  if (num <= 0) return "New";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(num % 1000 === 0 ? 0 : 1).replace(/\.0$/, "")}K`;
  return `${num}`;
}

function formatEngagement(rate) {
  if (rate === null || rate === undefined || isNaN(rate)) return null;
  const num = Number(rate);
  if (num <= 0) return null;
  return `${num.toFixed(1).replace(/\.0$/, "")}%`;
}

function formatBaseRate(amount, currency = "INR") {
  if (amount === null || amount === undefined || isNaN(amount) || Number(amount) <= 0) {
    return "Custom Rate";
  }
  const symbol = currency === "USD" ? "$" : "₹";
  return `From ${symbol}${Number(amount).toLocaleString("en-IN")}`;
}

// =========================================================
// RESPONSIVE ORBIT CONFIGURATION PER SCREEN SIZE
// =========================================================
const ORBIT_CONFIG = {
  mobile: {
    rx: 118,
    ry: 92,
    cardClass: "w-[116px] -ml-[58px] -mt-[36px] rounded-lg",
    sizes: "116px",
    ringOuter: "w-[236px] h-[184px]",
    ringInner: "w-[148px] h-[116px]",
    stageHeight: "h-[285px]",
  },
  tablet: {
    rx: 215,
    ry: 145,
    cardClass: "w-[154px] -ml-[77px] -mt-[48px] rounded-lg",
    sizes: "154px",
    ringOuter: "w-[430px] h-[290px]",
    ringInner: "w-[270px] h-[185px]",
    stageHeight: "h-[395px]",
  },
  laptop: {
    rx: 235,
    ry: 160,
    cardClass: "w-[164px] -ml-[82px] -mt-[51px] rounded-lg",
    sizes: "164px",
    ringOuter: "w-[470px] h-[320px]",
    ringInner: "w-[295px] h-[200px]",
    stageHeight: "h-[450px]",
  },
  desktop: {
    rx: 300,
    ry: 200,
    cardClass: "w-[184px] -ml-[92px] -mt-[58px] rounded-lg",
    sizes: "184px",
    ringOuter: "w-[620px] h-[400px]",
    ringInner: "w-[380px] h-[250px]",
    stageHeight: "h-[540px] 2xl:h-[600px]",
  },
};

// =========================================================
// ORBITING CREATOR CARD (WORKS ON ALL SCREENS)
// =========================================================
function OrbitCreatorCard({
  creator,
  index,
  total,
  angleProgress,
  scrollImpulse,
  cfg,
  isHovered,
  onHover,
  onLeave,
}) {
  const [imageError, setImageError] = useState(false);
  const imageSrc =
    !imageError &&
    (creator.displayImage || creator.profileImage || creator.portfolio?.coverImage);

  const baseAngle = (index / total) * Math.PI * 2;
  const currentAngle = useTransform(angleProgress, (p) => baseAngle + p);

  const x = useTransform([currentAngle, scrollImpulse], ([a, imp]) => {
    const spread = 1 + Math.min(Math.abs(imp) * 0.07, 0.12);
    return Math.cos(a) * cfg.rx * spread;
  });

  const y = useTransform([currentAngle, scrollImpulse], ([a, imp]) => {
    const spread = 1 + Math.min(Math.abs(imp) * 0.05, 0.1);
    const wave = imp * (index % 2 === 0 ? 9 : -9);
    return Math.sin(a) * cfg.ry * spread + wave;
  });

  const scale = useTransform([currentAngle, scrollImpulse], ([a, imp]) => {
    const depth = (Math.sin(a) + 1) / 2;
    const boost = Math.min(Math.abs(imp) * 0.04, 0.08);
    return 0.78 + depth * 0.28 + boost;
  });

  const opacity = useTransform(currentAngle, (a) => {
    const depth = (Math.sin(a) + 1) / 2;
    return 0.45 + depth * 0.55;
  });

  const zIndex = useTransform(currentAngle, (a) => {
    if (isHovered) return 50;
    return Math.round(((Math.sin(a) + 1) / 2) * 30);
  });

  const rotateZ = useTransform([currentAngle, scrollImpulse], ([a, imp]) => {
    return Math.cos(a) * -4 + imp * (index % 2 === 0 ? 2 : -2);
  });

  const eng = formatEngagement(creator.engagementRate);

  return (
    <motion.div
      style={{
        x,
        y,
        scale: isHovered ? 1.12 : scale,
        opacity: isHovered ? 1 : opacity,
        zIndex,
        rotateZ: isHovered ? 0 : rotateZ,
      }}
      onHoverStart={onHover}
      onHoverEnd={onLeave}
      onTouchStart={onHover}
      onTouchEnd={onLeave}
      className={`absolute left-1/2 top-1/2 ${cfg.cardClass} aspect-[16/10] overflow-hidden border border-white/15 bg-zinc-900 shadow-2xl cursor-pointer will-change-transform group`}
    >
      <Link href="/creators" className="block w-full h-full relative">
        {imageSrc ? (
          <Image
            src={imageSrc}
            alt={creator.name || "Creator"}
            fill
            sizes={cfg.sizes}
            className="object-cover group-hover:scale-105 transition-transform duration-500"
            onError={() => setImageError(true)}
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-zinc-800 via-zinc-900 to-rose-950/60 text-white">
            <span className="text-sm sm:text-lg font-bold tracking-wider">
              {getInitials(creator.name)}
            </span>
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />

        <div className="absolute inset-0 p-1.5 sm:p-2.5 flex flex-col justify-between text-white">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[6.5px] sm:text-[8px] font-bold uppercase tracking-wider bg-black/45 backdrop-blur-md px-1.5 py-0.5 rounded-full truncate">
              {creator.category || "Creator"}
            </span>
            <span className="text-[6.5px] sm:text-[8px] font-bold text-emerald-300 bg-black/45 backdrop-blur-md px-1.5 py-0.5 rounded-full shrink-0">
              {formatAudience(creator.followerCount)}
            </span>
          </div>

          <div>
            <p className="font-serif italic text-[11px] sm:text-sm leading-tight text-white truncate">
              {creator.name}
            </p>
            <div className="flex items-center justify-between gap-1 mt-0.5">
              <p className="text-[7.5px] sm:text-[9px] text-[#ff7aa2] font-semibold truncate">
                {formatBaseRate(creator.startingPrice, creator.currency)}
              </p>
              {eng && (
                <span className="hidden sm:inline text-[9px] text-white/80 shrink-0">
                  {eng} ER
                </span>
              )}
            </div>
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

// =========================================================
// MAIN SECTION COMPONENT
// =========================================================
export default function CuratedCatalog() {
  const [creators, setCreators] = useState([]);
  const [totalCount, setTotalCount] = useState(null);
  const [loading, setLoading] = useState(true);
  const [hoveredId, setHoveredId] = useState(null);
  const [tier, setTier] = useState("desktop");

  const sectionRef = useRef(null);
  const angleProgress = useMotionValue(0);

  // Detect exact viewport tier so orbit fits cleanly on mobile, tablet, laptop & desktop
  useEffect(() => {
    const updateTier = () => {
      const w = window.innerWidth;
      if (w < 640) setTier("mobile");
      else if (w < 1024) setTier("tablet");
      else if (w < 1280) setTier("laptop");
      else setTier("desktop");
    };
    updateTier();
    window.addEventListener("resize", updateTier, { passive: true });
    return () => window.removeEventListener("resize", updateTier);
  }, []);

  const cfg = ORBIT_CONFIG[tier] || ORBIT_CONFIG.desktop;

  // Track global scroll velocity so scrolling UP reverses & boosts the orbit
  const { scrollY, scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });

  const scrollVelocity = useVelocity(scrollY);
  const smoothVelocity = useSpring(scrollVelocity, {
    damping: 35,
    stiffness: 180,
    mass: 0.4,
  });

  const scrollImpulse = useTransform(smoothVelocity, [-1800, 0, 1800], [-1.4, 0, 1.4]);

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 22,
    mass: 0.3,
  });

  const orbitScrollY = useTransform(smoothScroll, [0, 1], [40, -40]);
  const orbitScrollScale = useTransform(smoothScroll, [0, 0.5, 1], [0.92, 1.03, 0.95]);
  const orbitScrollRotateX = useTransform(smoothScroll, [0, 0.5, 1], [12, 0, -12]);

  const textScrollY = useTransform(smoothScroll, [0, 0.5, 1], [24, 0, -20]);
  const textOpacity = useTransform(smoothScroll, [0, 0.16, 0.85, 1], [0.45, 1, 1, 0.55]);

  useAnimationFrame((_, delta) => {
    if (hoveredId !== null) return;
    const baseSpeed = 0.00018;
    const velocityBoost = scrollImpulse.get() * 0.00065;
    angleProgress.set(angleProgress.get() + delta * (baseSpeed + velocityBoost));
  });

  useEffect(() => {
    let isMounted = true;
    const fetchCatalogData = async () => {
      try {
        const response = await axiosInstance.get("/homepage/featured");
        if (isMounted && response.data?.success && response.data?.data) {
          const data = response.data.data;
          const list =
            Array.isArray(data.latestCreators) && data.latestCreators.length > 0
              ? data.latestCreators
              : Array.isArray(data.topCreators)
                ? data.topCreators
                : [];
          setCreators(list.slice(0, 7));
          if (typeof data.totalCreatorsCount === "number" && data.totalCreatorsCount > 0) {
            setTotalCount(data.totalCreatorsCount);
          }
        }
      } catch (err) {
        console.warn("CuratedCatalog fetch notice:", err?.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    fetchCatalogData();
    return () => {
      isMounted = false;
    };
  }, []);

  const orbitItems =
    creators.length > 0 && creators.length < 6
      ? [...creators, ...creators].slice(0, 7)
      : creators;

  return (
    <section
      ref={sectionRef}
      className="relative w-full overflow-hidden bg-gradient-to-b from-[#09090d] via-[#111118] to-[#09090d] text-white py-12 sm:py-14 lg:py-16 px-4 sm:px-8 lg:px-14 border-t border-white/10"
    >
      {/* Soft Ambient Glow */}
      <div className="pointer-events-none absolute right-0 lg:right-10 bottom-10 lg:bottom-auto lg:top-1/2 lg:-translate-y-1/2 h-[320px] w-[320px] lg:h-[480px] lg:w-[480px] rounded-full bg-gradient-to-tr from-[#ff4f87]/20 via-[#8b5cf6]/18 to-transparent blur-[110px]" />

      <div className="relative z-10 mx-auto max-w-[1440px] w-full grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-8 items-center">
        {/* LEFT / TOP COLUMN: Editorial Headline, CTA & Inline Metrics */}
        <motion.div
          style={{ y: textScrollY, opacity: textOpacity }}
          className="lg:col-span-5 will-change-transform"
        >
          <ScrollReveal direction="up" className="space-y-5 sm:space-y-6">
            <span className="inline-flex items-center gap-2 text-[10px] sm:text-[11px] font-bold tracking-[0.2em] uppercase text-[#ff4f87] bg-white/5 border border-white/10 px-3.5 py-1.5 rounded-full">
              <span className="w-1.5 h-1.5 rounded-full bg-[#ff4f87]" />
              Featured Creators
            </span>

            <h2 className="text-[26px] sm:text-4xl lg:text-[40px] xl:text-[42px] font-medium tracking-tight leading-[1.2] text-white font-sans">
              <span className="bg-gradient-to-r from-[#ff4f87] to-[#8b5cf6] bg-clip-text text-transparent font-semibold">
                Direct
              </span>{" "}
              is a feature. Most campaigns take weeks of DMs. CreatorLink launches in{" "}
              <span className="bg-gradient-to-r from-[#ff4f87] to-[#8b5cf6] bg-clip-text text-transparent font-semibold italic font-serif">
                days
              </span>{" "}
              — brief, creator, and escrow moving toward your growth.
            </h2>

            <div className="flex items-center gap-7 sm:gap-8 pt-1">
              <div>
                <p className="text-2xl sm:text-4xl font-bold tracking-tight text-white tabular-nums">
                  {totalCount ? `${totalCount}+` : "20+"}
                </p>
                <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                  Verified Creators
                </p>
              </div>
              <div className="h-9 sm:h-10 w-px bg-white/15" />
              <div>
                <p className="text-2xl sm:text-4xl font-bold tracking-tight text-white tabular-nums">
                  4.9
                </p>
                <p className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.16em] text-zinc-400">
                  Client Rating
                </p>
              </div>
            </div>

            <div className="pt-1">
              <Link
                href="/creators"
                className="inline-flex items-center gap-2 rounded-full bg-[#ff4f87] hover:bg-[#ff3878] text-white text-xs sm:text-sm font-semibold px-6 sm:px-7 py-3 sm:py-3.5 shadow-lg shadow-[#ff4f87]/25 hover:scale-[1.02] transition-all duration-300 cursor-pointer"
              >
                <span>
                  {totalCount
                    ? `Explore ${totalCount.toLocaleString("en-IN")} Curated Creators`
                    : "Explore Curated Creators"}
                </span>
                <span>→</span>
              </Link>
            </div>
          </ScrollReveal>
        </motion.div>

        {/* RIGHT / BOTTOM COLUMN: 3D ORBIT RING (NOW VISIBLE ON ALL SCREENS) */}
        <motion.div
          style={{
            y: orbitScrollY,
            scale: orbitScrollScale,
            rotateX: orbitScrollRotateX,
            perspective: 1100,
          }}
          className={`flex lg:col-span-7 relative ${cfg.stageHeight} w-full items-center justify-center origin-center will-change-transform`}
        >
          {/* Subtle Concentric Orbit Guide Rings */}
          <div
            className={`pointer-events-none absolute ${cfg.ringOuter} rounded-full border border-white/10`}
          />
          <div
            className={`pointer-events-none absolute ${cfg.ringInner} rounded-full border border-dashed border-white/15`}
          />

          {/* Center Minimal Brand Pill */}
          <div className="pointer-events-none absolute z-10 flex flex-col items-center justify-center text-center">
            <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-rose-400">
              Live Roster
            </span>
          </div>

          {loading ? (
            <div className="w-36 h-36 sm:w-56 sm:h-56 rounded-full border-2 border-dashed border-rose-300/50 animate-spin" />
          ) : orbitItems.length > 0 ? (
            <div className="relative w-full h-full">
              {orbitItems.map((creator, index) => (
                <OrbitCreatorCard
                  key={`${creator.id || index}-${index}`}
                  creator={creator}
                  index={index}
                  total={orbitItems.length}
                  angleProgress={angleProgress}
                  scrollImpulse={scrollImpulse}
                  cfg={cfg}
                  isHovered={hoveredId === `${creator.id}-${index}`}
                  onHover={() => setHoveredId(`${creator.id}-${index}`)}
                  onLeave={() => setHoveredId(null)}
                />
              ))}
            </div>
          ) : null}
        </motion.div>
      </div>
    </section>
  );
}