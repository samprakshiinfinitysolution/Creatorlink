"use client";

import React, { useState, useEffect } from "react";
import { useDispatch, useSelector } from "react-redux";
import BrandSidebar from "@/components/brand/dashboard/BrandSidebar";
import BrandHeader from "@/components/brand/dashboard/BrandHeader";
import BrandCreatorDetailModal from "@/components/brand/creators/BrandCreatorDetailModal";
import CreditConfirmationModal from "@/components/common/CreditConfirmationModal";
import axiosInstance from "@/lib/axios";
import {
  fetchBrandCreators,
  clearSelectedCreator,
  fetchSavedCreators,
  fetchSavedCreatorIds,
  saveCreator,
  unsaveCreator,
} from "@/redux/brand/creators/creators_slice";

// =========================================================
// SVG ICONS
// =========================================================
function SearchIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
    </svg>
  );
}

function StarIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 20 20">
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
  );
}

function MapPinIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
    </svg>
  );
}

function UsersIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.999-3.199a5.971 5.971 0 00-.94 3.199m0 0A5.995 5.995 0 0012 12.75m0 0A5.995 5.995 0 0117.058 15.52M12 9a3.75 3.75 0 100-7.5 3.75 3.75 0 000 7.5z" />
    </svg>
  );
}

function ArrowPathIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
    </svg>
  );
}

function ChevronLeftIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5L8.25 12l7.5-7.5" />
    </svg>
  );
}

function ChevronRightIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
    </svg>
  );
}

function CheckBadgeIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 20 20">
      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z" clipRule="evenodd" />
    </svg>
  );
}


function XMarkIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function BookmarkIcon({ className = "w-4 h-4", filled = false }) {
  if (filled) {
    return (
      <svg className={className} viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" d="M6.32 2.577a49.255 49.255 0 0111.36 0c1.497.174 2.57 1.46 2.57 2.93V21a.75.75 0 01-1.085.67L12 18.089l-7.165 3.58A.75.75 0 013.75 21V5.507c0-1.47 1.073-2.756 2.57-2.93z" clipRule="evenodd" />
      </svg>
    );
  }
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M17.593 3.322c1.1.128 1.907 1.077 1.907 2.185V21L12 17.25 4.5 21V5.507c0-1.108.806-2.057 1.907-2.185a48.507 48.507 0 0111.186 0z" />
    </svg>
  );
}

function EyeIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function InstagramIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

function FacebookIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function YouTubeIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

