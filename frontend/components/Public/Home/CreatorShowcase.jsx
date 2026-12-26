"use client";

import Link from "next/link";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import axiosInstance from "@/lib/axios";
import ScrollReveal from "@/components/theme/ScrollReveal";

function getInitials(name) {
  if (!name || typeof name !== "string") return "CR";
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatFollowers(count) {
  if (count === null || count === undefined || isNaN(count)) return "Not added";
  const num = Number(count);
  if (num <= 0) return "Not added";
  if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1_000) return `${(num / 1_000).toFixed(num % 1000 === 0 ? 0 : 1).replace(/\.0$/, "")}K`;
  return `${num}`;
}

function formatEngagement(rate) {
  if (rate === null || rate === undefined || isNaN(rate)) return "Not added";
  const num = Number(rate);
  if (num <= 0) return "Not added";
  return `${num.toFixed(1).replace(/\.0$/, "")}% Eng`;
}

function formatPrice(amount, currency = "INR") {
  if (amount === null || amount === undefined || isNaN(amount) || Number(amount) <= 0) {
    return "Price on request";
  }
  const num = Number(amount);
  const symbol = currency === "USD" ? "$" : "₹";
  return `${symbol}${num.toLocaleString("en-IN")}`;
}

function CardMedia({ image, name, category, className = "h-full w-full" }) {
  if (image) {
    return (
      <Image
        src={image}
        alt={`${name} creator`}
        fill
        className="h-full w-full object-cover transition-transform duration-700 hover:scale-105"
        sizes="50vw"
      />
    );
  }

  return (
    <div className={`flex flex-col items-center justify-center p-4 text-center bg-gradient-to-br from-surface-muted via-surface to-secondary/10 ${className}`}>
      <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-full bg-secondary/15 border border-secondary/30 text-secondary-dark text-lg font-bold shadow-xs">
        {getInitials(name)}
      </div>
      <p className="max-w-[180px] truncate text-xs font-semibold text-primary">
        {name}
      </p>
      <p className="mt-0.5 text-[10px] text-text-secondary">
        {category || "Content Creator"}
      </p>
    </div>
  );
}

function MobileAvatar({ profileImage, portfolioCover, name }) {
  const imageSrc = profileImage || portfolioCover;
  if (imageSrc) {
    return (
      <Image
        src={imageSrc}
        alt={`${name} creator`}
        fill
        className="h-full w-full object-cover"
        sizes="(max-width: 640px) 56px, 64px"
      />
    );
  }

  return (
    <div className="flex h-full w-full items-center justify-center bg-secondary/10 text-secondary-dark font-bold text-xs sm:text-sm select-none">
      {getInitials(name)}
    </div>
  );
}

const EMPTY_CREATOR = {
  name: "Creator",
  handle: "@creator",
  category: "Content Creator",
  profileImage: null,
  displayImage: null,
  followerCount: null,
  engagementRate: null,
  startingPrice: null,
  currency: "INR",
  portfolio: null,
  isDemo: false
};

