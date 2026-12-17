"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  animate,
  motion,
  useAnimationFrame,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";

const COLLAB_CARDS = [
  {
    id: 1,
    brand: "boAt Audio",
    creator: "Ananya Verma",
    category: "Tech & Audio",
    deal: "₹45,000",
    image:
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#111111] to-[#27272a]",
  },
  {
    id: 2,
    brand: "Nykaa Beauty",
    creator: "Riya Sharma",
    category: "Skincare & Glow",
    deal: "₹80,000",
    image:
      "https://images.unsplash.com/photo-1596462502278-27bfdc403348?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#831843] to-[#be185d]",
  },
  {
    id: 3,
    brand: "Mamaearth",
    creator: "Kabir Mehta",
    category: "Lifestyle Reel",
    deal: "₹35,000",
    image:
      "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#1e3a8a] to-[#1d4ed8]",
  },
  {
    id: 4,
    brand: "Noise Fit",
    creator: "Priya Nair",
    category: "Smartwatch Launch",
    deal: "₹50,000",
    image:
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#18181b] to-[#4c1d95]",
  },
  {
    id: 5,
    brand: "Sugar Cosmetics",
    creator: "Meera Kapoor",
    category: "Festive Campaign",
    deal: "₹60,000",
    image:
      "https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#9d174d] to-[#db2777]",
  },
  {
    id: 6,
    brand: "Lenskart",
    creator: "Aarav Joshi",
    category: "Eyewear Lookbook",
    deal: "₹40,000",
    image:
      "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#0f172a] to-[#334155]",
  },
  {
    id: 7,
    brand: "Minimalist",
    creator: "Sneha Rao",
    category: "Clinical Skincare",
    deal: "₹55,000",
    image:
      "https://images.unsplash.com/photo-1616683693504-3ea7e9ad6fec?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#1f2937] to-[#111827]",
  },
  {
    id: 8,
    brand: "Zomato Live",
    creator: "Rohan Das",
    category: "Food & Culture",
    deal: "₹70,000",
    image:
      "https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#7f1d1d] to-[#dc2626]",
  },
  {
    id: 9,
    brand: "Plum Goodness",
    creator: "Tara Singh",
    category: "Clean Beauty",
    deal: "₹48,000",
    image:
      "https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#581c87] to-[#9333ea]",
  },
  {
    id: 10,
    brand: "Nothing Tech",
    creator: "Devansh Shah",
    category: "Gadget Review",
    deal: "₹65,000",
    image:
      "https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=600&q=80",
    accent: "from-[#09090b] to-[#27272a]",
  },
];

// Responsive curve & card configuration per viewport tier
const VIEWPORT_CONFIG = {
  mobile: {
    spreadVw: 255,
    slopeY: 32,
    waveY: 8,
    rotY: -12,
    rotZBase: -3,
    rotZCos: 2,
    introScalePeak: 1.55,
    introDropY: 95,
    cardClass: "w-[126px] -ml-[63px] -mt-[39px] rounded-lg",
    sizes: "126px",
  },
  tablet: {
    spreadVw: 180,
    slopeY: 60,
    waveY: 13,
    rotY: -18,
    rotZBase: -4,
    rotZCos: 2.5,
    introScalePeak: 1.8,
    introDropY: 140,
    cardClass: "w-[176px] -ml-[88px] -mt-[55px] rounded-xl",
    sizes: "176px",
  },
  desktop: {
    spreadVw: 145,
    slopeY: 90,
    waveY: 18,
    rotY: -26,
    rotZBase: -4.5,
    rotZCos: 3,
    introScalePeak: 2.05,
    introDropY: 170,
    cardClass:
      "w-[216px] xl:w-[240px] -ml-[108px] xl:-ml-[120px] -mt-[67.5px] xl:-mt-[75px] rounded-xl",
    sizes: "(max-width: 1280px) 216px, 240px",
  },
};

