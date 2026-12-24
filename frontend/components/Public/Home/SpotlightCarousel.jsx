"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, useScroll, useTransform, useSpring } from "framer-motion";
import axiosInstance from "@/lib/axios";
import ScrollReveal from "@/components/theme/ScrollReveal";

function getInitials(name) {
  if (!name || typeof name !== "string") return "CL";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatAmount(amount, currency = "INR") {
  if (amount === null || amount === undefined || isNaN(amount) || Number(amount) <= 0) {
    return "Amount not disclosed";
  }
  const symbol = currency === "USD" ? "$" : "₹";
  return `${symbol}${Number(amount).toLocaleString("en-IN")}`;
}

function StatusBadge({ status }) {
  const norm = (status || "accepted").toLowerCase();
  if (norm === "completed") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
        Completed
      </span>
    );
  }
  if (norm === "in_progress") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-blue-600 dark:text-blue-400 border border-blue-500/20">
        <span className="h-1.5 w-1.5 rounded-full bg-blue-500 animate-pulse" />
        In Progress
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary/10 px-2.5 py-0.5 text-[11px] font-semibold text-secondary-dark dark:text-secondary border border-secondary/20">
      <span className="h-1.5 w-1.5 rounded-full bg-secondary animate-pulse" />
      Active Collaboration
    </span>
  );
}

function EntityAvatar({ image, name, size = "md", isBrand = false }) {
  const sizeClasses = {
    sm: "h-9 w-9 text-xs",
    md: "h-12 w-12 text-sm",
    lg: "h-16 w-16 sm:h-20 sm:w-20 text-base sm:text-lg"
  };

  const rounded = isBrand ? "rounded-2xl" : "rounded-full";

  if (image) {
    return (
      <div className={`relative ${sizeClasses[size]} ${rounded} overflow-hidden shrink-0 border border-border-theme bg-surface-muted shadow-xs`}>
        <Image
          src={image}
          alt={name || "Entity"}
          fill
          className="h-full w-full object-cover"
          sizes="120px"
        />
      </div>
    );
  }

  return (
    <div
      className={`flex ${sizeClasses[size]} ${rounded} shrink-0 items-center justify-center font-bold border border-secondary/30 shadow-xs select-none ${isBrand
        ? "bg-primary/10 text-primary dark:bg-white/10 dark:text-white"
        : "bg-secondary/15 text-secondary-dark dark:text-secondary"
        }`}
    >
      {getInitials(name)}
    </div>
  );
}