export default function CreatorShowcase({ data } = {}) {
  const [featuredData, setFeaturedData] = useState({
    topCreators: [],
    latestCollaboration: null
  });

  useEffect(() => {
    let isMounted = true;
    const fetchFeatured = async () => {
      try {
        const response = await axiosInstance.get("/homepage/featured");
        if (isMounted && response.data?.success && response.data?.data) {
          setFeaturedData(response.data.data);
        }
      } catch (err) {
        console.warn("Featured homepage fetch notice:", err?.message);
      }
    };
    fetchFeatured();
    return () => {
      isMounted = false;
    };
  }, []);

  const getCreator = (index) => {
    const c = featuredData.topCreators?.[index];
    if (!c) return EMPTY_CREATOR;
    const name =
      c.name && typeof c.name === "string" && c.name.trim() && c.name.trim().toLowerCase() !== "creator"
        ? c.name.trim()
        : (c.user?.name || "Creator");
    const rawHandle = c.handle && typeof c.handle === "string" ? c.handle.trim() : "";
    const isNikeHandle = rawHandle.toLowerCase() === "@nike" || rawHandle.toLowerCase() === "nike";
    const derivedHandle = `@${name.toLowerCase().replace(/[^a-z0-9]/g, "")}`;
    const handle = rawHandle && !isNikeHandle ? rawHandle : derivedHandle;

    return {
      ...EMPTY_CREATOR,
      ...c,
      name,
      handle,
      category: c.category || "Content Creator",
      profileImage: c.profileImage || null,
      displayImage: c.displayImage || c.profileImage || c.portfolio?.coverImage || null,
      followerCount:
        typeof c.followerCount === "number" && !isNaN(c.followerCount) && c.followerCount > 0
          ? c.followerCount
          : null,
      engagementRate:
        typeof c.engagementRate === "number" && !isNaN(c.engagementRate) && c.engagementRate > 0
          ? c.engagementRate
          : null,
      startingPrice:
        typeof c.startingPrice === "number" && !isNaN(c.startingPrice) && c.startingPrice > 0
          ? c.startingPrice
          : null,
      currency: c.currency || "INR",
      isDemo: Boolean(c.isDemo)
    };
  };

  const creator0 = getCreator(0);
  const creator1 = getCreator(1);
  const creator2 = getCreator(2);
  const creator3 = getCreator(3);

  const latestCollab = featuredData.latestCollaboration;
  const recentCollabs = [
    latestCollab,
    ...(Array.isArray(featuredData.relatedCollaborations) ? featuredData.relatedCollaborations : []),
  ].filter(Boolean);

  const getRecentBrand = (idx, fallbackCreator) => {
    const collab = recentCollabs[idx];
    if (collab?.brand?.name) {
      return {
        name: collab.brand.name,
        handle: collab.title || "Brand Partner",
        category: collab.category || "Recent Collab",
        displayImage: collab.brand.logo || collab.brand.profileImage || collab.coverImage || fallbackCreator.displayImage,
        isDemo: false,
      };
    }
    return fallbackCreator;
  };

  const getRecentCreator = (idx, fallbackCreator) => {
    const collab = recentCollabs[idx];
    if (collab?.creator?.name) {
      return {
        ...fallbackCreator,
        name: collab.creator.name,
        handle: collab.creator.handle || fallbackCreator.handle,
        category: collab.category || collab.creator.category || fallbackCreator.category,
        displayImage: collab.creator.profileImage || collab.coverImage || fallbackCreator.displayImage,
        isDemo: false,
      };
    }
    return fallbackCreator;
  };

  const leftCreatorTop = getRecentCreator(0, creator0);
  const leftCreatorBottom = getRecentCreator(1, creator2);
  const rightBrandTop = getRecentBrand(0, creator1);
  const rightBrandBottom = getRecentBrand(1, creator3);

  return (
    <section
      data-theme="light"
      className="
        relative
        overflow-hidden
        bg-transparent
        px-3.5
        pb-4
        pt-4
        text-foreground

        min-[380px]:px-5

        sm:px-6

        lg:px-10
        lg:pt-5
      "
    >
      <style>{`
        .creator-float-slow {
          animation: creatorFloat 6s ease-in-out infinite;
        }

        .creator-line-top {
          stroke-dashoffset: 0;
          animation: dashMoveLeftToRight 1s linear infinite;
        }

        .creator-line-bottom {
          stroke-dashoffset: 0;
          animation: dashMoveRightToLeft 1s linear infinite;
        }

        @keyframes dashMoveLeftToRight {
          to {
            stroke-dashoffset: -32;
          }
        }

        @keyframes dashMoveRightToLeft {
          to {
            stroke-dashoffset: 32;
          }
        }
      `}</style>

      {/* =====================================================
          MOBILE / TABLET SHOWCASE
          Below 1024px
      ===================================================== */}

      {/* =====================================================
          SECTION HEADLINE & CTAS
      ===================================================== */}
      <ScrollReveal direction="up" delay={100} className="relative z-20 text-center max-w-4xl mx-auto px-4 mb-6 sm:mb-8">
        <h2 className="font-serif font-semibold text-3xl sm:text-5xl lg:text-[54px] leading-[1.08] tracking-tight text-slate-950 dark:text-white">
          {data?.titlePrefix || "Where Brands &"}{" "}
          <span className="italic bg-gradient-to-r from-[#ff4f87] to-[#8b5cf6] bg-clip-text text-transparent pr-1">
            {data?.titleHighlight || "Creators"}
          </span>
          <br />
          {data?.titleSuffix || "Build Powerful Collaborations."}
        </h2>

        <div className="mt-5 sm:mt-6 flex flex-wrap items-center justify-center gap-3">
          <Link
            href={data?.primaryCtaLink || "/creators"}
            className="group relative overflow-hidden inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-semibold bg-[#0f172a] text-white dark:bg-white dark:text-[#111111] shadow-md transition-all duration-300 ease-out hover:-translate-y-0.5 hover:shadow-lg hover:shadow-slate-900/20 active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/50"
          >
            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/20 to-transparent transition-transform duration-700 ease-out group-hover:translate-x-full" />
            <span className="relative z-10 inline-flex items-center gap-2">
              <span>{data?.primaryCtaText || "Find Creators"}</span>
              <span aria-hidden="true" className="transition-transform duration-300 ease-out group-hover:translate-x-1">→</span>
            </span>
          </Link>
          <Link
            href={data?.secondaryCtaLink || "/brands"}
            className="group relative overflow-hidden inline-flex items-center gap-2 px-6 py-3 rounded-full text-xs sm:text-sm font-semibold bg-white dark:bg-white/10 text-slate-900 dark:text-white border border-black/10 dark:border-white/15 shadow-xs transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md hover:shadow-rose-500/10 active:translate-y-0 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-400/50"
          >
            <span className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-rose-50 via-pink-50/70 to-violet-50/70 dark:from-rose-500/10 dark:via-pink-500/10 dark:to-violet-500/10 transition-transform duration-300 ease-out group-hover:translate-x-0" />
            <span className="relative z-10 transition-colors duration-200 group-hover:text-rose-600 dark:group-hover:text-rose-300">
              {data?.secondaryCtaText || "Explore Opportunities"}
            </span>
          </Link>
        </div>
      </ScrollReveal>

      {/* =====================================================
          DESKTOP SHOWCASE
          1024px+
      ===================================================== */}

      <ScrollReveal
        direction="scale"
        delay={150}
        className="
          relative
          mx-auto
          h-[240px] min-[390px]:h-[260px] min-[480px]:h-[310px] sm:h-[390px] md:h-[460px] lg:h-[560px] xl:h-[630px] w-full max-w-[1400px] overflow-hidden
        "
      >
        <div className="relative left-1/2 -translate-x-1/2 h-[720px] w-[1200px] origin-top scale-[0.28] min-[390px]:scale-[0.31] min-[480px]:scale-[0.38] sm:scale-[0.50] md:scale-[0.60] lg:scale-[0.76] xl:scale-[0.88]">
        {/* ================= PINK DASHED LINE ================= */}

        <svg
          className="
            creator-line-top
            pointer-events-none
            absolute
            left-[5%]
            top-[27%]
            z-0
            h-[180px]
            w-[90%]
          "
          viewBox="0 0 900 180"
          fill="none"
        >
          <path
            d="M0 30 C180 70 270 70 420 55 C590 40 700 55 900 95"
            stroke="var(--theme-secondary)"
            strokeWidth="2"
            strokeDasharray="7 9"
            opacity="0.65"
          />
        </svg>

        {/* ================= PURPLE DASHED LINE ================= */}

        <svg
          className="
            creator-line-bottom
            pointer-events-none
            absolute
            left-[5%]
            top-[51%]
            z-0
            h-[180px]
            w-[90%]
          "
          viewBox="0 0 900 180"
          fill="none"
        >
          <path
            d="M0 80 C180 120 280 115 430 65 C600 10 720 55 900 105"
            stroke="var(--theme-tertiary)"
            strokeWidth="2"
            strokeDasharray="7 9"
            opacity="0.65"
          />
        </svg>

        {/* ================= FIRST CREATOR (TOP LEFT) ================= */}

        <div className="creator-float absolute left-[0%] top-[5%] z-10 w-[270px] -rotate-[3deg]">
          <div
            className="
              overflow-hidden
              rounded-[26px]
              border
              border-border-theme
              bg-surface
              p-3
              shadow-[0_18px_45px_rgba(0,0,0,0.08)]
              transition-all
              duration-500
              hover:-translate-y-2
              hover:rotate-0
              hover:scale-[1.03]
            "
          >
            <div className="relative h-[235px] overflow-hidden rounded-[19px] bg-secondary/5">
              <CardMedia
                image={leftCreatorTop.displayImage}
                name={leftCreatorTop.name}
                category={leftCreatorTop.category}
              />

              {leftCreatorTop.isDemo && (
                <div className="absolute left-3 top-3 rounded-full bg-black/60 backdrop-blur-xs px-2.5 py-0.5 text-[9.5px] font-medium text-white/90 border border-white/10 tracking-wide">
                  Demo Profile
                </div>
              )}

              {creator0.engagementRate !== null ? (
                <div className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#333] shadow-xs">
                  <span className="mr-1 text-secondary">●</span>
                  {creator0.engagementRate}% ENG
                </div>
              ) : (
                <div className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-medium text-text-secondary shadow-xs">
                  Eng: Not added
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-1 pb-1 pt-3">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[14px] font-semibold text-primary">
                    {creator0.name}
                    <span className="ml-1 text-secondary-dark">✦</span>
                  </p>
                  {creator0.isDemo && (
                    <span className="shrink-0 rounded-full bg-secondary/10 px-2 py-0.5 text-[9px] font-medium text-secondary-dark border border-secondary/20">
                      Demo Profile
                    </span>
                  )}
                </div>

                <p className="mt-1 truncate text-[12px] text-text-secondary">
                  {creator0.category}
                  {creator0.handle && !creator0.handle.toLowerCase().includes("nike")
                    ? ` • ${creator0.handle}`
                    : ""}
                </p>
              </div>

              <span className="shrink-0 rounded-lg bg-secondary/[0.08] px-2.5 py-1 text-[11px] font-semibold text-primary">
                {formatFollowers(creator0.followerCount)}
              </span>
            </div>

            <div className="border-t border-border-theme px-1 pt-2 text-[11px] text-text-secondary">
              {creator0.startingPrice
                ? `Collab From ${formatPrice(creator0.startingPrice, creator0.currency)}`
                : "Price on request"}
            </div>
          </div>
        </div>

        {/* ================= SECOND CREATOR (TOP RIGHT) ================= */}

        <div className="creator-float-slow absolute right-[0%] top-[1%] z-10 w-[270px] rotate-[3deg]">
          <div
            className="
              overflow-hidden
              rounded-[26px]
              border
              border-border-theme
              bg-surface
              p-3
              shadow-[0_18px_45px_rgba(0,0,0,0.08)]
              transition-all
              duration-500
              hover:-translate-y-2
              hover:rotate-0
              hover:scale-[1.03]
            "
          >
            <div className="relative h-[235px] overflow-hidden rounded-[19px] bg-secondary/5">
              <CardMedia
                image={rightBrandTop.displayImage}
                name={rightBrandTop.name}
                category={rightBrandTop.category}
              />

              {rightBrandTop.isDemo && (
                <div className="absolute left-3 top-3 rounded-full bg-black/60 backdrop-blur-xs px-2.5 py-0.5 text-[9.5px] font-medium text-white/90 border border-white/10 tracking-wide">
                  Demo Profile
                </div>
              )}

              {creator1.engagementRate !== null ? (
                <div className="absolute right-3 top-3 rounded-full bg-white/95 px-3 py-1 text-[11px] font-semibold text-[#333] shadow-xs">
                  <span className="mr-1 text-secondary">●</span>
                  {creator1.engagementRate}% ENG
                </div>
              ) : (
                <div className="absolute right-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-medium text-text-secondary shadow-xs">
                  Eng: Not added
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-1 pb-1 pt-3">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[14px] font-semibold text-primary">
                    {creator1.name}
                    <span className="ml-1 text-secondary-dark">✦</span>
                  </p>
                  {creator1.isDemo && (
                    <span className="shrink-0 rounded-full bg-secondary/10 px-2 py-0.5 text-[9px] font-medium text-secondary-dark border border-secondary/20">
                      Demo Profile
                    </span>
                  )}
                </div>

                <p className="mt-1 truncate text-[12px] text-text-secondary">
                  {creator1.category}
                  {creator1.handle && !creator1.handle.toLowerCase().includes("nike")
                    ? ` • ${creator1.handle}`
                    : ""}
                </p>
              </div>

              <span className="shrink-0 rounded-lg bg-secondary/[0.08] px-2.5 py-1 text-[11px] font-semibold text-primary">
                {formatFollowers(creator1.followerCount)}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-border-theme px-1 pt-2 text-[11px]">
              <span className="text-text-secondary">
                {creator1.startingPrice ? "From" : "Rate"}
              </span>

              <span className="font-semibold text-primary">
                {formatPrice(creator1.startingPrice, creator1.currency)}
              </span>
            </div>
          </div>
        </div>

        {/* ================= CENTER OFFER / COLLABORATION ================= */}

        <div className="absolute left-1/2 top-[38%] z-30 w-[290px] -translate-x-1/2">
          <div
            className="
              rounded-full
              border
              border-secondary/40
              bg-surface
              px-5
              py-3
              shadow-[0_15px_40px_rgba(255,79,135,0.15)]
            "
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-secondary text-white">
                ✓
              </div>

              <div className="min-w-0">
                <p className="text-[12px] font-semibold text-primary break-words">
                  {latestCollab
                    ? `${latestCollab.brand?.name || latestCollab.brandName} Collaboration${
                        latestCollab.amount
                          ? `: ₹${latestCollab.amount.toLocaleString("en-IN")}`
                          : ""
                      }`
                    : "Brand Collaborations Active"}
                </p>

                <p className="mt-0.5 text-[10px] text-text-secondary break-words">
                  {latestCollab
                    ? `${latestCollab.title} • ${
                        (latestCollab.deliverables?.length ?? latestCollab.deliverablesCount) > 0
                          ? `${latestCollab.deliverables?.length ?? latestCollab.deliverablesCount} Deliverables`
                          : "Active Collaboration"
                      }`
                    : "Verified collaboration partners"}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ================= THIRD CREATOR (BOTTOM LEFT) ================= */}

        <div className="creator-float-slow absolute bottom-[8%] left-[4%] z-20 w-[300px] rotate-[2deg]">
          <div
            className="
              overflow-hidden
              rounded-[24px]
              border
              border-border-theme
              bg-surface
              p-3
              shadow-[0_18px_45px_rgba(0,0,0,0.08)]
              transition-all
              duration-500
              hover:-translate-y-2
              hover:rotate-0
              hover:scale-[1.03]
            "
          >
            <div className="relative h-[190px] overflow-hidden rounded-[18px] bg-secondary/5">
              <CardMedia
                image={leftCreatorBottom.displayImage}
                name={leftCreatorBottom.name}
                category={leftCreatorBottom.category}
              />

              {leftCreatorBottom.isDemo && (
                <div className="absolute right-3 top-3 rounded-full bg-black/60 backdrop-blur-xs px-2.5 py-0.5 text-[9.5px] font-medium text-white/90 border border-white/10 tracking-wide">
                  Demo Profile
                </div>
              )}

              <div className="absolute bottom-3 left-3 rounded-full bg-[#222]/80 px-3 py-1 text-[10px] font-medium text-white shadow-xs">
                ▶ {creator2.category}
              </div>
            </div>

            <div className="flex items-center justify-between px-1 pt-3">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[14px] font-semibold text-primary">
                    {creator2.name}
                    <span className="ml-1 text-secondary-dark">✦</span>
                  </p>
                  {creator2.isDemo && (
                    <span className="shrink-0 rounded-full bg-secondary/10 px-2 py-0.5 text-[9px] font-medium text-secondary-dark border border-secondary/20">
                      Demo Profile
                    </span>
                  )}
                </div>

                <p className="mt-1 truncate text-[12px] text-text-secondary">
                  {creator2.category}
                  {creator2.handle && !creator2.handle.toLowerCase().includes("nike")
                    ? ` • ${creator2.handle}`
                    : ""}{" "}
                  • {formatEngagement(creator2.engagementRate)}
                </p>
              </div>

              <span className="shrink-0 text-[13px] font-semibold text-secondary-dark">
                {creator2.startingPrice
                  ? `From ${formatPrice(creator2.startingPrice, creator2.currency)}`
                  : "Price on request"}
              </span>
            </div>
          </div>
        </div>

        {/* ================= FOURTH CREATOR (BOTTOM RIGHT) ================= */}

        <div className="creator-float absolute bottom-[8%] right-[4%] z-20 w-[300px] -rotate-[2deg]">
          <div
            className="
              overflow-hidden
              rounded-[24px]
              border
              border-border-theme
              bg-surface
              p-3
              shadow-[0_18px_45px_rgba(0,0,0,0.08)]
              transition-all
              duration-500
              hover:-translate-y-2
              hover:rotate-0
              hover:scale-[1.03]
            "
          >
            <div className="relative h-[190px] overflow-hidden rounded-[18px] bg-secondary/5">
              <CardMedia
                image={rightBrandBottom.displayImage}
                name={rightBrandBottom.name}
                category={rightBrandBottom.category}
              />

              {rightBrandBottom.isDemo && (
                <div className="absolute right-3 top-3 rounded-full bg-black/60 backdrop-blur-xs px-2.5 py-0.5 text-[9.5px] font-medium text-white/90 border border-white/10 tracking-wide">
                  Demo Profile
                </div>
              )}

              <div className="absolute bottom-3 left-3 rounded-full bg-secondary px-3 py-1 text-[10px] font-medium text-white shadow-xs">
                {creator3.category}
              </div>
            </div>

            <div className="flex items-center justify-between px-1 pt-3">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <p className="truncate text-[14px] font-semibold text-primary">
                    {creator3.name}
                    <span className="ml-1 text-secondary-dark">✦</span>
                  </p>
                  {creator3.isDemo && (
                    <span className="shrink-0 rounded-full bg-secondary/10 px-2 py-0.5 text-[9px] font-medium text-secondary-dark border border-secondary/20">
                      Demo Profile
                    </span>
                  )}
                </div>

                <p className="mt-1 truncate text-[12px] text-text-secondary">
                  {creator3.category}
                  {creator3.handle && !creator3.handle.toLowerCase().includes("nike")
                    ? ` • ${creator3.handle}`
                    : ""}{" "}
                  • {formatFollowers(creator3.followerCount)}
                  {creator3.followerCount !== null ? " Reach" : ""} •{" "}
                  {formatEngagement(creator3.engagementRate)}
                </p>
              </div>

              <span className="shrink-0 text-[13px] font-semibold text-primary">
                {creator3.startingPrice
                  ? `From ${formatPrice(creator3.startingPrice, creator3.currency)}`
                  : "Price on request"}
              </span>
            </div>
          </div>
        </div>
              </div>
      </ScrollReveal>
    </section>
  );
}