function RibbonCard({
  card,
  index,
  total,
  progress,
  scrollImpulse,
  intro,
  viewport,
  isHovered,
  onHoverStart,
  onHoverEnd,
}) {
  const cfg = VIEWPORT_CONFIG[viewport] || VIEWPORT_CONFIG.desktop;

  const t = useTransform(progress, (p) => {
    const raw = (p + index / total) % 1;
    return raw < 0 ? raw + 1 : raw;
  });

  const x = useTransform(t, (v) => {
    const vwOffset = (v - 0.5) * cfg.spreadVw;
    return `${vwOffset}vw`;
  });

  // Alternating lift on scroll + dramatic curved fly-by path during starting intro
  const dir = index % 2 === 0 ? 1 : -1;
  const y = useTransform([t, scrollImpulse, intro], ([v, imp, iProg]) => {
    const gentleSlope = (0.5 - v) * cfg.slopeY;
    const sWave = Math.sin(v * Math.PI * 2) * cfg.waveY;
    const scrollRipple = imp * 26 * dir;

    // Intro arc: starts sweeping up from lower center, arches cleanly to top strip
    const arcBoost = Math.pow(1 - iProg, 1.5) * cfg.introDropY;
    const introCurve = Math.sin(v * Math.PI) * -45 * (1 - iProg);

    return gentleSlope + sWave + scrollRipple + arcBoost + introCurve;
  });

  const scale = useTransform([t, scrollImpulse, intro], ([v, imp, iProg]) => {
    const distFromCenter = Math.abs(v - 0.5);
    const centerBoost = Math.max(0, 1 - distFromCenter * 2.5);
    const pulse = Math.min(Math.abs(imp) * 0.08, 0.12);

    // Zoom-in fly-by multiplier at the start (peaks ~0.35 of intro, then settles to 1)
    const flyBy = Math.sin(Math.min(iProg, 1) * Math.PI) * (cfg.introScalePeak - 1);
    const introMult = 1 + flyBy * (0.65 + centerBoost * 0.35);

    return (0.92 + centerBoost * 0.15 + pulse) * introMult;
  });

  const rotateY = useTransform([t, scrollImpulse, intro], ([v, imp, iProg]) => {
    const introTilt = (1 - iProg) * (v - 0.5) * -18;
    return (v - 0.5) * cfg.rotY + imp * 10 + introTilt;
  });

  const rotateZ = useTransform([t, scrollImpulse, intro], ([v, imp, iProg]) => {
    const introTwist = (1 - iProg) * (v - 0.5) * 10;
    return (
      cfg.rotZBase +
      Math.cos(v * Math.PI * 2) * cfg.rotZCos +
      imp * 4.5 * dir +
      introTwist
    );
  });

  const opacity = useTransform(t, [0, 0.06, 0.94, 1], [0, 1, 1, 0]);

  return (
    <motion.div
      style={{
        x,
        y,
        scale: isHovered ? 1.12 : scale,
        rotateY: isHovered ? 0 : rotateY,
        rotateZ: isHovered ? 0 : rotateZ,
        zIndex: isHovered ? 40 : 10,
        opacity,
      }}
      onHoverStart={onHoverStart}
      onHoverEnd={onHoverEnd}
      onTouchStart={onHoverStart}
      onTouchEnd={onHoverEnd}
      className={`absolute left-1/2 top-1/2 ${cfg.cardClass} aspect-[16/10] overflow-hidden shadow-xl border border-white/75 dark:border-white/20 bg-gradient-to-br ${card.accent} cursor-pointer will-change-transform`}
    >
      <Image
        src={card.image}
        alt={`${card.brand} x ${card.creator}`}
        fill
        sizes={cfg.sizes}
        className="object-cover opacity-90 transition-transform duration-500 hover:scale-105"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />

      <div className="absolute inset-x-0 bottom-0 p-2 sm:p-2.5 lg:p-3 flex items-end justify-between text-white">
        <div className="min-w-0">
          <p className="text-[7px] sm:text-[9px] lg:text-[10px] font-bold uppercase tracking-wider text-rose-300 truncate">
            {card.category}
          </p>
          <p className="text-[10px] sm:text-xs lg:text-sm font-bold leading-tight truncate">
            {card.brand} × {card.creator.split(" ")[0]}
          </p>
        </div>
        <span className="text-[9px] sm:text-[10px] lg:text-xs font-extrabold text-emerald-300 shrink-0 ml-1 tabular-nums">
          {card.deal}
        </span>
      </div>
    </motion.div>
  );
}