export default function SpotlightCarousel() {
  const [collabData, setCollabData] = useState({
    latestCollaboration: null,
    relatedCollaborations: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let isMounted = true;
    const fetchCollaborations = async () => {
      try {
        const response = await axiosInstance.get("/homepage/featured");
        if (isMounted && response.data?.success && response.data?.data) {
          setCollabData({
            latestCollaboration: response.data.data.latestCollaboration || null,
            relatedCollaborations: response.data.data.relatedCollaborations || []
          });
        }
      } catch (err) {
        console.warn("Featured collaborations notice:", err?.message);
      } finally {
        if (isMounted) setLoading(false);
      }
    };
    fetchCollaborations();
    return () => {
      isMounted = false;
    };
  }, []);

  const latest = collabData.latestCollaboration;
  const related = collabData.relatedCollaborations || [];

  const sectionRef = useRef(null);
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ["start end", "end start"],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 24,
    mass: 0.3,
  });
  const headerY = useTransform(smoothScroll, [0, 0.5, 1], [20, 0, -16]);
  const cardY = useTransform(smoothScroll, [0, 0.5, 1], [32, 0, -24]);
  const cardScale = useTransform(smoothScroll, [0, 0.5, 1], [0.96, 1.01, 0.98]);

  return (
<section
  ref={sectionRef}
  data-theme="light"
  className="relative w-full bg-white text-slate-900 py-16 sm:py-20 lg:py-24 px-5 sm:px-8 lg:px-14"
>      {/* Ambient background aura */}
      <div className="pointer-events-none absolute left-1/2 top-1/4 -translate-x-1/2 h-[350px] w-[600px] rounded-full bg-secondary/[0.035] dark:bg-secondary/[0.02] blur-[140px]" />

      <div className="mx-auto max-w-none relative z-10">
        {/* =========================================================
            SECTION HEADER
        ========================================================= */}
        <motion.div style={{ y: headerY }}>
        <ScrollReveal direction="up" className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10 w-full">
          <div>
            <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-secondary block mb-2 font-sans">
              BRAND ↔ CREATOR SHOWCASE
            </span>
            <h2 className="text-2xl sm:text-3xl md:text-4xl font-serif font-medium tracking-tight text-foreground leading-[1.15]">
              Real Collaborations. Real Results.
            </h2>
            <p className="text-xs sm:text-sm text-text-secondary mt-1.5 max-w-xl">
              Discover verified collaborations between leading brands and creators managed seamlessly on CreatorLink.
            </p>
          </div>

          <Link
            href="/how-it-works"
            className="group inline-flex items-center justify-between gap-4 w-full sm:w-[260px] md:w-[280px] h-[48px] px-5 rounded-full border border-secondary/40 dark:border-secondary/50 bg-surface text-foreground shadow-[0_0_20px_rgba(255,79,135,0.12)] hover:border-secondary hover:shadow-[0_0_25px_rgba(255,79,135,0.25)] transition-all duration-300 shrink-0 self-start md:self-auto"
          >
            <span className="text-xs sm:text-sm font-semibold whitespace-nowrap">Explore Collaborations</span>
            <svg
              className="w-4 h-4 text-secondary group-hover:translate-x-1 transition-transform duration-300 shrink-0"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 5l7 7m0 0l-7 7m7-7H3" />
            </svg>
          </Link>
        </ScrollReveal>
        </motion.div>
        <motion.div style={{ y: cardY, scale: cardScale }}>

        {/* =========================================================
            EMPTY STATE IF NO COLLABORATIONS IN DATABASE
        ========================================================= */}
        {!loading && !latest && related.length === 0 && (
          <ScrollReveal direction="up">
            <div className="rounded-3xl border border-dashed border-border-theme bg-surface/60 p-10 sm:p-14 text-center max-w-2xl mx-auto my-8">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary/10 text-secondary-dark">
                <svg className="h-7 w-7" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
                </svg>
              </div>
              <h3 className="text-base sm:text-lg font-serif font-bold text-foreground">
                No Public Collaborations Available Yet
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-text-secondary max-w-md mx-auto">
                Verified collaborations between brands and creators will automatically appear here once campaign agreements are accepted.
              </p>
            </div>
          </ScrollReveal>
        )}

        {/* =========================================================
            1. MAIN LATEST COLLABORATION (PROMINENT HERO SHOWCASE)
        ========================================================= */}
        {latest && (
          <ScrollReveal direction="up" delay={100} className="mb-12 md:mb-16">
            <div className="relative overflow-hidden rounded-[28px] sm:rounded-[36px] border border-border-theme bg-surface shadow-[0_15px_45px_rgba(0,0,0,0.06)] dark:shadow-[0_20px_50px_rgba(0,0,0,0.25)] p-5 sm:p-8 lg:p-10 transition-all duration-300">
              {/* Subtle top ambient glow inside card */}
              <div className="pointer-events-none absolute -right-20 -top-20 h-[220px] w-[220px] rounded-full bg-secondary/10 blur-[80px]" />
              <div className="pointer-events-none absolute -left-20 -bottom-20 h-[220px] w-[220px] rounded-full bg-secondary/10 blur-[80px]" />

              {/* CARD TOP META BAR */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 pb-6 border-b border-border-theme">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-white text-[11px] font-bold shadow-xs">
                    ✦
                  </span>
                  <span className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-secondary-dark dark:text-secondary font-sans">
                    LATEST VERIFIED COLLABORATION
                  </span>
                </div>

                <div className="flex items-center gap-3">
                  <StatusBadge status={latest.status} />
                  {latest.createdAt && (
                    <span className="hidden sm:inline text-[11px] text-text-secondary">
                      {new Date(latest.createdAt).toLocaleDateString("en-IN", {
                        month: "short",
                        day: "numeric",
                        year: "numeric"
                      })}
                    </span>
                  )}
                </div>
              </div>

              {/* BRAND ↔ CREATOR INTERACTION ROW */}
              <div className="relative z-10 mt-7 sm:mt-9 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
                {/* ----------------- LEFT: BRAND CARD ----------------- */}
                <div className="lg:col-span-4 flex items-center gap-4 sm:gap-5 rounded-2xl border border-border-theme/80 bg-background/60 p-4 sm:p-5 shadow-xs">
                  <EntityAvatar
                    image={latest.brand?.logo}
                    name={latest.brand?.name}
                    size="lg"
                    isBrand={true}
                  />

                  <div className="min-w-0 flex-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block">
                      BRAND PARTNER
                    </span>
                    <h3 className="truncate text-base sm:text-lg font-bold text-foreground font-serif mt-0.5">
                      {latest.brand?.name || "Brand Partner"}
                    </h3>
                    {latest.brand?.category && (
                      <span className="mt-1 inline-block rounded-full bg-secondary/10 px-2.5 py-0.5 text-[10.5px] font-semibold text-secondary-dark dark:text-secondary">
                        {latest.brand.category}
                      </span>
                    )}
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-medium mt-1.5 flex items-center gap-1">
                      <span>✓</span> Verified Brand
                    </p>
                  </div>
                </div>

                {/* ----------------- CENTER: COLLABORATION BRIDGE ----------------- */}
                <div className="lg:col-span-4 flex flex-col items-center text-center px-2 py-3 lg:py-0">
                  {/* Connecting Arrow graphic on Desktop */}
                  <div className="w-full hidden lg:flex items-center justify-center gap-2 mb-3">
                    <div className="h-[2px] flex-1 bg-gradient-to-r from-border-theme via-secondary/50 to-secondary" />
                    <div className="flex h-8 w-8 items-center justify-center rounded-full bg-secondary text-white text-xs font-bold shadow-xs">
                      ↔
                    </div>
                    <div className="h-[2px] flex-1 bg-gradient-to-r from-secondary via-secondary/50 to-border-theme" />
                  </div>

                  {/* Campaign Title */}
                  <h4 className="text-base sm:text-lg font-serif font-bold text-foreground max-w-sm leading-snug">
                    {latest.title}
                  </h4>

                  {/* Deal Amount */}
                  <div className="mt-2.5">
                    {latest.amount ? (
                      <div className="inline-flex items-baseline gap-1.5 rounded-full bg-secondary/10 px-3.5 py-1 border border-secondary/25">
                        <span className="text-[10.5px] uppercase tracking-wider text-text-secondary font-medium">
                          Deal Value:
                        </span>
                        <span className="text-sm sm:text-base font-bold text-secondary-dark dark:text-secondary">
                          {formatAmount(latest.amount, latest.currency)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-xs text-text-secondary font-medium italic">
                        Amount not disclosed
                      </span>
                    )}
                  </div>

                  {/* Deliverables badges */}
                  {Array.isArray(latest.deliverables) && latest.deliverables.length > 0 && (
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-1.5 max-w-xs">
                      {latest.deliverables.map((deliv, idx) => (
                        <span
                          key={idx}
                          className="rounded-lg bg-surface-muted border border-border-theme px-2 py-0.5 text-[10px] font-medium text-text-secondary"
                        >
                          {deliv}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* ----------------- RIGHT: CREATOR CARD ----------------- */}
                <div className="lg:col-span-4 flex items-center justify-between sm:justify-start lg:justify-end gap-4 sm:gap-5 rounded-2xl border border-border-theme/80 bg-background/60 p-4 sm:p-5 shadow-xs">
                  <div className="min-w-0 flex-1 text-left sm:text-left lg:text-right">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-text-secondary block">
                      CREATOR PARTNER
                    </span>
                    <h3 className="truncate text-base sm:text-lg font-bold text-foreground font-serif mt-0.5">
                      {latest.creator?.name || "Creator"}
                    </h3>
                    <p className="truncate text-xs text-text-secondary mt-0.5 font-medium">
                      {latest.creator?.handle}
                    </p>
                    <div className="mt-1 flex flex-wrap items-center gap-1 sm:justify-start lg:justify-end">
                      <span className="rounded-full bg-secondary/10 px-2 py-0.5 text-[10px] font-semibold text-secondary-dark dark:text-secondary">
                        {latest.creator?.category || "Creator"}
                      </span>
                    </div>
                  </div>

                  <EntityAvatar
                    image={latest.creator?.profileImage}
                    name={latest.creator?.name}
                    size="lg"
                    isBrand={false}
                  />
                </div>
              </div>
            </div>
          </ScrollReveal>
        )}
        </motion.div>

      </div>
    </section>
  );
}