// =========================================================
// HELPER FORMATTERS
// =========================================================
function formatFollowers(num) {
  if (num === undefined || num === null || num === "" || isNaN(Number(num)) || Number(num) < 0) {
    return "N/A";
  }
  const val = Number(num);
  if (val >= 1_000_000) {
    return `${(val / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
  }
  if (val >= 1_000) {
    return `${(val / 1_000).toFixed(1).replace(/\.0$/, "")}K`;
  }
  return val.toLocaleString("en-IN");
}

function formatStartingPrice(amount) {
  if (amount === undefined || amount === null || isNaN(Number(amount)) || Number(amount) <= 0) {
    return null;
  }
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

function getInitials(name) {
  if (!name || typeof name !== "string" || !name.trim()) return "CR";
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return parts[0].slice(0, 2).toUpperCase();
}

// =========================================================
// FILTER CONFIGURATIONS (Aligned with Backend Support)
// =========================================================
const CATEGORY_OPTIONS = [
  { value: "", label: "All Categories" },
  { value: "Fashion & Luxury", label: "Fashion & Luxury" },
  { value: "Beauty & Skincare", label: "Beauty & Skincare" },
  { value: "Travel & Lifestyle", label: "Travel & Lifestyle" },
  { value: "Tech & Gaming", label: "Tech & Gaming" },
  { value: "Fitness & Wellness", label: "Fitness & Wellness" },
  { value: "Food & Culinary", label: "Food & Culinary" },
  { value: "Apparel & Lifestyle", label: "Apparel & Lifestyle" },
  { value: "Photography", label: "Photography" },
  { value: "Video & Reels", label: "Video & Reels" },
  { value: "Art & Design", label: "Art & Design" },
  { value: "Other", label: "Other" },
];

const PLATFORM_OPTIONS = [
  { value: "", label: "All Platforms" },
  { value: "instagram", label: "Instagram" },
  { value: "youtube", label: "YouTube" },
  { value: "tiktok", label: "TikTok" },
  { value: "facebook", label: "Facebook" },
  { value: "website", label: "Website" },
];

const SORT_OPTIONS = [
  { value: "followerCount", label: "Most Followers" },
  { value: "engagementRate", label: "Highest Engagement" },
  { value: "rating", label: "Highest Rated" },
  { value: "minPrice", label: "Starting Price" },
  { value: "createdAt", label: "Recently Joined" },
  { value: "name", label: "Name (A-Z)" },
];

// =========================================================
// CREATOR CARD COMPONENT
// =========================================================
function CreatorCard({ creator, onViewProfile, isSaved, isSaving, onToggleSave, showRemoveButton }) {
  const cleanAvatarUrl = typeof creator?.profileImage === "string" ? creator.profileImage.trim() : "";
  const [loadedUrl, setLoadedUrl] = useState(null);
  const [failedUrl, setFailedUrl] = useState(null);

  const isImgLoaded = Boolean(cleanAvatarUrl) && loadedUrl === cleanAvatarUrl;
  const isImgError = Boolean(cleanAvatarUrl) && failedUrl === cleanAvatarUrl;
  const isImgLoading = Boolean(cleanAvatarUrl) && !isImgLoaded && !isImgError;

  const name = creator.user?.name || "Creator";
  const initials = getInitials(name);
  const isVerified = Boolean(creator?.isVerifiedBadge);
  const location = creator.location || "Global";
  const category = creator.category || "General";
  const bio = creator.bio || "Content Creator & Collaborator";
  const followersStr = formatFollowers(creator.followerCount);
  const engagement = typeof creator.engagementRate === "number" ? `${creator.engagementRate}%` : "Unavailable";
  const hasRating = typeof creator.rating === "number" && creator.rating > 0;
  const ratingStr = hasRating ? `${creator.rating}` : "New";
  const reviewCount = creator.reviewCount || 0;
  const priceFormatted = formatStartingPrice(creator.minPrice);
  const servicesCount = Array.isArray(creator.services) ? creator.services.length : 0;
  const portfolioCount = Array.isArray(creator.portfolio) ? creator.portfolio.length : 0;
  const igPresence =
    creator?.socialPresence?.instagram && creator.socialPresence.instagram.status !== "DISCONNECTED"
      ? creator.socialPresence.instagram
      : null;
  const fbPresence =
    creator?.socialPresence?.facebook && creator.socialPresence.facebook.status !== "DISCONNECTED"
      ? creator.socialPresence.facebook
      : null;
  const ytPresence =
    creator?.socialPresence?.youtube && creator.socialPresence.youtube.status !== "DISCONNECTED"
      ? creator.socialPresence.youtube
      : null;

  return (
    <div className="bg-surface border border-border-theme hover:border-secondary/40 rounded-2xl p-5 shadow-xs hover:shadow-md transition-all duration-300 flex flex-col justify-between group">
      <div>
        {/* Top Header: Avatar + Name + Category + Bookmark Action */}
        <div className="flex items-start justify-between gap-2 mb-3.5">
          <div className="flex items-start gap-3.5 min-w-0">
            <div className="relative w-12 h-12 rounded-xl shrink-0 overflow-hidden bg-surface-muted border border-border-theme flex items-center justify-center font-bold text-sm text-text-secondary">
              {cleanAvatarUrl && !isImgError ? (
                <>
                  {isImgLoading && (
                    <div className="absolute inset-0 bg-surface-muted animate-pulse flex items-center justify-center text-text-secondary/40 font-mono text-[10px] uppercase">
                      {initials}
                    </div>
                  )}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    key={cleanAvatarUrl}
                    src={cleanAvatarUrl}
                    alt={name}
                    loading="lazy"
                    decoding="async"
                    onLoad={() => setLoadedUrl(cleanAvatarUrl)}
                    onError={() => setFailedUrl(cleanAvatarUrl)}
                    className={`w-full h-full object-cover object-center transition-opacity duration-300 ${isImgLoaded ? "opacity-100" : "opacity-0"
                      }`}
                  />
                </>
              ) : (
                <span>{initials}</span>
              )}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <h3 className="font-semibold text-foreground text-sm font-sans break-words" title={name}>
                  {name}
                </h3>
                {isVerified && (
                  <span className="text-secondary shrink-0" title="Verified Creator">
                    <CheckBadgeIcon />
                  </span>
                )}
              </div>
              {creator.title && (
                <p className="text-[11px] text-text-secondary break-words font-medium mt-0.5" title={creator.title}>
                  {creator.title}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 mt-1">
                <span className="inline-block px-2 py-0.5 rounded-md text-[10px] font-semibold bg-secondary/10 text-secondary border border-secondary/20 break-words">
                  {category}
                </span>
                <span className="flex items-center gap-1 text-[11px] text-text-secondary break-words">
                  <MapPinIcon />
                  <span className="break-words">{location}</span>
                </span>
              </div>
            </div>
          </div>

          {/* Bookmark / Shortlist button */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave && onToggleSave(creator._id || creator.id);
            }}
            disabled={isSaving}
            className={`p-2 rounded-xl border transition-all cursor-pointer shrink-0 ${isSaved
                ? "bg-secondary/15 border-secondary/40 text-secondary hover:bg-secondary/25"
                : "bg-surface-muted/60 border-border-theme text-text-secondary hover:text-foreground hover:border-secondary/30"
              }`}
            title={isSaved ? "Remove from Shortlist" : "Save Creator to Shortlist"}
          >
            <BookmarkIcon className="w-4 h-4" filled={isSaved} />
          </button>
        </div>

        {/* Bio Snippet */}
        <p className="text-xs text-text-secondary line-clamp-2 mb-3 leading-relaxed">
          {bio}
        </p>

        {/* Compact Social Presence Pills (Instagram, Facebook & YouTube) */}
        {(igPresence || fbPresence || ytPresence) && (
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {igPresence && (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#fff0f4] dark:bg-[#2a171f]/80 border border-[#ff2d6c]/20 text-[11px] font-medium text-foreground max-w-full"
                title={igPresence.username ? `Instagram @${igPresence.username}` : "Instagram"}
              >
                <InstagramIcon className="w-3.5 h-3.5 text-[#ff2d6c] shrink-0" />
                <span className="font-bold text-foreground">
                  {formatFollowers(igPresence.followersCount)}
                </span>
                <span className="text-text-secondary text-[10px]">Followers</span>
                {igPresence.status === "EXPIRED" && (
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    Expired
                  </span>
                )}
              </div>
            )}

            {fbPresence && (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-blue-50 dark:bg-blue-950/30 border border-blue-200/70 dark:border-blue-800/40 text-[11px] font-medium text-foreground max-w-full"
                title={fbPresence.pageName ? `Facebook Page: ${fbPresence.pageName}` : "Facebook Page"}
              >
                <FacebookIcon className="w-3.5 h-3.5 text-[#1877F2] shrink-0" />
                <span className="font-bold text-foreground">
                  {formatFollowers(fbPresence.followersCount)}
                </span>
                <span className="text-text-secondary text-[10px]">Followers</span>
                {fbPresence.status === "EXPIRED" && (
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    Expired
                  </span>
                )}
              </div>
            )}

            {ytPresence && (
              <div
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200/70 dark:border-red-800/40 text-[11px] font-medium text-foreground max-w-full"
                title={ytPresence.channelTitle ? `YouTube: ${ytPresence.channelTitle}` : "YouTube"}
              >
                <YouTubeIcon className="w-3.5 h-3.5 text-[#FF0000] shrink-0" />
                <span className="font-bold text-foreground">
                  {formatFollowers(ytPresence.subscriberCount)}
                </span>
                <span className="text-text-secondary text-[10px]">Subscribers</span>
                {ytPresence.status === "EXPIRED" && (
                  <span className="text-[9px] font-semibold px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400">
                    Expired
                  </span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Core Metrics Grid */}
        <div className="grid grid-cols-3 gap-2 p-2.5 rounded-xl bg-surface-muted/60 border border-border-theme mb-4 text-center">
          <div>
            <span className="block text-[10px] text-text-secondary font-medium uppercase tracking-wider">Followers</span>
            <span className="font-bold text-foreground text-xs mt-0.5 block">{followersStr}</span>
          </div>
          <div className="border-x border-border-theme">
            <span className="block text-[10px] text-text-secondary font-medium uppercase tracking-wider">Engagement</span>
            <span className="font-bold text-foreground text-xs mt-0.5 block">{engagement}</span>
          </div>
          <div>
            <span className="block text-[10px] text-text-secondary font-medium uppercase tracking-wider">Rating</span>
            <span className="font-bold text-foreground text-xs mt-0.5 flex items-center justify-center gap-1">
              {hasRating ? (
                <>
                  <span className="text-amber-500"><StarIcon /></span>
                  <span>{ratingStr}</span>
                  {reviewCount > 0 && <span className="text-[10px] text-text-secondary font-normal">({reviewCount})</span>}
                </>
              ) : (
                <span className="text-secondary font-semibold">New</span>
              )}
            </span>
          </div>
        </div>
      </div>

      {/* Card Footer: Starting Price & Services / Portfolio count */}
      <div className="pt-3 border-t border-border-theme flex items-center justify-between text-xs">
        <div>
          <span className="text-[10px] text-text-secondary block font-medium">Starting from</span>
          <span className="font-semibold text-foreground text-xs">
            {priceFormatted ? priceFormatted : "Custom Quote"}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] text-text-secondary font-medium">
          {servicesCount > 0 && <span>{servicesCount} {servicesCount === 1 ? "Service" : "Services"}</span>}
          {servicesCount > 0 && portfolioCount > 0 && <span>•</span>}
          {portfolioCount > 0 && <span>{portfolioCount} Works</span>}
        </div>
      </div>

      {/* View Profile Action & Shortlist Actions */}
      <div className="pt-3 border-t border-border-theme/60 mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => onViewProfile && onViewProfile(creator._id || creator.id)}
          className="flex-1 py-2 px-3 rounded-xl bg-surface-muted hover:bg-[#252525] text-text-secondary hover:text-white border border-border-theme hover:border-[#252525] font-semibold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-2xs group-hover:border-[#252525]/40"
        >
          <EyeIcon className="w-3.5 h-3.5" />
          <span>View Profile</span>
        </button>

        {showRemoveButton && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleSave && onToggleSave(creator._id || creator.id);
            }}
            disabled={isSaving}
            className="py-2 px-3 rounded-xl border border-red-500/20 text-red-500 hover:bg-red-500/10 text-xs font-semibold transition-colors cursor-pointer shrink-0"
            title="Remove from Shortlist"
          >
            Remove
          </button>
        )}
      </div>
    </div>
  );
}

// =========================================================
// SKELETON CARD COMPONENT
// =========================================================
function CreatorCardSkeleton() {
  return (
    <div className="bg-surface border border-border-theme rounded-2xl p-5 shadow-xs animate-pulse flex flex-col justify-between">
      <div>
        <div className="flex items-start gap-3.5 mb-3.5">
          <div className="w-12 h-12 rounded-xl bg-surface-muted shrink-0" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-surface-muted rounded w-2/3" />
            <div className="h-3 bg-surface-muted rounded w-1/2" />
          </div>
        </div>
        <div className="space-y-1.5 mb-4">
          <div className="h-3 bg-surface-muted rounded w-full" />
          <div className="h-3 bg-surface-muted rounded w-4/5" />
        </div>
        <div className="h-12 bg-surface-muted rounded-xl mb-4" />
      </div>
      <div className="pt-3 border-t border-border-theme flex items-center justify-between">
        <div className="h-4 bg-surface-muted rounded w-24" />
        <div className="h-3 bg-surface-muted rounded w-16" />
      </div>
    </div>
  );
}

// =========================================================
// MAIN DISCOVERY MANAGER
// =========================================================
export default function BrandCreatorsManager() {
  const [mobileOpen, setMobileOpen] = useState(false);

  // Tab State: "discover" | "saved"
  const [activeTab, setActiveTab] = useState("discover");

  // Detail Modal state
  const [selectedCreatorId, setSelectedCreatorId] = useState(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);

  // Local filter states
  const [searchInput, setSearchInput] = useState("");
  const [appliedSearch, setAppliedSearch] = useState("");
  const [category, setCategory] = useState("");
  const [platform, setPlatform] = useState("");
  const [sortBy, setSortBy] = useState("followerCount");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);

  const dispatch = useDispatch();
  const {
    creators,
    pagination,
    loading,
    error,
    savedCreators,
    savedCreatorIds,
    savedLoading,
    savedError,
    savingId
  } = useSelector((state) => state.brandCreators || {});

  // Fetch saved creator IDs on initial mount
  useEffect(() => {
    dispatch(fetchSavedCreatorIds());
  }, [dispatch]);

  // Fetch full saved creators when switching to saved tab
  useEffect(() => {
    if (activeTab === "saved") {
      dispatch(fetchSavedCreators());
    }
  }, [dispatch, activeTab]);

  // Handle Save / Unsave creator
  const handleToggleSave = (creatorId) => {
    if (!creatorId) return;
    const isAlreadySaved = savedCreatorIds.includes(creatorId.toString());
    if (isAlreadySaved) {
      dispatch(unsaveCreator(creatorId));
    } else {
      dispatch(saveCreator(creatorId));
    }
  };

  const [pendingProfileId, setPendingProfileId] = useState(null);
  const [profileCreditBalance, setProfileCreditBalance] = useState(0);
  const [unlockingProfile, setUnlockingProfile] = useState(false);
  const [unlockError, setUnlockError] = useState(null);

  const handleOpenDetailModal = async (creatorId) => {
    setUnlockError(null);
    try {
      const res = await axiosInstance.get(`/subscriptions/unlocks/check/${creatorId}`);
      const data = res.data?.data;
      if (data?.isUnlocked) {
        setSelectedCreatorId(creatorId);
        setIsDetailModalOpen(true);
        return;
      }
      setProfileCreditBalance(data?.creditBalance ?? 0);
      setPendingProfileId(creatorId);
    } catch (err) {
      setPendingProfileId(null);
      setProfileCreditBalance(0);
      setUnlockError(err.response?.data?.message || "Unable to verify profile unlock status. Please try again.");
    }
  };

  const handleConfirmViewProfile = async () => {
    if (!pendingProfileId || unlockingProfile) return;
    setUnlockingProfile(true);
    setUnlockError(null);
    try {
      await axiosInstance.post(`/subscriptions/unlocks/${pendingProfileId}`);
      const targetId = pendingProfileId;
      setPendingProfileId(null);
      setSelectedCreatorId(targetId);
      setIsDetailModalOpen(true);
    } catch (err) {
      setUnlockError(err.response?.data?.message || "Failed to unlock creator profile.");
    } finally {
      setUnlockingProfile(false);
    }
  };

  const handleCloseDetailModal = () => {
    setIsDetailModalOpen(false);
    setSelectedCreatorId(null);
    dispatch(clearSelectedCreator());
  };

  // Single-source API fetch effect triggered by state changes
  useEffect(() => {
    const params = {
      page,
      limit: 12,
      sortBy,
      sortOrder,
    };

    if (appliedSearch && appliedSearch.trim()) {
      params.search = appliedSearch.trim();
    }
    if (category && category.trim()) {
      params.category = category.trim();
    }
    if (platform && platform.trim()) {
      params.platform = platform.trim();
    }

    dispatch(fetchBrandCreators(params));
  }, [dispatch, page, appliedSearch, category, platform, sortBy, sortOrder]);

  // Form submit for search
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const trimmed = searchInput.trim();
    if (trimmed !== appliedSearch) {
      setAppliedSearch(trimmed);
      setPage(1);
    } else {
      // If user submits the exact same search term, trigger refetch
      const params = {
        page,
        limit: 12,
        sortBy,
        sortOrder,
      };
      if (trimmed) params.search = trimmed;
      if (category) params.category = category;
      if (platform) params.platform = platform;
      dispatch(fetchBrandCreators(params));
    }
  };

  // Clear search input
  const handleClearSearch = () => {
    setSearchInput("");
    if (appliedSearch !== "") {
      setAppliedSearch("");
      setPage(1);
    }
  };

  // Category filter change
  const handleCategoryChange = (e) => {
    setCategory(e.target.value);
    setPage(1);
  };

  // Platform filter change
  const handlePlatformChange = (e) => {
    setPlatform(e.target.value);
    setPage(1);
  };

  // Sort By change
  const handleSortByChange = (e) => {
    setSortBy(e.target.value);
    setPage(1);
  };

  // Sort Order change
  const handleSortOrderChange = (e) => {
    setSortOrder(e.target.value);
    setPage(1);
  };

  // Reset all filters
  const handleResetFilters = () => {
    setSearchInput("");
    setAppliedSearch("");
    setCategory("");
    setPlatform("");
    setSortBy("followerCount");
    setSortOrder("desc");
    setPage(1);
  };

  // Retry on error
  const handleRetry = () => {
    const params = {
      page,
      limit: 12,
      sortBy,
      sortOrder,
    };
    if (appliedSearch && appliedSearch.trim()) params.search = appliedSearch.trim();
    if (category && category.trim()) params.category = category.trim();
    if (platform && platform.trim()) params.platform = platform.trim();
    dispatch(fetchBrandCreators(params));
  };

  // Pagination page change
  const handlePageChange = (newPage) => {
    const maxPages = pagination?.totalPages || 1;
    if (newPage < 1 || newPage > maxPages || newPage === page) return;
    setPage(newPage);
  };

  const currentPage = pagination?.page ?? pagination?.currentPage ?? page;
  const totalPages = pagination?.totalPages ?? 1;
  const totalItems = pagination?.totalItems ?? pagination?.totalRecords ?? (creators?.length || 0);
  const hasPrevPage = currentPage > 1;
  const hasNextPage = currentPage < totalPages;

  const hasActiveFilters = Boolean(
    appliedSearch || category || platform || sortBy !== "followerCount" || sortOrder !== "desc"
  );

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Brand Sidebar */}
      <BrandSidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      {/* Main Content Area Offset by Desktop Sidebar */}
      <div className="flex-1 lg:ml-64 flex flex-col min-w-0">
        {/* Brand Header */}
        <BrandHeader setMobileOpen={setMobileOpen} />

        {/* Discovery Page Container */}
        <main className="flex-1 px-3 sm:px-5 lg:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6 w-full max-w-[1536px] mx-auto min-w-0">
          {/* Page Heading & Summary */}
          <div className="bg-surface border border-border-theme rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="mb-2">
                <span className="font-bold text-[11px] tracking-wider uppercase text-[#ff2d6c] dark:text-[#ff4f87] font-sans">
                  TALENT MARKETPLACE
                </span>
              </div>
              <h1 className="font-serif font-medium text-2xl sm:text-3xl text-foreground tracking-tight flex items-center gap-2">
                <span>Discover Creators</span>
                <span className="text-secondary text-lg">✦</span>
              </h1>
              <p className="text-xs sm:text-sm text-text-secondary mt-1">
                Explore, evaluate, and collaborate with verified content creators across categories and platforms.
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <div className="px-4 py-2.5 rounded-xl bg-surface-muted/60 border border-border-theme text-xs font-medium text-text-secondary">
                Total Creators:{" "}
                <span className="font-bold text-foreground">
                  {loading && !creators?.length ? "..." : totalItems}
                </span>
              </div>
            </div>
          </div>

          {/* Main Navigation Tabs: Discover vs Shortlist */}
          <div className="flex items-center gap-4 border-b border-border-theme pb-px">
            <button
              type="button"
              onClick={() => setActiveTab("discover")}
              className={`pb-3 px-1 text-sm font-semibold transition-all relative cursor-pointer border-b-2 flex items-center gap-2 ${activeTab === "discover"
                  ? "border-secondary text-secondary font-bold"
                  : "border-transparent text-text-secondary hover:text-foreground"
                }`}
            >
              <span>Explore Marketplace</span>
              <span className="px-2 py-0.5 rounded-full text-[11px] bg-surface-muted text-text-secondary font-medium">
                {loading && !creators?.length ? "..." : totalItems}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("saved")}
              className={`pb-3 px-1 text-sm font-semibold transition-all relative cursor-pointer border-b-2 flex items-center gap-2 ${activeTab === "saved"
                  ? "border-secondary text-secondary font-bold"
                  : "border-transparent text-text-secondary hover:text-foreground"
                }`}
            >
              <div className="flex items-center gap-1.5">
                <BookmarkIcon className="w-4 h-4" filled={activeTab === "saved"} />
                <span>Saved Creators</span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${activeTab === "saved"
                    ? "bg-secondary/20 text-secondary"
                    : "bg-surface-muted text-text-secondary"
                  }`}
              >
                {savedCreatorIds?.length || 0}
              </span>
            </button>
          </div>

          {activeTab === "discover" ? (
            <>
              {/* Search & Filter Toolbar */}
              <div className="bg-surface border border-border-theme rounded-2xl p-4 shadow-xs space-y-4">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
                  {/* Search Bar Form */}
                  <form onSubmit={handleSearchSubmit} className="flex-1 relative">
                    <input
                      type="text"
                      placeholder="Search creators by name, bio, category, or skills..."
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      className="w-full bg-surface-muted/60 border border-border-theme text-foreground text-xs sm:text-sm rounded-xl pl-9 pr-24 py-2.5 focus:outline-none focus:border-secondary transition-colors"
                    />
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-secondary pointer-events-none">
                      <SearchIcon />
                    </span>

                    <div className="absolute right-1.5 top-1/2 -translate-y-1/2 flex items-center gap-1">
                      {searchInput && (
                        <button
                          type="button"
                          onClick={handleClearSearch}
                          className="p-1 rounded-md text-text-secondary hover:text-foreground hover:bg-surface transition-colors cursor-pointer"
                          title="Clear Search"
                        >
                          <XMarkIcon className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="submit"
                        className="px-3 py-1.5 rounded-lg bg-[#252525] hover:bg-[#111111] text-white text-xs font-semibold tracking-wide transition-all cursor-pointer shadow-xs"
                      >
                        Search
                      </button>
                    </div>
                  </form>

                  {/* Reset Filters Shortcut (if any filter is active) */}
                  {hasActiveFilters && (
                    <button
                      type="button"
                      onClick={handleResetFilters}
                      className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-border-theme bg-surface hover:bg-surface-muted text-xs font-semibold text-text-secondary hover:text-foreground transition-colors cursor-pointer shrink-0"
                    >
                      <XMarkIcon className="w-3.5 h-3.5" />
                      <span>Clear Filters</span>
                    </button>
                  )}
                </div>

                {/* Dropdown Filters Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-border-theme text-xs">
                  {/* Category Filter */}
                  <div>
                    <label className="block text-[10px] font-medium text-text-secondary uppercase tracking-wider mb-1">
                      Category
                    </label>
                    <select
                      value={category}
                      onChange={handleCategoryChange}
                      className="w-full bg-surface-muted/60 border border-border-theme text-foreground text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-secondary transition-colors cursor-pointer"
                    >
                      {CATEGORY_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Platform Filter */}
                  <div>
                    <label className="block text-[10px] font-medium text-text-secondary uppercase tracking-wider mb-1">
                      Platform
                    </label>
                    <select
                      value={platform}
                      onChange={handlePlatformChange}
                      className="w-full bg-surface-muted/60 border border-border-theme text-foreground text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-secondary transition-colors cursor-pointer"
                    >
                      {PLATFORM_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Sort By Field */}
                  <div>
                    <label className="block text-[10px] font-medium text-text-secondary uppercase tracking-wider mb-1">
                      Sort By
                    </label>
                    <select
                      value={sortBy}
                      onChange={handleSortByChange}
                      className="w-full bg-surface-muted/60 border border-border-theme text-foreground text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-secondary transition-colors cursor-pointer"
                    >
                      {SORT_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Sort Order Direction */}
                  <div>
                    <label className="block text-[10px] font-medium text-text-secondary uppercase tracking-wider mb-1">
                      Direction
                    </label>
                    <select
                      value={sortOrder}
                      onChange={handleSortOrderChange}
                      className="w-full bg-surface-muted/60 border border-border-theme text-foreground text-xs rounded-xl px-3 py-2 focus:outline-none focus:border-secondary transition-colors cursor-pointer"
                    >
                      <option value="desc">High to Low / Desc</option>
                      <option value="asc">Low to High / Asc</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Error Banner with Retry */}
              {error && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl p-4 text-xs font-sans flex items-center justify-between gap-4">
                  <span>{typeof error === "string" ? error : "Failed to load creators. Please try again."}</span>
                  <button
                    type="button"
                    onClick={handleRetry}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition-colors shrink-0 cursor-pointer"
                  >
                    <ArrowPathIcon />
                    <span>Retry</span>
                  </button>
                </div>
              )}

              {/* Creators Content Area */}
              <div>
                {loading ? (
                  /* Loading Skeletons Grid (8 items) */
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {Array.from({ length: 8 }).map((_, idx) => (
                      <CreatorCardSkeleton key={idx} />
                    ))}
                  </div>
                ) : creators && creators.length > 0 ? (
                  /* Creators Grid */
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {creators.map((creator) => {
                      const cId = creator._id || creator.id;
                      const isSaved = Boolean(cId && savedCreatorIds?.includes(cId.toString()));
                      const isSaving = Boolean(cId && savingId === cId.toString());
                      return (
                        <CreatorCard
                          key={cId}
                          creator={creator}
                          onViewProfile={handleOpenDetailModal}
                          isSaved={isSaved}
                          isSaving={isSaving}
                          onToggleSave={handleToggleSave}
                        />
                      );
                    })}
                  </div>
                ) : !error ? (
                  /* Empty State (Only rendered when there is NO error and creators list is empty) */
                  <div className="bg-surface border border-border-theme rounded-2xl p-12 text-center shadow-xs">
                    <div className="w-14 h-14 rounded-full bg-surface-muted text-text-secondary flex items-center justify-center mx-auto mb-4">
                      <UsersIcon className="w-6 h-6" />
                    </div>
                    <h3 className="font-serif font-medium text-lg text-foreground mb-1">
                      No Creators Found
                    </h3>
                    <p className="text-xs text-text-secondary max-w-md mx-auto mb-5">
                      We could not find any creators matching your filter criteria. Try expanding your search or clearing active filters.
                    </p>
                    {hasActiveFilters && (
                      <button
                        type="button"
                        onClick={handleResetFilters}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#252525] hover:bg-[#111111] text-white text-xs font-semibold tracking-wide transition-all cursor-pointer shadow-xs"
                      >
                        <ArrowPathIcon />
                        <span>Reset All Filters</span>
                      </button>
                    )}
                  </div>
                ) : null}
              </div>

              {/* Pagination Controls */}
              {!loading && !error && creators && creators.length > 0 && (
                <div className="bg-surface border border-border-theme rounded-2xl px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
                  <span className="text-xs text-text-secondary">
                    Showing page <span className="font-semibold text-foreground">{currentPage}</span> of{" "}
                    <span className="font-semibold text-foreground">{totalPages}</span> ({totalItems} total creators)
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage - 1)}
                      disabled={!hasPrevPage}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-border-theme bg-surface text-xs font-medium text-foreground hover:bg-surface-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <ChevronLeftIcon />
                      <span>Previous</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePageChange(currentPage + 1)}
                      disabled={!hasNextPage}
                      className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl border border-border-theme bg-surface text-xs font-medium text-foreground hover:bg-surface-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <span>Next</span>
                      <ChevronRightIcon />
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            /* ========================================================= */
            /* SAVED CREATORS / SHORTLIST TAB */
            /* ========================================================= */
            <div className="space-y-6">
              {/* Shortlist Header */}
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 p-4 rounded-2xl bg-surface border border-border-theme">
                <div>
                  <h3 className="font-serif font-medium text-lg text-foreground flex items-center gap-2">
                    <span>Your Saved Creators</span>
                    <span className="text-secondary text-xs font-sans font-bold px-2 py-0.5 rounded-full bg-secondary/10 border border-secondary/20">
                      {savedCreators.length} {savedCreators.length === 1 ? "Creator" : "Creators"}
                    </span>
                  </h3>
                  <p className="text-xs text-text-secondary mt-0.5">
                    Curated shortlist of creators saved for your brand's future collaborations and campaigns.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => dispatch(fetchSavedCreators())}
                  disabled={savedLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted border border-border-theme text-xs font-semibold text-text-secondary hover:text-foreground transition-colors cursor-pointer self-start sm:self-auto"
                >
                  <ArrowPathIcon className={`w-3.5 h-3.5 ${savedLoading ? "animate-spin" : ""}`} />
                  <span>Refresh List</span>
                </button>
              </div>

              {/* Error State with Retry */}
              {savedError && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl p-4 text-xs font-sans flex items-center justify-between gap-4">
                  <span>{typeof savedError === "string" ? savedError : "Failed to load saved creators. Please try again."}</span>
                  <button
                    type="button"
                    onClick={() => dispatch(fetchSavedCreators())}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-red-500 text-white text-xs font-semibold hover:bg-red-600 transition-colors shrink-0 cursor-pointer"
                  >
                    <ArrowPathIcon className="w-3.5 h-3.5" />
                    <span>Retry</span>
                  </button>
                </div>
              )}

              {/* Saved Creators Content */}
              {savedLoading ? (
                /* Loading Skeletons Grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <CreatorCardSkeleton key={idx} />
                  ))}
                </div>
              ) : savedCreators && savedCreators.length > 0 ? (
                /* Saved Creators Grid */
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                  {savedCreators.map((creator) => {
                    const cId = creator._id || creator.id;
                    const isSaving = Boolean(cId && savingId === cId.toString());
                    return (
                      <CreatorCard
                        key={cId}
                        creator={creator}
                        onViewProfile={handleOpenDetailModal}
                        isSaved={true}
                        isSaving={isSaving}
                        onToggleSave={handleToggleSave}
                        showRemoveButton={true}
                      />
                    );
                  })}
                </div>
              ) : !savedError ? (
                /* Empty State */
                <div className="bg-surface border border-border-theme rounded-2xl p-12 text-center shadow-xs space-y-4">
                  <div className="w-14 h-14 rounded-full bg-secondary/10 text-secondary flex items-center justify-center mx-auto">
                    <BookmarkIcon className="w-7 h-7" filled />
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-serif font-medium text-lg text-foreground">
                      No Saved Creators Yet
                    </h3>
                    <p className="text-xs text-text-secondary max-w-md mx-auto leading-relaxed">
                      You haven't saved any creators to your shortlist yet. Explore the marketplace and click the bookmark icon on any creator to save them here for quick access.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("discover")}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold tracking-wide transition-all cursor-pointer shadow-xs"
                  >
                    <span>Explore Marketplace →</span>
                  </button>
                </div>
              ) : null}
            </div>
          )}
        </main>
      </div>

      {/* Brand Creator Detail Modal */}
      <BrandCreatorDetailModal
        isOpen={isDetailModalOpen}
        onClose={handleCloseDetailModal}
        creatorId={selectedCreatorId}
      />
      {unlockError && !pendingProfileId && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm rounded-xl bg-red-50 dark:bg-red-950/90 border border-red-200 dark:border-red-800 px-4 py-3 shadow-lg flex items-start gap-3 text-xs text-red-700 dark:text-red-200">
          <span className="flex-1 font-medium">{unlockError}</span>
          <button
            type="button"
            onClick={() => setUnlockError(null)}
            className="text-red-500 hover:text-red-700 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
      <CreditConfirmationModal
        isOpen={Boolean(pendingProfileId)}
        onClose={() => {
          setPendingProfileId(null);
          setUnlockError(null);
        }}
        onConfirm={handleConfirmViewProfile}
        actionName="View Creator Profile"
        description="Viewing this creator's full profile will use 1 credit."
        creditCost={1}
        availableCredits={profileCreditBalance}
        isSubmitting={unlockingProfile}
        error={unlockError}
        upgradeHref="/brand/subscription/plans"
      />
    </div>
  );
}