export default function Hero() {
  const sectionRef = useRef(null);
  const [hoveredId, setHoveredId] = useState(null);
  const [viewport, setViewport] = useState("desktop");

  // One-time starting intro timeline (0 = cinematic zoom fly-by, 1 = settled top ribbon)
  const intro = useMotionValue(0);

  // Scroll-linked progress for the Hero section
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start start", "end start"],
  });

  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 90,
    damping: 22,
    mass: 0.3,
  });

  // Scroll impulse (-1 on fast scroll up, +1 on fast scroll down) springs back to 0
  const rawImpulse = useMotionValue(0);
  const scrollImpulse = useSpring(rawImpulse, {
    stiffness: 180,
    damping: 18,
    mass: 0.4,
  });

  // Scroll transforms for Ribbon track
  const ribbonScrollY = useTransform(smoothScroll, [0, 1], [0, -70]);
  const ribbonScrollScale = useTransform(smoothScroll, [0, 1], [1, 1.07]);
  const ribbonScrollRotateX = useTransform(smoothScroll, [0, 1], [0, 10]);
  const ribbonScrollOpacity = useTransform(smoothScroll, [0, 0.8, 1], [1, 0.92, 0.35]);

  const indicatorOpacity = useTransform(smoothScroll, [0, 0.18], [1, 0]);
  const indicatorY = useTransform(smoothScroll, [0, 0.18], [0, 16]);

  const progress = useMotionValue(0.0);
  const smoothProgress = useSpring(progress, { stiffness: 65, damping: 20 });

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const stageRotateX = useSpring(useTransform(mouseY, [-0.5, 0.5], [5, -5]), {
    stiffness: 100,
    damping: 25,
  });
  const stageRotateY = useSpring(useTransform(mouseX, [-0.5, 0.5], [-6, 6]), {
    stiffness: 100,
    damping: 25,
  });

  const combinedRotateX = useTransform(
    [stageRotateX, ribbonScrollRotateX],
    ([mouse, scroll]) => mouse + scroll
  );

  // Trigger the starting cinematic fly-by intro on mount
  useEffect(() => {
    const controls = animate(intro, 1, {
      duration: 3.1,
      ease: [0.22, 1, 0.36, 1],
    });
    return () => controls.stop();
  }, [intro]);

  useEffect(() => {
    const updateViewport = () => {
      const w = window.innerWidth;
      if (w < 640) setViewport("mobile");
      else if (w < 1024) setViewport("tablet");
      else setViewport("desktop");
    };
    updateViewport();
    window.addEventListener("resize", updateViewport, { passive: true });
    return () => window.removeEventListener("resize", updateViewport);
  }, []);

  useAnimationFrame((_, delta) => {
    if (hoveredId !== null) return;
    // Fast dramatic sweep during intro, then smoothly settles to normal slow drift
    const iVal = intro.get();
    const speed = 0.000032 + Math.pow(1 - iVal, 1.8) * 0.00024;
    progress.set(progress.get() + delta * speed);
  });

  const handleMouseMove = (e) => {
    if (viewport !== "desktop") return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  // Bidirectional scroll up & down animation for the ribbon
  useEffect(() => {
    let lastScrollY = window.scrollY;
    let resetTimer = null;

    const onScroll = () => {
      const currentY = window.scrollY;
      const diff = currentY - lastScrollY;
      lastScrollY = currentY;

      progress.set(progress.get() + diff * 0.0011);

      const clamped = Math.max(-1.2, Math.min(1.2, diff * 0.04));
      rawImpulse.set(clamped);

      if (resetTimer) clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        rawImpulse.set(0);
      }, 120);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (resetTimer) clearTimeout(resetTimer);
    };
  }, [progress, rawImpulse]);

  return (
    <section
      ref={sectionRef}
      data-theme="light"
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      className="relative w-full overflow-x-hidden overflow-y-hidden bg-transparent pt-20 sm:pt-24 lg:pt-28 pb-4 sm:pb-6 flex flex-col items-center transition-colors duration-300"
    >
      <style>{`
        .text-gradient-rose {
          background: linear-gradient(135deg, #ff4f87 0%, #8b5cf6 100%);
          -webkit-background-clip: text;
          background-clip: text;
          -webkit-text-fill-color: transparent;
        }
      `}</style>

      {/* ================================================================= */}
      {/* 1. DEDICATED TOP 3D RIBBON TRACK (CINEMATIC INTRO + SCROLL RIPPLE)*/}
      {/* ================================================================= */}
      <motion.div
        style={{
          perspective: 1200,
          y: ribbonScrollY,
          scale: ribbonScrollScale,
          opacity: ribbonScrollOpacity,
          rotateX: viewport === "desktop" ? combinedRotateX : ribbonScrollRotateX,
          rotateY: viewport === "desktop" ? stageRotateY : 0,
          transformStyle: "preserve-3d",
        }}
        className="relative w-full h-[145px] min-[400px]:h-[165px] sm:h-[205px] lg:h-[245px] xl:h-[265px] flex items-center justify-center z-20 shrink-0 will-change-transform"
      >
        {COLLAB_CARDS.map((card, index) => (
          <RibbonCard
            key={card.id}
            card={card}
            index={index}
            total={COLLAB_CARDS.length}
            progress={smoothProgress}
            scrollImpulse={scrollImpulse}
            intro={intro}
            viewport={viewport}
            isHovered={hoveredId === card.id}
            onHoverStart={() => setHoveredId(card.id)}
            onHoverEnd={() => setHoveredId(null)}
          />
        ))}
      </motion.div>

      {/* ================================================================= */}
      {/* 2. BOTTOM SCROLL INDICATOR (FADES ON SCROLL)                      */}
      {/* ================================================================= */}
      <motion.div
        style={{ opacity: indicatorOpacity, y: indicatorY }}
        className="pt-4 sm:pt-6 flex justify-center z-20 pointer-events-none"
      >
        <div className="inline-flex items-center gap-2 text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400 dark:text-slate-500">
          <span className="w-3.5 h-5 rounded-full border border-slate-400/60 flex items-start justify-center p-1">
            <span className="w-0.5 h-1.5 rounded-full bg-rose-500 animate-bounce" />
          </span>
          <span>Scroll to Explore</span>
        </div>
      </motion.div>
    </section>
  );
}