/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import axiosInstance from "@/lib/axios";
import {
  getCreatorProfile,
  createCreatorProfile,
  updateCreatorProfile,
  completeCreatorOnboarding,
} from "@/redux/creator/profile/profile_slice";
import { updateAuthUserName } from "@/redux/auth/auth_slice";
import {
  getPortfolios,
  deletePortfolioItem,
} from "@/redux/creator/portfolio/portfolio_slice";
import PortfolioFormModal from "@/components/creator/portfolio/PortfolioFormModal";
import YouTubeChannelSelectionModal from "@/components/creator/profile/YouTubeChannelSelectionModal";
import {
  getServices,
  deleteCreatorService,
} from "@/redux/creator/services/services_slice";
import ServiceFormModal, {
  getDeliverablesList,
  formatPrice,
  getPlatformLabel,
  getContentTypeLabel,
  ServiceCardCover,
} from "@/components/creator/services/ServiceFormModal";
import { uploadSingleImageApi } from "@/lib/upload";

// =========================================================
// ERROR FORMATTER HELPER
// =========================================================
function formatErrorMessage(err, fallback = "An unexpected error occurred.") {
  if (!err) return fallback;
  if (typeof err === "string") return err.trim() || fallback;
  if (typeof err === "object") {
    if (typeof err.message === "string" && err.message.trim()) {
      return err.message.trim();
    }
    if (typeof err.error === "string" && err.error.trim()) {
      return err.error.trim();
    }
    if (typeof err.msg === "string" && err.msg.trim()) {
      return err.msg.trim();
    }
  }
  return String(err) || fallback;
}

// =========================================================
// INSTAGRAM VALIDATION & NORMALIZATION HELPERS
// =========================================================
const INSTAGRAM_RESERVED_PATHS = new Set([
  "p",
  "reel",
  "reels",
  "tv",
  "stories",
  "explore",
  "direct",
  "accounts",
  "developer",
  "about",
  "legal",
  "help",
  "privacy",
  "terms",
  "support",
  "api",
  "directory",
  "emails",
  "guide",
  "login",
  "logout"
]);

function parseInstagramInput(input) {
  if (!input || typeof input !== "string") {
    return { isValid: false, username: "" };
  }
  const raw = input.trim();
  if (!raw) {
    return { isValid: false, username: "" };
  }

  let candidate = "";
  const isUrlLike =
    /^(https?:\/\/|[a-z0-9-]+\.[a-z0-9-]+|\/)/i.test(raw) ||
    raw.includes("/") ||
    raw.includes("://");

  if (isUrlLike) {
    let urlString = raw;
    if (!/^https?:\/\//i.test(urlString)) {
      urlString = `https://${urlString}`;
    }

    let parsedUrl;
    try {
      parsedUrl = new URL(urlString);
    } catch {
      return { isValid: false, username: "" };
    }

    const host = parsedUrl.hostname.toLowerCase();
    if (host !== "instagram.com" && host !== "www.instagram.com") {
      return { isValid: false, username: "" };
    }

    const segments = parsedUrl.pathname.split("/").filter(Boolean);
    if (segments.length === 0) {
      return { isValid: false, username: "" };
    }

    const firstSegment = segments[0].toLowerCase();
    if (INSTAGRAM_RESERVED_PATHS.has(firstSegment)) {
      return { isValid: false, username: "" };
    }

    if (segments.length > 1) {
      return { isValid: false, username: "" };
    }

    candidate = segments[0];
  } else {
    // Handle format: @username or username
    candidate = raw.replace(/^@+/, "").trim();
  }

  if (!candidate || candidate.length < 1 || candidate.length > 30) {
    return { isValid: false, username: "" };
  }

  // Instagram username rules: letters, digits, underscores, dots.
  // Cannot start or end with dot, no consecutive dots.
  if (!/^[a-zA-Z0-9._]+$/.test(candidate)) {
    return { isValid: false, username: "" };
  }

  if (candidate.startsWith(".") || candidate.endsWith(".") || candidate.includes("..")) {
    return { isValid: false, username: "" };
  }

  if (INSTAGRAM_RESERVED_PATHS.has(candidate.toLowerCase())) {
    return { isValid: false, username: "" };
  }

  return { isValid: true, username: candidate.toLowerCase() };
}

function normalizeInstagramUsername(input) {
  const { username } = parseInstagramInput(input);
  return username;
}

function isValidInstagramInput(input) {
  const { isValid } = parseInstagramInput(input);
  return isValid;
}

function resolveOnboardingFacebookUrl(account) {
  if (!account || typeof account !== "object") return "";
  if (typeof account.pageUrl === "string" && account.pageUrl.trim()) {
    return account.pageUrl.trim();
  }
  if (typeof account.username === "string" && account.username.trim()) {
    return `https://facebook.com/${account.username.trim()}`;
  }
  if (typeof account.pageId === "string" && account.pageId.trim()) {
    return `https://facebook.com/${account.pageId.trim()}`;
  }
  return "";
}

// =========================================================
// CREATOR TAXONOMY & CONSTANTS
// =========================================================
const CATEGORIES = [
  {
    id: "fashion-luxury",
    name: "Fashion & Luxury",
    desc: "Haute couture, streetwear, designer styling & luxury goods",
    icon: SparklesIcon,
  },
  {
    id: "beauty-skincare",
    name: "Beauty & Skincare",
    desc: "Cosmetics, dermatology, routines, makeup & glam",
    icon: HeartIcon,
  },
  {
    id: "travel-lifestyle",
    name: "Travel & Lifestyle",
    desc: "Destinations, stays, city guides & aesthetic living",
    icon: GlobeIcon,
  },
  {
    id: "tech-gaming",
    name: "Tech & Gaming",
    desc: "Gadgets, PC setups, consoles, apps, AI & gameplay",
    icon: DeviceIcon,
  },
  {
    id: "fitness-wellness",
    name: "Fitness & Wellness",
    desc: "Workouts, nutrition, mindfulness & healthy lifestyle",
    icon: BoltIcon,
  },
  {
    id: "food-culinary",
    name: "Food & Culinary",
    desc: "Recipes, cafes, food reviews, cooking & baking",
    icon: UtensilsIcon,
  },
  {
    id: "apparel-lifestyle",
    name: "Apparel & Lifestyle",
    desc: "Everyday fits, activewear, capsule closets & accessories",
    icon: TagIcon,
  },
  {
    id: "photography",
    name: "Photography",
    desc: "Portraits, landscapes, editorial shoots & camera gear",
    icon: CameraIcon,
  },
  {
    id: "video-reels",
    name: "Video & Reels",
    desc: "Short-form video, TikToks, Reels, cinematics & vlogs",
    icon: VideoCameraIcon,
  },
  {
    id: "art-design",
    name: "Art & Design",
    desc: "Digital art, illustrations, UX/UI, pottery & creative works",
    icon: PaletteIcon,
  },
  {
    id: "other",
    name: "Other",
    desc: "Education, business, comedy, music & creative categories",
    icon: SquaresIcon,
  },
];

const POPULAR_LOCATIONS = [
  "Mumbai, Maharashtra",
  "Delhi NCR, India",
  "Bengaluru, Karnataka",
  "Hyderabad, Telangana",
  "Pune, Maharashtra",
  "Goa, India",
  "Remote / Worldwide",
];

const SUGGESTED_KEYWORDS = [
  "fashion",
  "styling",
  "streetwear",
  "beauty",
  "skincare",
  "lifestyle",
  "tech reviews",
  "gaming",
  "fitness",
  "travel",
  "foodie",
  "ugc",
  "reels",
  "cinematic",
];

// 4-Step Onboarding Definition matching user requirement
const STEPS_META = [
  { number: 1, title: "Profile Info", subtitle: "Identity & Demographics" },
  { number: 2, title: "Portfolio", subtitle: "Visual Showcase" },
  { number: 3, title: "Services", subtitle: "Packages & Rates" },
  { number: 4, title: "Payment Details", subtitle: "Payout & Complete" },
];

const GENDER_OPTIONS = [
  { id: "male", label: "Male", desc: "He / Him" },
  { id: "female", label: "Female", desc: "She / Her" },
  { id: "non-binary", label: "Non-binary", desc: "They / Them / Enby" },
  { id: "other", label: "Other", desc: "Self-described identity" },
  { id: "prefer_not_to_say", label: "Prefer not to say", desc: "Keep private" },
];

const POPULAR_LANGUAGES = [
  "English",
  "Hindi",
  "Spanish",
  "French",
  "German",
  "Arabic",
  "Bengali",
  "Portuguese",
  "Russian",
  "Japanese",
  "Korean",
  "Italian",
  "Punjabi",
  "Marathi",
  "Telugu",
  "Tamil",
  "Gujarati",
  "Urdu",
  "Kannada",
  "Malayalam",
];

const ETHNICITY_OPTIONS = [
  "Asian / South Asian",
  "Asian / East Asian",
  "Asian / Southeast Asian",
  "Black / African descent",
  "Hispanic / Latino",
  "Middle Eastern / North African",
  "White / Caucasian",
  "Indigenous / Native",
  "Mixed / Multiracial",
];

// =========================================================
// SVG ICONS
// =========================================================
function SparklesIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
    </svg>
  );
}

function HeartIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 8.25c0-2.485-2.099-4.5-4.688-4.5-1.935 0-3.597 1.126-4.312 2.733-.715-1.607-2.377-2.733-4.313-2.733C5.1 3.75 3 5.765 3 8.25c0 7.22 9 12 9 12s9-4.78 9-12z" />
    </svg>
  );
}

function GlobeIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18zM2.25 12h19.5M12 2.25a15.3 15.3 0 014.5 9.75 15.3 15.3 0 01-4.5 9.75 15.3 15.3 0 01-4.5-9.75A15.3 15.3 0 0112 2.25z" />
    </svg>
  );
}

function DeviceIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 1.5H8.25A2.25 2.25 0 006 3.75v16.5a2.25 2.25 0 002.25 2.25h7.5A2.25 2.25 0 0018 20.25V3.75a2.25 2.25 0 00-2.25-2.25H13.5m-3 0V3h3V1.5m-3 0h3m-3 18.75h3" />
    </svg>
  );
}

function BoltIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 13.5l10.5-11.25L12 10.5h8.25L9.75 21.75 12 13.5H3.75z" />
    </svg>
  );
}

function UtensilsIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25" />
    </svg>
  );
}

function TagIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.568 3H5.25A2.25 2.25 0 003 5.25v4.318c0 .597.237 1.17.659 1.591l9.581 9.581c.699.699 1.78.872 2.607.386l5.411-3.188c.826-.487 1.07-1.523.582-2.35l-7.69-13.06A2.25 2.25 0 0012.39 3H9.568z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 6h.008v.008H6V6z" />
    </svg>
  );
}

function CameraIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
    </svg>
  );
}

function VideoCameraIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 10.5l4.72-4.72a.75.75 0 011.28.53v11.38a.75.75 0 01-1.28.53l-4.72-4.72M4.5 18.75h9a2.25 2.25 0 002.25-2.25v-9a2.25 2.25 0 00-2.25-2.25h-9A2.25 2.25 0 002.25 7.5v9a2.25 2.25 0 002.25 2.25z" />
    </svg>
  );
}

function PaletteIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.098 19.902a3.75 3.75 0 005.304 0l6.401-6.402M6.75 21A3.75 3.75 0 013 17.25V4.125C3 3.504 3.504 3 4.125 3h5.25c.621 0 1.125.504 1.125 1.125v4.072M6.75 21a3.75 3.75 0 003.75-3.75V8.197M6.75 21h13.125c.621 0 1.125-.504 1.125-1.125v-5.25c0-.621-.504-1.125-1.125-1.125h-4.072M10.5 8.197l2.88-2.88c.433-.432 1.09-.537 1.62-.252l2.365 1.272a1.875 1.875 0 01.99 1.65v.213" />
    </svg>
  );
}

function SquaresIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.75 6A2.25 2.25 0 016 3.75h2.25A2.25 2.25 0 0110.5 6v2.25a2.25 2.25 0 01-2.25 2.25H6a2.25 2.25 0 01-2.25-2.25V6zM3.75 15.75A2.25 2.25 0 016 13.5h2.25a2.25 2.25 0 012.25 2.25V18a2.25 2.25 0 01-2.25 2.25H6A2.25 2.25 0 013.75 18v-2.25zM13.5 6a2.25 2.25 0 012.25-2.25H18A2.25 2.25 0 0120.25 6v2.25A2.25 2.25 0 0118 10.5h-2.25a2.25 2.25 0 01-2.25-2.25V6zM13.5 15.75a2.25 2.25 0 012.25-2.25H18a2.25 2.25 0 012.25 2.25V18A2.25 2.25 0 0118 20.25h-2.25A2.25 2.25 0 0113.5 18v-2.25z" />
    </svg>
  );
}

function CalendarIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5" />
    </svg>
  );
}

function MapPinIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
    </svg>
  );
}

function CheckIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}

function ArrowRightIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3" />
    </svg>
  );
}

function ArrowLeftIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
    </svg>
  );
}

function PlusIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  );
}

function XMarkIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function PencilIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
    </svg>
  );
}

function TrashIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  );
}

function InstagramIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
    </svg>
  );
}

function YoutubeIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
    </svg>
  );
}

function FacebookIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function TiktokIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M12.525 9.072v3.655c.677.305 1.428.483 2.222.483 2.879 0 5.214-2.335 5.214-5.214 0-.17-.01-.339-.028-.505A7.473 7.473 0 0023 6.002a7.483 7.483 0 01-4.23 1.205 5.225 5.225 0 00-3.771-1.608 5.214 5.214 0 00-5.214 5.214c0 .35.035.692.102 1.022-4.328-.217-8.167-2.29-10.736-5.441a5.187 5.187 0 00-.706 2.623c0 1.808.92 3.404 2.319 4.339a5.176 5.176 0 01-2.361-.652v.066c0 2.525 1.797 4.632 4.182 5.111a5.244 5.244 0 01-2.355.089c.663 2.07 2.587 3.577 4.869 3.619A10.46 10.46 0 010 20.354 14.75 14.75 0 007.981 22.69c9.577 0 14.815-7.933 14.815-14.815 0-.226-.005-.451-.015-.675A10.584 10.584 0 0024 4.557a10.373 10.373 0 01-3.003.823 5.24 5.24 0 002.3-2.893 10.457 10.457 0 01-3.32 1.269A5.204 5.204 0 0016.155 2c-2.879 0-5.214 2.335-5.214 5.214 0 .409.046.807.133 1.189A14.78 14.78 0 011.644 3.737a5.215 5.215 0 001.613 6.953 5.174 5.174 0 01-2.36-.652v.065c0 2.526 1.797 4.633 4.182 5.112a5.228 5.228 0 01-2.355.089c.663 2.07 2.587 3.577 4.869 3.619A10.46 10.46 0 010 20.354z" />
    </svg>
  );
}

function XTwitterIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function UserIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  );
}

function CreditCardIcon({ className = "w-5 h-5 text-neutral-400" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <rect x="2" y="5" width="20" height="14" rx="2.5" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  );
}

function getPlatformIcon(platform) {
  switch (platform) {
    case "instagram":
      return <InstagramIcon className="w-3.5 h-3.5 text-pink-500" />;
    case "youtube":
      return <YoutubeIcon className="w-3.5 h-3.5 text-red-500" />;
    case "tiktok":
      return <TiktokIcon className="w-3.5 h-3.5 text-foreground" />;
    case "facebook":
      return <FacebookIcon className="w-3.5 h-3.5 text-blue-600" />;
    case "multiple":
      return <SquaresIcon className="w-3.5 h-3.5 text-secondary" />;
    case "website":
      return <GlobeIcon className="w-3.5 h-3.5 text-secondary" />;
    default:
      return <SparklesIcon className="w-3.5 h-3.5 text-secondary" />;
  }
}

// =========================================================
// MAIN CREATOR ONBOARDING COMPONENT
// =========================================================
export default function CreatorOnboarding() {
  const router = useRouter();
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth || {});
  const { profile } = useSelector((state) => state.profile || {});
  const { portfolios } = useSelector((state) => state.portfolio || {});
  const { services } = useSelector((state) => state.services || {});

  const searchParams = useSearchParams();
  const pathname = usePathname();
  const lastProcessedQueryRef = useRef("");

  // Instagram connection & verification state
  const [connectedInstagramAccount, setConnectedInstagramAccount] = useState(null);
  const [isLoadingInstagram, setIsLoadingInstagram] = useState(true);
  const [isConnectingInstagram, setIsConnectingInstagram] = useState(false);
  const [instagramFeedback, setInstagramFeedback] = useState(null);

  // Multiple Instagram accounts selection state
  const [selectableAccounts, setSelectableAccounts] = useState([]);
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [pendingSelectionTicket, setPendingSelectionTicket] = useState(null);
  const [isLoadingSelectableAccounts, setIsLoadingSelectableAccounts] = useState(false);
  const [isSelectingAccount, setIsSelectingAccount] = useState(false);
  const [isSelectionModalOpen, setIsSelectionModalOpen] = useState(false);

  // Facebook connection & verification state
  const [connectedFacebookAccount, setConnectedFacebookAccount] = useState(null);
  const [facebookPersonalProfile, setFacebookPersonalProfile] = useState(null);
  const [connectedFacebookPages, setConnectedFacebookPages] = useState([]);
  const [isLoadingFacebook, setIsLoadingFacebook] = useState(true);
  const [isConnectingFacebook, setIsConnectingFacebook] = useState(false);
  const [facebookFeedback, setFacebookFeedback] = useState(null);

  // YouTube connection & verification state
  const [connectedYouTubeChannels, setConnectedYouTubeChannels] = useState([]);
  const [youtubeConnection, setYoutubeConnection] = useState(null);
  const [isLoadingYouTube, setIsLoadingYouTube] = useState(true);
  const [isConnectingYouTube, setIsConnectingYouTube] = useState(false);
  const [isRefreshingYouTube, setIsRefreshingYouTube] = useState(false);
  const [isDisconnectingYouTube, setIsDisconnectingYouTube] = useState(false);
  const [youtubeFeedback, setYoutubeFeedback] = useState(null);
  const [isYouTubeSelectionModalOpen, setIsYouTubeSelectionModalOpen] = useState(false);

  // Current onboarding step (1 = Profile Info, 2 = Portfolio, 3 = Services, 4 = Payment Details)
  const [currentStep, setCurrentStep] = useState(1);

  // Consolidated Step 1 form data (Basic Info + Demographics)
  const [payoutDetails, setPayoutDetails] = useState({
    upiId: "",
    bankAccount: {
      accountHolderName: "",
      accountNumber: "",
      ifscCode: "",
      bankName: "",
    },
  });
  const [formData, setFormData] = useState({
    name: "",
    profileImage: "",
    title: "",
    bio: "",
    category: "",
    keywords: [],
    location: "",
    socialLinks: {
      instagram: "",
      youtube: "",
      facebook: "",
      tiktok: "",
      twitter: "",
      website: "",
    },
    dob: "",
    gender: "",
    languages: [],
    ethnicity: "",
  });

  // Step 4: Card form refs & verification state (PCI-compliant: no raw card/CVC stored in React state/Redux/DB)
  const cardNumberRef = useRef(null);
  const cardExpiryRef = useRef(null);
  const cardCvcRef = useRef(null);
  const [isVerifyingCard, setIsVerifyingCard] = useState(false);
  const [cardVerifyStatus, setCardVerifyStatus] = useState(null);

  // Step 4: Transient input formatters (format directly in DOM, never persist raw values)
  const handleCardNumberInput = (e) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 16);
    const formatted = raw.match(/.{1,4}/g)?.join(" ") || raw;
    e.target.value = formatted;
  };

  const handleExpiryInput = (e) => {
    const raw = e.target.value.replace(/\D/g, "").slice(0, 4);
    if (raw.length >= 3) {
      e.target.value = raw.slice(0, 2) + " / " + raw.slice(2);
    } else {
      e.target.value = raw;
    }
  };

  const handleCvcInput = (e) => {
    e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4);
  };

  // Step 4: Card verification handler
  const handleVerifyCard = (e) => {
    if (e) e.preventDefault();
    setCardVerifyStatus(null);

    const rawNumber = cardNumberRef.current?.value?.replace(/\s+/g, "") || "";
    const rawExpiry = cardExpiryRef.current?.value?.replace(/\s+/g, "") || "";
    const rawCvc = cardCvcRef.current?.value?.replace(/\s+/g, "") || "";

    if (!rawNumber || rawNumber.length < 15) {
      setCardVerifyStatus({
        type: "error",
        message: "Please enter a valid card number (15 or 16 digits).",
      });
      return;
    }

    if (!rawExpiry || !rawExpiry.includes("/")) {
      setCardVerifyStatus({
        type: "error",
        message: "Please enter a valid expiry date (MM / YY).",
      });
      return;
    }

    const [month, year] = rawExpiry.split("/").map((s) => s.trim());
    const numMonth = parseInt(month, 10);
    if (isNaN(numMonth) || numMonth < 1 || numMonth > 12) {
      setCardVerifyStatus({
        type: "error",
        message: "Please enter a valid expiration month (01–12).",
      });
      return;
    }

    if (!year || year.length !== 2) {
      setCardVerifyStatus({
        type: "error",
        message: "Please enter a valid 2-digit expiration year (YY).",
      });
      return;
    }

    if (!rawCvc || rawCvc.length < 3) {
      setCardVerifyStatus({
        type: "error",
        message: "Please enter a valid 3 or 4-digit CVC code.",
      });
      return;
    }

    // Connect only to a supported secure payment-provider flow; report status cleanly if not configured
    setIsVerifyingCard(true);
    setTimeout(() => {
      setIsVerifyingCard(false);
      setCardVerifyStatus({
        type: "notice",
        message:
          "Stripe card verification is not configured on this environment. CreatorLink is currently integrated with Razorpay Test Mode. You can proceed with Complete Onboarding below.",
      });
    }, 600);
  };

  // Fetch connected Instagram account details
  const fetchConnectedInstagramAccount = useCallback(() => {
    return axiosInstance
      .get("/creator/instagram/account")
      .then((res) => {
        const account = res.data?.data?.account;
        if (account && account.status === "CONNECTED") {
          setConnectedInstagramAccount(account);
          setFormData((prev) => {
            if (!prev.socialLinks.instagram) {
              return {
                ...prev,
                socialLinks: {
                  ...prev.socialLinks,
                  instagram: `https://instagram.com/${account.username}`
                }
              };
            }
            return prev;
          });
        } else {
          setConnectedInstagramAccount(null);
        }
      })
      .catch(() => {
        setConnectedInstagramAccount(null);
      })
      .finally(() => {
        setIsLoadingInstagram(false);
      });
  }, []);

  // Fetch connected Facebook account details
  const fetchConnectedFacebookAccount = useCallback(() => {
    return axiosInstance
      .get("/creator/facebook/account")
      .then((res) => {
        const data = res.data?.data || {};
        const legacyAccount = data.account && data.account.status !== "DISCONNECTED" ? data.account : null;
        const pages = Array.isArray(data.connectedPages)
          ? data.connectedPages.filter((page) => page && page.status !== "DISCONNECTED")
          : legacyAccount
          ? [legacyAccount]
          : [];
        const personalProfile =
          data.personalProfile && data.personalProfile.status !== "DISCONNECTED"
            ? data.personalProfile
            : null;

        const primaryPage =
          pages.find((page) => page.status === "CONNECTED" && page.pageId) ||
          (legacyAccount?.status === "CONNECTED" && legacyAccount?.pageId ? legacyAccount : null) ||
          pages[0] ||
          legacyAccount ||
          null;

        setConnectedFacebookPages(pages);
        setFacebookPersonalProfile(personalProfile);

        if (primaryPage) {
          setConnectedFacebookAccount(primaryPage);
          if (primaryPage.status === "CONNECTED") {
            const verifiedFbUrl = resolveOnboardingFacebookUrl(primaryPage);
            if (verifiedFbUrl) {
              setFormData((prev) => ({
                ...prev,
                socialLinks: {
                  ...prev.socialLinks,
                  facebook: verifiedFbUrl,
                },
              }));
            }
          }
        } else {
          setConnectedFacebookAccount(null);
        }

        return {
          account: primaryPage,
          connectedPages: pages,
          personalProfile,
        };
      })
      .catch(() => {
        setConnectedFacebookAccount(null);
        setConnectedFacebookPages([]);
        setFacebookPersonalProfile(null);
        return null;
      })
      .finally(() => {
        setIsLoadingFacebook(false);
      });
  }, []);

  const fetchConnectedYouTubeAccount = useCallback(() => {
    setIsLoadingYouTube(true);
    return axiosInstance
      .get("/creator/youtube/account")
      .then((res) => {
        const data = res.data?.data || {};
        const channels = Array.isArray(data.channels) ? data.channels : [];
        const conn = data.connection || null;
        setConnectedYouTubeChannels(channels);
        setYoutubeConnection(conn);

        const primary = channels.find((c) => c.status === "CONNECTED") || channels[0] || null;
        if (primary && primary.status === "CONNECTED" && primary.channelId) {
          const ytUrl = primary.customUrl
            ? `https://youtube.com/${primary.customUrl.replace(/^\/+/, "")}`
            : `https://youtube.com/channel/${primary.channelId}`;
          setFormData((prev) => ({
            ...prev,
            socialLinks: {
              ...prev.socialLinks,
              youtube: prev.socialLinks.youtube || ytUrl,
            },
          }));
        }
        return { connection: conn, channels };
      })
      .catch(() => {
        setConnectedYouTubeChannels([]);
        setYoutubeConnection(null);
        return null;
      })
      .finally(() => {
        setIsLoadingYouTube(false);
      });
  }, []);

  // Fetch Instagram, Facebook & YouTube connections on mount
  useEffect(() => {
    fetchConnectedInstagramAccount();
    fetchConnectedFacebookAccount();
    fetchConnectedYouTubeAccount();
  }, [fetchConnectedInstagramAccount, fetchConnectedFacebookAccount, fetchConnectedYouTubeAccount]);

  // Handle Meta OAuth redirect back to Creator Onboarding
  useEffect(() => {
    if (!searchParams) return;
    const instagramStatus = searchParams.get("instagram");
    const facebookStatus = searchParams.get("facebook");
    const youtubeStatus = searchParams.get("youtube");
    if (!instagramStatus && !facebookStatus && !youtubeStatus) return;

    const currentQueryKey = searchParams.toString();
    if (lastProcessedQueryRef.current === currentQueryKey) return;
    lastProcessedQueryRef.current = currentQueryKey;

    if (instagramStatus === "success") {
      const rawUser = searchParams.get("username")?.trim();
      setInstagramFeedback({
        type: "success",
        message: rawUser
          ? `Instagram account @${rawUser.replace(/^@/, "")} connected successfully!`
          : "Instagram account connected successfully!"
      });
      fetchConnectedInstagramAccount();
    } else if (instagramStatus === "cancelled") {
      setInstagramFeedback({
        type: "warning",
        message: "Instagram connection was cancelled. Verification is required to proceed."
      });
    } else if (instagramStatus === "multiple_accounts") {
      const ticket = searchParams.get("ticket");
      if (ticket) {
        setPendingSelectionTicket(ticket);
        setSelectedAccountId("");
        setSelectableAccounts([]);
        setIsLoadingSelectableAccounts(true);
        setIsSelectionModalOpen(true);
        setInstagramFeedback(null);

        axiosInstance
          .post("/creator/instagram/pending-accounts", { ticket })
          .then((res) => {
            const accounts = res.data?.data?.accounts;
            if (Array.isArray(accounts) && accounts.length > 0) {
              setSelectableAccounts(accounts);
            } else {
              setIsSelectionModalOpen(false);
              setInstagramFeedback({
                type: "warning",
                message: "No eligible Instagram accounts found in the selection session. Please reconnect."
              });
            }
          })
          .catch((err) => {
            console.error("Failed to load selectable Instagram accounts:", err);
            setIsSelectionModalOpen(false);
            const errorMsg =
              err.response?.data?.message ||
              "Failed to load eligible Instagram accounts. Please try reconnecting.";
            setInstagramFeedback({
              type: "warning",
              message: errorMsg
            });
          })
          .finally(() => {
            setIsLoadingSelectableAccounts(false);
          });
      } else {
        setInstagramFeedback({
          type: "warning",
          message: "Multiple Instagram Professional accounts were found. Please ensure only one professional account is linked to your Facebook page."
        });
      }
    } else if (instagramStatus === "error") {
      const msg = searchParams.get("message")?.trim();
      setInstagramFeedback({
        type: "error",
        message: msg || "Instagram authorization failed. Please try again."
      });
    }

    if (facebookStatus === "connected" || facebookStatus === "profile_connected") {
      fetchConnectedFacebookAccount().then((fbResult) => {
        if (!fbResult) return;
        const hasActivePage =
          fbResult.connectedPages?.some((page) => page.status === "CONNECTED" && page.pageId) ||
          (fbResult.account?.status === "CONNECTED" && fbResult.account?.pageId);
        if (hasActivePage) {
          setFacebookFeedback({
            type: "success",
            message:
              fbResult.connectedPages?.length > 1
                ? `Facebook Profile and ${fbResult.connectedPages.length} Facebook Pages connected successfully!`
                : "Facebook Profile and Page connected successfully!"
          });
        } else if (fbResult.personalProfile?.status === "CONNECTED") {
          setFacebookFeedback({
            type: "warning",
            message: "Personal Facebook Profile connected, but no Facebook Pages were authorized. Re-authorize and select at least one Facebook Page to complete onboarding."
          });
        } else {
          setFacebookFeedback({
            type: "success",
            message: "Facebook connection updated!"
          });
        }
      });
    } else if (facebookStatus === "partial") {
      const connectedCount = searchParams.get("connected");
      const failedCount = searchParams.get("failed");
      const msg = searchParams.get("message")?.trim();
      fetchConnectedFacebookAccount();
      setFacebookFeedback({
        type: "warning",
        message:
          `Connected ${connectedCount || "some"} Facebook Page(s), but ${failedCount || "1"} could not be linked` +
          (msg ? `: ${msg}` : ".")
      });
    } else if (facebookStatus === "cancelled") {
      setFacebookFeedback({
        type: "warning",
        message: "Facebook connection was cancelled. Facebook connection is required to proceed."
      });
    } else if (facebookStatus === "error") {
      const msg = searchParams.get("message")?.trim();
      setFacebookFeedback({
        type: "error",
        message: msg || "Facebook authorization failed. Please try again."
      });
    }

    if (youtubeStatus === "connected") {
      const channelTitle = searchParams.get("channelTitle")?.trim();
      fetchConnectedYouTubeAccount();
      setYoutubeFeedback({
        type: "success",
        message: channelTitle
          ? `YouTube channel "${channelTitle}" connected successfully!`
          : "YouTube channel connected successfully!"
      });
    } else if (youtubeStatus === "multiple_channels") {
      setIsYouTubeSelectionModalOpen(true);
    } else if (youtubeStatus === "cancelled") {
      setYoutubeFeedback({
        type: "warning",
        message: "YouTube connection was cancelled. At least one connected YouTube channel is required to proceed."
      });
    } else if (youtubeStatus === "error") {
      const msg = searchParams.get("message")?.trim();
      setYoutubeFeedback({
        type: "error",
        message: msg || "YouTube authorization failed. Please try again."
      });
    }

    const params = new URLSearchParams(searchParams.toString());
    params.delete("instagram");
    params.delete("facebook");
    params.delete("youtube");
    params.delete("channelTitle");
    params.delete("username");
    params.delete("page");
    params.delete("connected");
    params.delete("failed");
    params.delete("message");
    params.delete("ticket");
    const newQuery = params.toString();
    const cleanUrl = newQuery ? `${pathname}?${newQuery}` : pathname;
    router.replace(cleanUrl, { scroll: false });
  }, [searchParams, router, pathname, fetchConnectedInstagramAccount, fetchConnectedFacebookAccount, fetchConnectedYouTubeAccount]);

  // Handle account selection when multiple Instagram accounts are returned
  const handleConfirmAccountSelection = async () => {
    if (!pendingSelectionTicket || !selectedAccountId) return;
    setIsSelectingAccount(true);
    try {
      const res = await axiosInstance.post("/creator/instagram/select-account", {
        ticket: pendingSelectionTicket,
        selectedAccountId,
        origin: "onboarding"
      });
      setIsSelectionModalOpen(false);
      setPendingSelectionTicket(null);
      setSelectableAccounts([]);
      const connectedUser = res.data?.data?.account?.username;
      setInstagramFeedback({
        type: "success",
        message: connectedUser
          ? `Instagram account @${connectedUser} connected successfully!`
          : "Instagram account connected successfully!"
      });
      await fetchConnectedInstagramAccount();
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.message ||
        "Failed to select Instagram account. Please try reconnecting.";
      setInstagramFeedback({
        type: "error",
        message: errorMsg
      });
    } finally {
      setIsSelectingAccount(false);
    }
  };

  // Initiate Instagram OAuth flow with origin=onboarding
  const handleConnectInstagram = async () => {
    setIsConnectingInstagram(true);
    setInstagramFeedback(null);
    try {
      const res = await axiosInstance.get("/creator/instagram/connect?origin=onboarding");
      const authUrl = res.data?.data?.authUrl;
      if (!authUrl) {
        throw new Error("Authorization URL was not returned by server.");
      }
      window.location.href = authUrl;
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.message ||
        "Failed to initiate Instagram connection. Please try again.";
      setInstagramFeedback({
        type: "error",
        message: errorMsg
      });
      setIsConnectingInstagram(false);
    }
  };

  // Initiate Facebook OAuth flow with origin=onboarding
  const handleConnectFacebook = async () => {
    setIsConnectingFacebook(true);
    setFacebookFeedback(null);
    try {
      const res = await axiosInstance.get("/creator/facebook/connect?origin=onboarding");
      const authUrl = res.data?.data?.authUrl;
      if (!authUrl || typeof authUrl !== "string") {
        throw new Error("Authorization URL was not returned by server.");
      }
      window.location.href = authUrl;
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.message ||
        "Failed to initiate Facebook connection. Please try again.";
      setFacebookFeedback({
        type: "error",
        message: errorMsg
      });
      setIsConnectingFacebook(false);
    }
  };

  const handleConnectYouTube = async () => {
    setIsConnectingYouTube(true);
    setYoutubeFeedback(null);
    try {
      const res = await axiosInstance.get("/creator/youtube/connect?origin=onboarding");
      const authUrl = res.data?.data?.authUrl;
      if (!authUrl || typeof authUrl !== "string") {
        throw new Error("Authorization URL was not returned by server.");
      }
      window.location.href = authUrl;
    } catch (err) {
      const errorMsg =
        err.response?.data?.message ||
        err.message ||
        "Failed to initiate YouTube connection. Please try again.";
      setYoutubeFeedback({
        type: "error",
        message: errorMsg
      });
      setIsConnectingYouTube(false);
    }
  };

  const handleRefreshYouTube = async () => {
    setIsRefreshingYouTube(true);
    setYoutubeFeedback(null);
    try {
      await axiosInstance.post("/creator/youtube/refresh");
      await fetchConnectedYouTubeAccount();
      setYoutubeFeedback({
        type: "success",
        message: "YouTube channel metrics refreshed."
      });
    } catch (err) {
      setYoutubeFeedback({
        type: "error",
        message: err?.response?.data?.message || "Failed to refresh YouTube metrics."
      });
    } finally {
      setIsRefreshingYouTube(false);
    }
  };

  const handleDisconnectYouTube = async (channelId = null) => {
    setIsDisconnectingYouTube(true);
    setYoutubeFeedback(null);
    try {
      if (channelId && connectedYouTubeChannels.length > 1) {
        await axiosInstance.delete(`/creator/youtube/channels/${channelId}`);
      } else {
        await axiosInstance.delete("/creator/youtube/connection");
      }
      await fetchConnectedYouTubeAccount();
      setFormData((prev) => ({
        ...prev,
        socialLinks: {
          ...prev.socialLinks,
          youtube: "",
        },
      }));
      setYoutubeFeedback({
        type: "success",
        message: channelId && connectedYouTubeChannels.length > 1
          ? "YouTube channel disconnected."
          : "YouTube account disconnected.",
      });
    } catch (err) {
      setYoutubeFeedback({
        type: "error",
        message: err?.response?.data?.message || "Failed to disconnect YouTube."
      });
    } finally {
      setIsDisconnectingYouTube(false);
    }
  };

  // Profile image upload state
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState(null);
  const fileInputRef = useRef(null);

  // Tag inputs & search
  const [keywordInput, setKeywordInput] = useState("");
  const [languageInput, setLanguageInput] = useState("");

  const [validationError, setValidationError] = useState(null);
  const [errorScrollTrigger, setErrorScrollTrigger] = useState(0);
  const errorBannerRef = useRef(null);
  const errorAnchorRef = useRef(null);

  const scrollToErrorBanner = useCallback(() => {
    requestAnimationFrame(() => {
      setTimeout(() => {
        const target = errorBannerRef.current || errorAnchorRef.current;
        if (!target) return;

        try {
          const rect = target.getBoundingClientRect();
          const headerOffset = 100; // ensures clearance below any sticky/fixed header
          const currentY =
            window.pageYOffset !== undefined ? window.pageYOffset : window.scrollY;
          const targetY = currentY + rect.top - headerOffset;

          window.scrollTo({
            top: Math.max(0, targetY),
            behavior: "smooth",
          });
        } catch {
          target.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        }
      }, 50);
    });
  }, []);

  const triggerValidationError = useCallback(
    (message) => {
      setValidationError(message);
      if (message) {
        setErrorScrollTrigger((prev) => prev + 1);
        scrollToErrorBanner();
      }
    },
    [scrollToErrorBanner]
  );

  useEffect(() => {
    if (validationError) {
      scrollToErrorBanner();
    }
  }, [validationError, errorScrollTrigger, scrollToErrorBanner]);

  const [saveSuccessMessage, setSaveSuccessMessage] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Modals state
  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);

  const [isInitialLoading, setIsInitialLoading] = useState(true);
  const [initialLoadError, setInitialLoadError] = useState(null);
  const [deletingProjectId, setDeletingProjectId] = useState(null);
  const [deletingServiceId, setDeletingServiceId] = useState(null);
  const isMountedRef = useRef(true);

  // Keep name pre-filled from user if formData.name is not yet set
  useEffect(() => {
    if (user?.name && !formData.name) {
      setFormData((prev) => ({ ...prev, name: user.name }));
    }
  }, [user, formData.name]);

  // Step completion status derived from actual saved Redux data
  const hasValidSavedSocialLink = Boolean(
    profile?.socialLinks &&
      Object.values(profile.socialLinks).some(
        (link) => typeof link === "string" && link.trim().length > 0
      )
  );

  const isStep1Done = Boolean(
    profile &&
      typeof profile.title === "string" &&
      profile.title.trim().length > 0 &&
      typeof profile.bio === "string" &&
      profile.bio.trim().length > 0 &&
      typeof profile.category === "string" &&
      profile.category.trim().length > 0 &&
      Array.isArray(profile.keywords) &&
      profile.keywords.length > 0 &&
      typeof profile.location === "string" &&
      profile.location.trim().length > 0 &&
      profile.dob &&
      typeof profile.gender === "string" &&
      profile.gender.trim().length > 0 &&
      Array.isArray(profile.languages) &&
      profile.languages.length > 0 &&
      hasValidSavedSocialLink
  );

  const isStep2Done = Array.isArray(portfolios) && portfolios.length > 0;

  const isStep3Done =
    Array.isArray(services) &&
    services.some((s) => s && (s._id || s.id) && s.isActive !== false);

  const isStep4Done = Boolean(profile?.isOnboarded);

  const isStepCompleted = (stepNumber) => {
    switch (stepNumber) {
      case 1:
        return isStep1Done;
      case 2:
        return isStep2Done;
      case 3:
        return isStep3Done;
      case 4:
        return isStep4Done;
      default:
        return false;
    }
  };

  // Image upload handler
  const handleImageFileSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setImageUploadError("Please upload a valid image file (JPEG, PNG, or WebP).");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setImageUploadError("Image size must be less than 5 MB.");
      return;
    }

    setImageUploadError(null);
    setIsUploadingImage(true);

    try {
      const uploadRes = await uploadSingleImageApi(file, "creatorlink/profiles");
      const uploadedUrl =
        uploadRes?.url ||
        uploadRes?.secure_url ||
        uploadRes?.data?.url ||
        uploadRes?.data?.secure_url;

      if (uploadedUrl) {
        setFormData((prev) => ({ ...prev, profileImage: uploadedUrl }));
        // If profile already exists, update immediately
        if (profile && (profile._id || profile.id)) {
          dispatch(updateCreatorProfile({ profileImage: uploadedUrl }));
        }
      } else {
        setImageUploadError("Could not retrieve uploaded image URL.");
      }
    } catch {
      setImageUploadError("Failed to upload profile picture. Please try again.");
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  // Populate data when loaded from backend
  const applyInitialDataResults = useCallback(
    ([profileResult, portfoliosResult, servicesResult]) => {
      if (!isMountedRef.current) return;

      let pStep1Done = false;
      let pStep2Done = false;
      let pStep3Done = false;

      // 1. Profile response
      if (profileResult.status === "fulfilled") {
        const p = profileResult.value?.data || profileResult.value;
        if (p) {
          if (p.isOnboarded) {
            router.replace("/creator/dashboard");
            return;
          }

          setFormData((prev) => {
            
            let formattedDob = prev.dob || "";
            if (p.dob) {
              const d = new Date(p.dob);
              if (!Number.isNaN(d.getTime())) {
                formattedDob = d.toISOString().split("T")[0];
              }
            }

            return {
              name: p.user?.name || user?.name || prev.name || "",
              profileImage: p.profileImage || prev.profileImage || "",
              title: p.title || prev.title || "",
              bio: p.bio || prev.bio || "",
              category: p.category || prev.category || "",
              keywords:
                Array.isArray(p.keywords) && p.keywords.length > 0
                  ? p.keywords
                  : prev.keywords,
              location: p.location || prev.location || "",
              socialLinks: {
                instagram: p.socialLinks?.instagram || prev.socialLinks.instagram || "",
                youtube: p.socialLinks?.youtube || prev.socialLinks.youtube || "",
                facebook: p.socialLinks?.facebook || prev.socialLinks.facebook || "",
                tiktok: p.socialLinks?.tiktok || prev.socialLinks.tiktok || "",
                twitter: p.socialLinks?.twitter || prev.socialLinks.twitter || "",
                website: p.socialLinks?.website || prev.socialLinks.website || "",
              },
              dob: formattedDob,
              gender: p.gender || prev.gender || "",
              languages:
                Array.isArray(p.languages) && p.languages.length > 0
                  ? p.languages
                  : prev.languages,
              ethnicity: p.ethnicity || prev.ethnicity || "",
            };
          });

          const pHasValidSocial = Boolean(
            p.socialLinks &&
              Object.values(p.socialLinks).some(
                (link) => typeof link === "string" && link.trim().length > 0
              )
          );

          const pStep1SocialConnectionsValid = Boolean(
            p.instagramConnection?.status === "CONNECTED" &&
              p.facebookConnection?.status === "CONNECTED"
          );

          pStep1Done = Boolean(
            typeof p.title === "string" &&
              p.title.trim().length > 0 &&
              typeof p.bio === "string" &&
              p.bio.trim().length > 0 &&
              typeof p.category === "string" &&
              p.category.trim().length > 0 &&
              Array.isArray(p.keywords) &&
              p.keywords.length > 0 &&
              typeof p.location === "string" &&
              p.location.trim().length > 0 &&
              p.dob &&
              typeof p.gender === "string" &&
              p.gender.trim().length > 0 &&
              Array.isArray(p.languages) &&
              p.languages.length > 0 &&
              pHasValidSocial &&
              pStep1SocialConnectionsValid
          );
        }
      } else {
        const errMsg = formatErrorMessage(profileResult.reason);
        const isNotFound = errMsg.toLowerCase().includes("not found") || errMsg.includes("404");
        if (!isNotFound) {
          setInitialLoadError((prev) =>
            prev ? `${prev} | Profile: ${errMsg}` : `Failed to load profile: ${errMsg}`
          );
        }
      }

      // 2. Portfolios response
      if (portfoliosResult.status === "fulfilled") {
        const loadedPortfolios = portfoliosResult.value?.data || portfoliosResult.value || [];
        pStep2Done = Array.isArray(loadedPortfolios) && loadedPortfolios.length > 0;
      } else {
        const errMsg = formatErrorMessage(portfoliosResult.reason);
        setInitialLoadError((prev) =>
          prev ? `${prev} | Portfolios: ${errMsg}` : `Failed to load portfolio items: ${errMsg}`
        );
      }

      // 3. Services response
      if (servicesResult.status === "fulfilled") {
        const loadedServices = servicesResult.value?.data || servicesResult.value || [];
        pStep3Done =
          Array.isArray(loadedServices) &&
          loadedServices.some((s) => s && (s._id || s.id) && s.isActive !== false);
      } else {
        const errMsg = formatErrorMessage(servicesResult.reason);
        setInitialLoadError((prev) =>
          prev ? `${prev} | Services: ${errMsg}` : `Failed to load services: ${errMsg}`
        );
      }

      // Auto-resume on earliest incomplete step
      if (!pStep1Done) {
        setCurrentStep(1);
      } else if (!pStep2Done) {
        setCurrentStep(2);
      } else if (!pStep3Done) {
        setCurrentStep(3);
      } else {
        setCurrentStep(4);
      }

      setIsInitialLoading(false);
    },
    [router]
  );

  useEffect(() => {
    isMountedRef.current = true;
    let isCancelled = false;

    Promise.allSettled([
      dispatch(getCreatorProfile()).unwrap(),
      dispatch(getPortfolios()).unwrap(),
      dispatch(getServices({ limit: 50 })).unwrap(),
    ]).then((results) => {
      if (!isCancelled && isMountedRef.current) {
        applyInitialDataResults(results);
      }
    });

    return () => {
      isCancelled = true;
      isMountedRef.current = false;
    };
  }, [dispatch, applyInitialDataResults]);

  const handleRetryInitialLoad = () => {
    if (!isMountedRef.current) return;
    setIsInitialLoading(true);
    setInitialLoadError(null);
    Promise.allSettled([
      dispatch(getCreatorProfile()).unwrap(),
      dispatch(getPortfolios()).unwrap(),
      dispatch(getServices({ limit: 50 })).unwrap(),
    ]).then((results) => {
      if (isMountedRef.current) {
        applyInitialDataResults(results);
      }
    });
  };

  // Helper handlers
  const handleSocialChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      socialLinks: {
        ...prev.socialLinks,
        [name]: value,
      },
    }));
    setValidationError(null);
  };

  const handleAddKeyword = (e) => {
    e?.preventDefault();
    const cleanTag = keywordInput.trim().replace(/^#+/, "").toLowerCase();
    if (!cleanTag) return;
    if (formData.keywords.includes(cleanTag)) {
      setKeywordInput("");
      return;
    }
    if (formData.keywords.length >= 10) {
      setValidationError("You can add up to 10 keywords.");
      return;
    }
    setFormData((prev) => ({
      ...prev,
      keywords: [...prev.keywords, cleanTag],
    }));
    setKeywordInput("");
    setValidationError(null);
  };

  const handleRemoveKeyword = (tagToRemove) => {
    setFormData((prev) => ({
      ...prev,
      keywords: prev.keywords.filter((t) => t !== tagToRemove),
    }));
  };

  const handleAddLanguage = (e) => {
    e?.preventDefault();
    const cleanLang = languageInput.trim();
    if (!cleanLang) return;
    if (formData.languages.includes(cleanLang)) {
      setLanguageInput("");
      return;
    }
    if (formData.languages.length >= 10) {
      setValidationError("You can add up to 10 languages.");
      return;
    }
    setFormData((prev) => ({
      ...prev,
      languages: [...prev.languages, cleanLang],
    }));
    setLanguageInput("");
    setValidationError(null);
  };

  const handleRemoveLanguage = (langToRemove) => {
    setFormData((prev) => ({
      ...prev,
      languages: prev.languages.filter((l) => l !== langToRemove),
    }));
  };

  // Modals
  const handleOpenAddProject = () => {
    setEditingProject(null);
    setIsProjectModalOpen(true);
  };

  const handleOpenEditProject = (project) => {
    setEditingProject(project);
    setIsProjectModalOpen(true);
  };

  const handleDeleteProject = async (id) => {
    if (!id || deletingProjectId) return;
    setDeletingProjectId(id);
    try {
      await dispatch(deletePortfolioItem(id)).unwrap();
      dispatch(getPortfolios());
    } catch (err) {
      setValidationError(formatErrorMessage(err, "Failed to delete portfolio project."));
    } finally {
      setDeletingProjectId(null);
    }
  };

  const handleOpenAddService = () => {
    setEditingService(null);
    setIsServiceModalOpen(true);
  };

  const handleOpenEditService = (service) => {
    setEditingService(service);
    setIsServiceModalOpen(true);
  };

  const handleDeleteService = async (id) => {
    if (!id || deletingServiceId) return;
    setDeletingServiceId(id);
    try {
      await dispatch(deleteCreatorService(id)).unwrap();
      dispatch(getServices({ limit: 50 }));
    } catch (err) {
      setValidationError(formatErrorMessage(err, "Failed to delete service."));
    } finally {
      setDeletingServiceId(null);
    }
  };

  // Connected social account statuses
  const isInstagramConnected = Boolean(
    connectedInstagramAccount &&
      connectedInstagramAccount.status === "CONNECTED" &&
      connectedInstagramAccount.username
  );
  const activeFacebookPage =
    connectedFacebookPages.find((page) => page.status === "CONNECTED" && page.pageId) ||
    (connectedFacebookAccount &&
    connectedFacebookAccount.status === "CONNECTED" &&
    connectedFacebookAccount.pageId
      ? connectedFacebookAccount
      : null);
  const expiredFacebookPage =
    connectedFacebookPages.find((page) => page.status === "EXPIRED") ||
    (connectedFacebookAccount && connectedFacebookAccount.status === "EXPIRED"
      ? connectedFacebookAccount
      : null);
  const isFacebookConnected = Boolean(activeFacebookPage);
  const isFacebookExpired = Boolean(!isFacebookConnected && expiredFacebookPage);
  const isFacebookProfileConnected = Boolean(facebookPersonalProfile?.status === "CONNECTED");
  const isFacebookProfileExpired = Boolean(facebookPersonalProfile?.status === "EXPIRED");

  const activeYouTubeChannel = connectedYouTubeChannels.find(
    (ch) => ch.status === "CONNECTED" && typeof ch.channelId === "string" && ch.channelId.trim().length > 0
  ) || null;
  const expiredYouTubeChannel = connectedYouTubeChannels.find((ch) => ch.status === "EXPIRED") || null;
  const isYouTubeConnected = Boolean(
    youtubeConnection?.status === "CONNECTED" && activeYouTubeChannel
  );
  const isYouTubeExpired = Boolean(
    !isYouTubeConnected && (youtubeConnection?.status === "EXPIRED" || expiredYouTubeChannel)
  );

  // Navigation & Submission
  const handleContinue = async (e) => {
    e?.preventDefault();
    if (isSubmitting) return;
    setValidationError(null);

    // ==========================================
    // STEP 1 VALIDATION & SUBMISSION
    // ==========================================
    if (currentStep === 1) {
      const cleanName = formData.name ? formData.name.trim() : "";
      if (!cleanName || cleanName.length < 2) {
        triggerValidationError("Please enter your full name (at least 2 characters).");
        return;
      }
      if (cleanName.length > 70) {
        triggerValidationError("Full name must not exceed 70 characters.");
        return;
      }

      if (!formData.title || !formData.title.trim()) {
        triggerValidationError("Please enter your professional headline / title.");
        return;
      }
      if (formData.title.trim().length > 150) {
        triggerValidationError("Headline must not exceed 150 characters.");
        return;
      }

      if (!formData.bio || !formData.bio.trim()) {
        triggerValidationError("Please enter a bio or description.");
        return;
      }
      if (formData.bio.trim().length > 1000) {
        triggerValidationError("Bio must not exceed 1000 characters.");
        return;
      }

      if (!formData.category || !formData.category.trim()) {
        triggerValidationError("Please select your primary category.");
        return;
      }

      if (!Array.isArray(formData.keywords) || formData.keywords.length === 0) {
        triggerValidationError("Please add at least 1 content keyword or tag.");
        return;
      }

      if (!formData.location || !formData.location.trim()) {
        triggerValidationError("Please enter your location or city.");
        return;
      }

      // Prevent Step 1 continuation while Instagram or Facebook account status is still being fetched from the server
      if (isLoadingInstagram) {
        triggerValidationError("Checking Instagram connection status... Please wait a moment.");
        return;
      }

      if (!isInstagramConnected) {
        triggerValidationError("Please click 'Connect Instagram' to authenticate and connect your account before continuing.");
        return;
      }

      if (isLoadingFacebook) {
        triggerValidationError("Checking Facebook connection status... Please wait a moment.");
        return;
      }

      if (isFacebookExpired) {
        triggerValidationError("Your Facebook Page connection has expired. Please re-authorize your Facebook Page before continuing.");
        return;
      }

      if (!isFacebookConnected) {
        triggerValidationError(
          isFacebookProfileConnected
            ? "Your Personal Facebook Profile is connected, but at least one active Facebook Page is required. Please re-authorize Facebook and select a Page to continue."
            : "Please click 'Connect Facebook' to authenticate your Facebook Profile and Page before continuing."
        );
        return;
      }

      if (isLoadingYouTube) {
        triggerValidationError("Checking YouTube connection status... Please wait a moment.");
        return;
      }

      if (isYouTubeExpired) {
        triggerValidationError("Your YouTube connection has expired. Please re-authorize your YouTube channel before continuing.");
        return;
      }

      if (!isYouTubeConnected) {
        triggerValidationError("Please click 'Connect YouTube' to authenticate at least one YouTube channel before continuing.");
        return;
      }

      const hasAtLeastOneSocialLink = Object.values(formData.socialLinks).some(
        (link) => typeof link === "string" && link.trim().length > 0
      );
      if (!hasAtLeastOneSocialLink) {
        triggerValidationError("Please provide at least one social media handle or link.");
        return;
      }

      if (!formData.dob || !formData.dob.trim()) {
        triggerValidationError("Please enter your date of birth.");
        return;
      }
      const dobDate = new Date(formData.dob);
      if (Number.isNaN(dobDate.getTime()) || dobDate > new Date()) {
        triggerValidationError("Please enter a valid date of birth.");
        return;
      }

      if (!formData.gender) {
        triggerValidationError("Please select your gender identity.");
        return;
      }

      if (!Array.isArray(formData.languages) || formData.languages.length === 0) {
        triggerValidationError("Please select or add at least one language.");
        return;
      }

      setIsSubmitting(true);
      setValidationError(null);

      const profilePayload = {
        name: formData.name.trim(),
        title: formData.title.trim(),
        bio: formData.bio.trim(),
        category: formData.category.trim(),
        keywords: formData.keywords,
        location: formData.location.trim(),
        socialLinks: {
          instagram: formData.socialLinks.instagram?.trim() || "",
          youtube: formData.socialLinks.youtube?.trim() || "",
          facebook: formData.socialLinks.facebook?.trim() || "",
          tiktok: formData.socialLinks.tiktok?.trim() || "",
          twitter: formData.socialLinks.twitter?.trim() || "",
          website: formData.socialLinks.website?.trim() || "",
        },
        dob: formData.dob,
        gender: formData.gender,
        languages: formData.languages,
        ethnicity: formData.ethnicity ? formData.ethnicity.trim() : "",
        ...(formData.profileImage ? { profileImage: formData.profileImage } : {}),
        payoutDetails: {
          upiId: payoutDetails.upiId.trim(),
          bankAccount: {
            accountHolderName: payoutDetails.bankAccount.accountHolderName.trim(),
            accountNumber: payoutDetails.bankAccount.accountNumber.trim(),
            ifscCode: payoutDetails.bankAccount.ifscCode.trim().toUpperCase(),
            bankName: payoutDetails.bankAccount.bankName.trim(),
          },
        },
      };

      try {
        const hasExistingProfile = Boolean(profile && (profile._id || profile.id));
        if (hasExistingProfile) {
          await dispatch(updateCreatorProfile(profilePayload)).unwrap();
        } else {
          try {
            await dispatch(createCreatorProfile(profilePayload)).unwrap();
          } catch (createErr) {
            const createErrMsg = formatErrorMessage(createErr);
            if (
              createErrMsg.toLowerCase().includes("already exists") ||
              createErrMsg.includes("409")
            ) {
              await dispatch(updateCreatorProfile(profilePayload)).unwrap();
            } else {
              throw createErr;
            }
          }
        }

        dispatch(updateAuthUserName(formData.name.trim()));
        setSaveSuccessMessage("Profile information saved successfully.");
        setValidationError(null);
        setCurrentStep(2);
      } catch (err) {
        triggerValidationError(
          formatErrorMessage(err, "Failed to save profile. Please check your inputs.")
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    // ==========================================
    // STEP 2: PORTFOLIO VALIDATION
    // ==========================================
    if (currentStep === 2) {
      if (!Array.isArray(portfolios) || portfolios.length === 0) {
        triggerValidationError("Please add at least 1 portfolio project before continuing.");
        return;
      }
      setCurrentStep(3);
      setValidationError(null);
      return;
    }

    // ==========================================
    // STEP 3: SERVICES VALIDATION
    // ==========================================
    if (currentStep === 3) {
      const serviceList = Array.isArray(services) ? services : [];
      const activeServices = serviceList.filter((s) => s.isActive !== false);

      if (serviceList.length === 0 || activeServices.length === 0) {
        triggerValidationError("Please add at least 1 active service offering before continuing.");
        return;
      }
      setCurrentStep(4);
      setValidationError(null);
      return;
    }

    // ==========================================
    // STEP 4: PAYMENT DETAILS & COMPLETE ONBOARDING
    // ==========================================
    if (currentStep === 4) {
      // Cross-step verification
      if (!isStep1Done && (!formData.title || !formData.bio || !formData.dob)) {
        triggerValidationError("Profile information is incomplete. Please return to Step 1.");
        return;
      }
      if (isLoadingInstagram || isLoadingFacebook || isLoadingYouTube) {
        triggerValidationError("Verifying connected social accounts... Please wait a moment.");
        return;
      }
      if (!isInstagramConnected) {
        triggerValidationError("A connected Instagram account is required to complete onboarding. Please return to Step 1.");
        return;
      }
      if (!isFacebookConnected) {
        triggerValidationError(
          isFacebookExpired
            ? "Your Facebook Page connection has expired. Please re-authorize your Facebook Page in Step 1 before completing onboarding."
            : isFacebookProfileConnected
            ? "At least one active connected Facebook Page is required to complete onboarding. Please return to Step 1 and re-authorize Facebook with a Page selected."
            : "At least one active connected Facebook Page is required to complete onboarding. Please return to Step 1."
        );
        return;
      }
      if (!isYouTubeConnected) {
        triggerValidationError(
          isYouTubeExpired
            ? "Your YouTube connection has expired. Please re-authorize your YouTube channel in Step 1 before completing onboarding."
            : "At least one active connected YouTube channel is required to complete onboarding. Please return to Step 1."
        );
        return;
      }
      if (!Array.isArray(portfolios) || portfolios.length === 0) {
        triggerValidationError("At least 1 portfolio project is required. Please return to Step 2.");
        return;
      }
      const activeServices = (Array.isArray(services) ? services : []).filter(
        (s) => s.isActive !== false
      );
      if (activeServices.length === 0) {
        triggerValidationError("At least 1 active service is required. Please return to Step 3.");
        return;
      }

      setIsSubmitting(true);
      setValidationError(null);

      const completionPayload = {
        name: formData.name ? formData.name.trim() : (user?.name || ""),
        title: formData.title.trim(),
        bio: formData.bio.trim(),
        category: formData.category.trim(),
        keywords: formData.keywords,
        location: formData.location.trim(),
        socialLinks: {
          instagram: formData.socialLinks.instagram?.trim() || "",
          youtube: formData.socialLinks.youtube?.trim() || "",
          facebook: formData.socialLinks.facebook?.trim() || "",
          tiktok: formData.socialLinks.tiktok?.trim() || "",
          twitter: formData.socialLinks.twitter?.trim() || "",
          website: formData.socialLinks.website?.trim() || "",
        },
        dob: formData.dob,
        gender: formData.gender,
        languages: formData.languages,
        ethnicity: formData.ethnicity ? formData.ethnicity.trim() : "",
        ...(formData.profileImage ? { profileImage: formData.profileImage } : {}),
        payoutDetails: {
          upiId: payoutDetails.upiId.trim(),
          bankAccount: {
            accountHolderName: payoutDetails.bankAccount.accountHolderName.trim(),
            accountNumber: payoutDetails.bankAccount.accountNumber.trim(),
            ifscCode: payoutDetails.bankAccount.ifscCode.trim().toUpperCase(),
            bankName: payoutDetails.bankAccount.bankName.trim(),
          },
        },
      };

      try {
        await dispatch(completeCreatorOnboarding(completionPayload)).unwrap();
        if (formData.name?.trim()) {
          dispatch(updateAuthUserName(formData.name.trim()));
        }
        router.replace("/creator/subscription/plans?onboarding=true");
      } catch (err) {
        triggerValidationError(
          formatErrorMessage(err, "Failed to complete onboarding. Please try again.")
        );
      } finally {
        setIsSubmitting(false);
      }
      return;
    }
  };

  const handleBack = () => {
    if (isSubmitting) return;
    setValidationError(null);
    if (currentStep > 1) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  return (
    <div className="w-full min-h-screen bg-[#fff0f3] dark:bg-neutral-950 text-neutral-900 dark:text-neutral-100 flex flex-col justify-between p-4 sm:p-8 lg:p-12 transition-colors duration-300 font-sans">
      {/* =========================================================
          TOP BAR: BRANDING & STEP BADGE
      ========================================================= */}
      <header className="max-w-5xl w-full mx-auto flex items-center justify-between pb-6 sm:pb-8">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 font-serif text-xl sm:text-2xl font-bold tracking-wide text-neutral-950 dark:text-white"
        >
          <span>CREATORLINK</span>
          <span className="text-pink-500 text-xl sm:text-2xl leading-none">✦</span>
        </Link>

        <span className="text-xs font-semibold px-3.5 py-1.5 rounded-full bg-pink-500/10 border border-pink-500/20 text-pink-600 dark:text-pink-400">
          Step {currentStep} of 4
        </span>
      </header>

      {/* =========================================================
          MAIN CONTAINER
      ========================================================= */}
      <main className="my-auto max-w-5xl w-full mx-auto">
        {/* Onboarding Heading */}
        <div className="text-center sm:text-left mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-950 dark:text-white font-sans">
            Creator Onboarding
          </h1>
          <p className="text-xs sm:text-sm text-neutral-600 dark:text-neutral-400 mt-1">
            Set up your creator profile to get discovered by brands and start receiving opportunities.
          </p>
        </div>

        {/* 4-Step Stepper Progress Bar */}
        <div className="flex items-center justify-between max-w-2xl mx-auto mb-8 px-2 sm:px-4">
          {STEPS_META.map((s, idx) => {
            const isDone = isStepCompleted(s.number);
            const isCurrent = s.number === currentStep;

            return (
              <div key={s.number} className="flex items-center flex-1 last:flex-none">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold transition-all ${
                      isCurrent
                        ? "bg-pink-500 text-white shadow-md ring-4 ring-pink-100 dark:ring-pink-950/40"
                        : isDone
                        ? "bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950"
                        : "bg-white dark:bg-neutral-800 text-neutral-400 border border-neutral-300 dark:border-neutral-700"
                    }`}
                  >
                    {isDone && !isCurrent ? <CheckIcon className="w-3.5 h-3.5" /> : s.number}
                  </div>
                  <span
                    className={`text-xs mt-1.5 font-medium whitespace-nowrap ${
                      isCurrent
                        ? "text-pink-600 dark:text-pink-400 font-bold"
                        : "text-neutral-500 dark:text-neutral-400"
                    }`}
                  >
                    {s.title}
                  </span>
                </div>
                {idx < STEPS_META.length - 1 && (
                  <div
                    className={`flex-1 h-0.5 mx-2 -mt-5 transition-all ${
                      isDone ? "bg-pink-500" : "bg-neutral-200 dark:bg-neutral-800"
                    }`}
                  />
                )}
              </div>
            );
          })}
        </div>

        {/* Main Card Surface */}
        <div className="bg-white dark:bg-neutral-900 border border-neutral-200/80 dark:border-neutral-800 rounded-3xl p-6 sm:p-10 shadow-sm transition-colors duration-300">
          {/* Scroll anchor for validation errors */}
          <div ref={errorAnchorRef} className="scroll-mt-24 sm:scroll-mt-28" />

          {/* Alerts */}
          {initialLoadError && (
            <div className="mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs sm:text-sm font-sans font-medium flex items-center justify-between gap-3">
              <span>⚠ {initialLoadError}</span>
              <button
                type="button"
                onClick={handleRetryInitialLoad}
                className="px-3.5 py-1.5 rounded-lg bg-neutral-950 text-white text-xs font-semibold cursor-pointer shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {saveSuccessMessage && (
            <div className="mb-6 p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 text-xs sm:text-sm font-sans font-medium flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckIcon className="w-4 h-4 shrink-0" />
                <span>{saveSuccessMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setSaveSuccessMessage(null)}
                className="text-emerald-600 hover:opacity-75 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {validationError && (
            <div
              ref={errorBannerRef}
              className="mb-6 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-red-500 text-xs sm:text-sm font-sans font-medium flex items-center justify-between gap-2 scroll-mt-24 sm:scroll-mt-28"
            >
              <div className="flex items-center gap-2">
                <span>⚠</span>
                <span>{validationError}</span>
              </div>
              <button
                type="button"
                onClick={() => setValidationError(null)}
                className="text-red-500 hover:opacity-75 p-1 cursor-pointer"
              >
                ✕
              </button>
            </div>
          )}

          {isInitialLoading ? (
            <div className="py-20 flex flex-col items-center justify-center text-center">
              <svg className="animate-spin h-8 w-8 text-pink-500 mb-4" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
              </svg>
              <p className="text-sm font-semibold text-neutral-900 dark:text-neutral-100">
                Loading your creator workspace...
              </p>
            </div>
          ) : (
            <>
              {/* =========================================================
                  STEP 1: PROFILE INFO (CONSOLIDATED 2-COLUMN VIEW)
              ========================================================= */}
              {currentStep === 1 && (
                <div className="space-y-6">
                  {/* Card Section Header */}
                  <div className="flex items-start gap-3.5 pb-6 border-b border-neutral-100 dark:border-neutral-800">
                    <div className="w-10 h-10 rounded-full bg-pink-50 dark:bg-pink-950/30 text-pink-600 dark:text-pink-400 flex items-center justify-center shrink-0 border border-pink-200/50 dark:border-pink-900/30">
                      <UserIcon className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-neutral-950 dark:text-white tracking-tight">
                        Profile Info
                      </h2>
                      <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
                        Add your profile details, social links, and background information to complete your creator profile.
                      </p>
                    </div>
                  </div>

                  {/* 2-Column Responsive Layout */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8 items-start">
                    {/* LEFT COLUMN: Identity & Bio */}
                    <div className="space-y-5">
                      {/* Profile Photo Upload Control (NO cover photo) */}
                      <div className="p-4 rounded-2xl bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/60 dark:border-neutral-800 flex items-center gap-4">
                        <div className="relative group shrink-0">
                          <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-pink-400/60 dark:border-pink-500/40 bg-neutral-200 dark:bg-neutral-800 flex items-center justify-center shadow-xs">
                            {formData.profileImage ? (
                              <img
                                src={formData.profileImage}
                                alt="Profile Avatar"
                                className="w-full h-full object-cover object-center"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-pink-500 font-bold text-xl uppercase bg-pink-50 dark:bg-pink-950/30">
                                {(user?.name || formData.title || "C").slice(0, 2)}
                              </div>
                            )}
                            {isUploadingImage && (
                              <div className="absolute inset-0 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center">
                                <svg className="animate-spin w-5 h-5 text-white" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                              </div>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            disabled={isUploadingImage || isSubmitting}
                            className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-neutral-950 text-white hover:bg-neutral-800 border-2 border-white dark:border-neutral-900 flex items-center justify-center shadow-xs cursor-pointer transition-transform hover:scale-105"
                            title="Upload Profile Photo"
                          >
                            <PlusIcon className="w-4 h-4" />
                          </button>
                          <input
                            type="file"
                            ref={fileInputRef}
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleImageFileSelect}
                            className="hidden"
                          />
                        </div>
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                              Profile Photo
                            </span>
                            <span className="text-[10px] text-pink-600 dark:text-pink-400 font-medium bg-pink-50 dark:bg-pink-950/40 px-2 py-0.5 rounded-full border border-pink-200/50">
                              Recommended
                            </span>
                          </div>
                          <p className="text-[11px] text-neutral-500 leading-tight">
                            Upload a square portrait (JPG, PNG, or WebP max 5 MB).
                          </p>
                          {imageUploadError && (
                            <p className="text-[11px] text-red-500 font-medium pt-0.5">
                              {imageUploadError}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Name */}
                      <div className="space-y-1.5">
                        <label htmlFor="creatorName" className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                          Full Name *
                        </label>
                        <input
                          id="creatorName"
                          type="text"
                          disabled={isSubmitting}
                          value={formData.name}
                          onChange={(e) => {
                            setFormData((prev) => ({ ...prev, name: e.target.value }));
                            setValidationError(null);
                          }}
                          placeholder="Your full name"
                          className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 transition-all"
                        />
                      </div>

                      {/* Professional Title / Headline */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="title" className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                            Professional Title / Headline *
                          </label>
                          <span className="text-[11px] text-neutral-400">{formData.title.length}/150</span>
                        </div>
                        <input
                          id="title"
                          type="text"
                          maxLength={150}
                          disabled={isSubmitting}
                          value={formData.title}
                          onChange={(e) => {
                            setFormData((prev) => ({ ...prev, title: e.target.value }));
                            setValidationError(null);
                          }}
                          placeholder="e.g. YouTube Creator or Visual Storyteller"
                          className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 text-sm focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 transition-all"
                        />
                      </div>

                      {/* Primary Category */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="category" className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                            Primary Category *
                          </label>
                          <span className="text-[11px] text-pink-600 font-medium">
                            {formData.category || "Required"}
                          </span>
                        </div>
                        <select
                          id="category"
                          disabled={isSubmitting}
                          value={formData.category}
                          onChange={(e) => {
                            setFormData((prev) => ({ ...prev, category: e.target.value }));
                            setValidationError(null);
                          }}
                          className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 transition-all cursor-pointer"
                        >
                          <option value="">Select Primary Category</option>
                          {CATEGORIES.map((cat) => (
                            <option key={cat.id} value={cat.name}>
                              {cat.name}
                            </option>
                          ))}
                        </select>
                      </div>



                      {/* Content Keywords */}
                      <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                          Keywords & Tags *
                        </label>
                        {formData.keywords.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {formData.keywords.map((kw) => (
                              <span
                                key={kw}
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pink-50 dark:bg-pink-950/40 border border-pink-200 text-pink-700 dark:text-pink-300 text-xs font-medium"
                              >
                                <span>#{kw}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveKeyword(kw)}
                                  className="hover:opacity-75 cursor-pointer"
                                >
                                  <XMarkIcon className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={keywordInput}
                            onChange={(e) => setKeywordInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddKeyword(e);
                              }
                            }}
                            placeholder="Add tag and press Enter"
                            className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-pink-500 transition-all"
                          />
                          <button
                            type="button"
                            onClick={handleAddKeyword}
                            disabled={!keywordInput.trim()}
                            className="px-3.5 py-2 rounded-xl bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 text-xs font-medium cursor-pointer disabled:opacity-40"
                          >
                            Add
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {SUGGESTED_KEYWORDS.slice(0, 6).map((kw) => (
                            <button
                              key={kw}
                              type="button"
                              onClick={() => {
                                if (!formData.keywords.includes(kw)) {
                                  setFormData((prev) => ({
                                    ...prev,
                                    keywords: [...prev.keywords, kw],
                                  }));
                                }
                              }}
                              className="text-[11px] px-2 py-0.5 rounded-md bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 cursor-pointer"
                            >
                              + {kw}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Bio / Description */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                          <label htmlFor="bio" className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                            Bio / Description *
                          </label>
                          <span className="text-[11px] text-neutral-400">{formData.bio.length}/500</span>
                        </div>
                        <textarea
                          id="bio"
                          rows={4}
                          maxLength={500}
                          disabled={isSubmitting}
                          value={formData.bio}
                          onChange={(e) => {
                            setFormData((prev) => ({ ...prev, bio: e.target.value }));
                            setValidationError(null);
                          }}
                          placeholder="Describe who you are, the type of content you create, and what sets your voice apart..."
                          className="w-full px-4 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 text-sm focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 transition-all resize-none"
                        />
                      </div>
                    </div>

                    {/* RIGHT COLUMN: Location, Socials, Demographics */}
                    <div className="space-y-5">
                      {/* Location */}
                      <div className="space-y-1.5">
                        <label htmlFor="location" className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                          Location *
                        </label>
                        <div className="relative flex items-center">
                          <MapPinIcon className="w-4 h-4 text-neutral-400 absolute left-3.5 pointer-events-none" />
                          <input
                            id="location"
                            type="text"
                            disabled={isSubmitting}
                            value={formData.location}
                            onChange={(e) => {
                              setFormData((prev) => ({ ...prev, location: e.target.value }));
                              setValidationError(null);
                            }}
                            placeholder="e.g. Bhopal, MP, India or Mumbai, India"
                            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 text-sm focus:outline-none focus:border-pink-500 focus:ring-1 focus:ring-pink-500 transition-all"
                          />
                        </div>
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {POPULAR_LOCATIONS.slice(0, 4).map((loc) => (
                            <button
                              key={loc}
                              type="button"
                              onClick={() => {
                                setFormData((prev) => ({ ...prev, location: loc }));
                                setValidationError(null);
                              }}
                              className={`text-[11px] px-2 py-0.5 rounded-lg border transition-all cursor-pointer ${
                                formData.location === loc
                                  ? "bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 border-neutral-950 font-medium"
                                  : "bg-neutral-50 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900"
                              }`}
                            >
                              {loc}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Social Channels & Links */}
                      <div className="space-y-2">
                        <label className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                          Social Channels & Links
                        </label>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {/* Instagram Channel Connection */}
                          <div className="col-span-1 sm:col-span-2 space-y-2">
                            {isLoadingInstagram ? (
                              <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-neutral-200/80 dark:border-neutral-800 flex items-center gap-3">
                                <svg className="animate-spin w-5 h-5 text-neutral-400" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                                <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                                  Checking Instagram connection status...
                                </span>
                              </div>
                            ) : isInstagramConnected ? (
                              <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-emerald-200/80 dark:border-emerald-800/80 transition-all">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-pink-50 dark:bg-pink-950/40 flex items-center justify-center text-pink-500 shrink-0">
                                      <InstagramIcon className="w-5 h-5" />
                                    </div>
                                    <div>
                                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                                        Instagram Account
                                      </span>
                                      <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100 flex items-center gap-1.5 mt-0.5">
                                        @{connectedInstagramAccount.username}
                                      </span>
                                    </div>
                                  </div>

                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                                    <CheckIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                                    <span>Connected</span>
                                  </span>
                                </div>
                              </div>
                            ) : (
                              <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-neutral-200/80 dark:border-neutral-800 transition-all">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-pink-50 dark:bg-pink-950/40 flex items-center justify-center text-pink-500 shrink-0">
                                      <InstagramIcon className="w-5 h-5" />
                                    </div>
                                    <div>
                                      <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                                        Connect your Instagram account
                                      </h4>
                                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                                        Connect your Instagram Professional account to verify your identity.
                                      </p>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={handleConnectInstagram}
                                    disabled={isConnectingInstagram || isLoadingInstagram}
                                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#ff2d6c] hover:bg-[#e0144c] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                                  >
                                    {isConnectingInstagram ? (
                                      <>
                                        <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                        </svg>
                                        <span>Connecting...</span>
                                      </>
                                    ) : (
                                      <>
                                        <InstagramIcon className="w-4 h-4 text-white" />
                                        <span>Connect Instagram</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Instagram Notification Banner */}
                            {instagramFeedback && (
                              <div
                                className={`text-[11px] p-2.5 rounded-xl flex items-center justify-between gap-2 ${
                                  instagramFeedback.type === "success"
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900"
                                    : instagramFeedback.type === "warning"
                                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200 dark:border-amber-900"
                                    : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400 border border-red-200 dark:border-red-900"
                                }`}
                              >
                                <span>{instagramFeedback.message}</span>
                                <button
                                  type="button"
                                  onClick={() => setInstagramFeedback(null)}
                                  className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </div>
                            )}
                          </div>

                          {/* Facebook Channel Connection */}
                          <div className="col-span-1 sm:col-span-2 space-y-2">
                            {isLoadingFacebook ? (
                              <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-neutral-200/80 dark:border-neutral-800 flex items-center gap-3">
                                <svg className="animate-spin w-5 h-5 text-neutral-400" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                                <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                                  Checking Facebook connection status...
                                </span>
                              </div>
                            ) : (isFacebookProfileConnected || isFacebookProfileExpired || connectedFacebookPages.length > 0) ? (
                              <div className="space-y-3">
                                {/* Personal Facebook Profile Card */}
                                {facebookPersonalProfile && (
                                  <div
                                    className={`p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border transition-all ${
                                      isFacebookProfileExpired
                                        ? "border-amber-300/90 dark:border-amber-800/80"
                                        : "border-emerald-200/80 dark:border-emerald-800/80"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-3 min-w-0">
                                        {facebookPersonalProfile.profilePictureUrl ? (
                                          <img
                                            src={facebookPersonalProfile.profilePictureUrl}
                                            alt={facebookPersonalProfile.name || "Facebook Profile"}
                                            className="w-10 h-10 rounded-full object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
                                          />
                                        ) : (
                                          <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-[#1877F2] shrink-0">
                                            <FacebookIcon className="w-5 h-5" />
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                                            Personal Profile Connected
                                          </span>
                                          <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100 block mt-0.5 truncate">
                                            {facebookPersonalProfile.name || "Facebook User"}
                                          </span>
                                          {isFacebookProfileExpired && (
                                            <span className="text-[11px] text-amber-700 dark:text-amber-300 block mt-0.5">
                                              {facebookPersonalProfile.disconnectionReason || "Personal Facebook Profile session expired."}
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      <span
                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
                                          isFacebookProfileExpired
                                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                                            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                        }`}
                                      >
                                        {isFacebookProfileExpired ? (
                                          <span>Expired</span>
                                        ) : (
                                          <>
                                            <CheckIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                                            <span>Connected</span>
                                          </>
                                        )}
                                      </span>
                                    </div>
                                  </div>
                                )}

                                {/* Connected Facebook Pages Section */}
                                {connectedFacebookPages.length > 0 ? (
                                  <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-neutral-200/80 dark:border-neutral-800 space-y-3">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                                        {connectedFacebookPages.length > 1
                                          ? `Facebook Pages Connected (${connectedFacebookPages.length})`
                                          : "Facebook Page Connected"}
                                      </span>
                                      {isFacebookExpired && (
                                        <button
                                          type="button"
                                          onClick={handleConnectFacebook}
                                          disabled={isConnectingFacebook || isLoadingFacebook}
                                          className="text-xs font-semibold text-[#1877F2] hover:underline cursor-pointer disabled:opacity-50"
                                        >
                                          {isConnectingFacebook ? "Reconnecting..." : "Re-authorize"}
                                        </button>
                                      )}
                                    </div>

                                    <div className="space-y-2">
                                      {connectedFacebookPages.map((page) => {
                                        const isPageExpired = page.status === "EXPIRED";
                                        return (
                                          <div
                                            key={page.pageId}
                                            className={`p-3 rounded-xl bg-white dark:bg-neutral-950 border flex items-center justify-between gap-3 ${
                                              isPageExpired
                                                ? "border-amber-300/90 dark:border-amber-800/80"
                                                : "border-emerald-200/80 dark:border-emerald-800/80"
                                            }`}
                                          >
                                            <div className="flex items-center gap-3 min-w-0">
                                              {page.profilePictureUrl ? (
                                                <img
                                                  src={page.profilePictureUrl}
                                                  alt={page.pageName || "Facebook Page"}
                                                  className="w-9 h-9 rounded-lg object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
                                                />
                                              ) : (
                                                <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-[#1877F2] shrink-0">
                                                  <FacebookIcon className="w-4 h-4" />
                                                </div>
                                              )}
                                              <div className="min-w-0">
                                                <span className="text-xs sm:text-sm font-bold text-neutral-900 dark:text-neutral-100 block truncate">
                                                  {page.pageName || page.username || "Facebook Page"}
                                                </span>
                                                {page.username && page.pageName && (
                                                  <span className="text-[11px] text-neutral-500 dark:text-neutral-400 block truncate">
                                                    @{page.username}
                                                  </span>
                                                )}
                                                {isPageExpired && (
                                                  <span className="text-[11px] text-amber-700 dark:text-amber-300 block truncate">
                                                    {page.disconnectionReason || "Page token expired."}
                                                  </span>
                                                )}
                                              </div>
                                            </div>

                                            <span
                                              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 ${
                                                isPageExpired
                                                  ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                                                  : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                              }`}
                                            >
                                              {isPageExpired ? (
                                                <span>Expired</span>
                                              ) : (
                                                <>
                                                  <CheckIcon className="w-3 h-3 text-emerald-600 dark:text-emerald-400 stroke-[3]" />
                                                  <span>Connected</span>
                                                </>
                                              )}
                                            </span>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                ) : (
                                  <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-amber-300/90 dark:border-amber-800/80 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <div>
                                      <p className="text-xs font-semibold text-neutral-900 dark:text-neutral-100">
                                        No Facebook Page connected
                                      </p>
                                      <p className="text-[11px] text-neutral-500 dark:text-neutral-400 mt-0.5">
                                        {isFacebookProfileExpired
                                          ? "Your Facebook session expired. Re-authorize Facebook and select at least one Facebook Page."
                                          : "No managed Facebook Page was authorized. Re-authorize Facebook and select at least one Page to complete onboarding."}
                                      </p>
                                    </div>

                                    <button
                                      type="button"
                                      onClick={handleConnectFacebook}
                                      disabled={isConnectingFacebook || isLoadingFacebook}
                                      className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                                    >
                                      {isConnectingFacebook ? (
                                        <>
                                          <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                                            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                          </svg>
                                          <span>Connecting...</span>
                                        </>
                                      ) : (
                                        <>
                                          <FacebookIcon className="w-4 h-4 text-white" />
                                          <span>Re-authorize Facebook</span>
                                        </>
                                      )}
                                    </button>
                                  </div>
                                )}
                              </div>
                            ) : (
                              <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-neutral-200/80 dark:border-neutral-800 transition-all">
                                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                  <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 flex items-center justify-center text-[#1877F2] shrink-0">
                                      <FacebookIcon className="w-5 h-5" />
                                    </div>
                                    <div>
                                      <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                                        Facebook Account
                                      </span>
                                      <h4 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mt-0.5">
                                        Connect your Facebook account
                                      </h4>
                                      <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                                        Connect your Facebook Profile and Pages in one step to verify your identity and complete onboarding.
                                      </p>
                                    </div>
                                  </div>

                                  <button
                                    type="button"
                                    onClick={handleConnectFacebook}
                                    disabled={isConnectingFacebook || isLoadingFacebook}
                                    className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1877F2] hover:bg-[#166fe5] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                                  >
                                    {isConnectingFacebook ? (
                                      <>
                                        <svg className="animate-spin w-4 h-4 text-white" fill="none" viewBox="0 0 24 24">
                                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                        </svg>
                                        <span>Connecting...</span>
                                      </>
                                    ) : (
                                      <>
                                        <FacebookIcon className="w-4 h-4 text-white" />
                                        <span>Connect Facebook</span>
                                      </>
                                    )}
                                  </button>
                                </div>
                              </div>
                            )}

                            {/* Facebook Notification Banner */}
                            {facebookFeedback && (
                              <div
                                className={`text-[11px] p-2.5 rounded-xl flex items-center justify-between gap-2 ${
                                  facebookFeedback.type === "success"
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900"
                                    : facebookFeedback.type === "warning"
                                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200 dark:border-amber-900"
                                    : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400 border border-red-200 dark:border-red-900"
                                }`}
                              >
                                <span>{facebookFeedback.message}</span>
                                <button
                                  type="button"
                                  onClick={() => setFacebookFeedback(null)}
                                  className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </div>
                            )}
                          </div>
                          {/* YouTube Channel Connection */}
                          <div className="col-span-1 sm:col-span-2 space-y-2">
                            {isLoadingYouTube ? (
                              <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-neutral-200/80 dark:border-neutral-800 flex items-center gap-3">
                                <svg className="animate-spin w-5 h-5 text-red-500" fill="none" viewBox="0 0 24 24">
                                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                                </svg>
                                <span className="text-xs text-neutral-500 dark:text-neutral-400 font-medium">
                                  Checking YouTube connection status...
                                </span>
                              </div>
                            ) : isYouTubeConnected || isYouTubeExpired ? (
                              <div className="space-y-2.5">
                                {connectedYouTubeChannels.map((ch) => (
                                  <div
                                    key={ch.channelId}
                                    className={`p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border transition-all ${
                                      isYouTubeExpired
                                        ? "border-amber-300/90 dark:border-amber-800/80"
                                        : "border-emerald-200/80 dark:border-emerald-800/80"
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-3">
                                      <div className="flex items-center gap-3 min-w-0">
                                        {ch.profilePictureUrl ? (
                                          <img
                                            src={ch.profilePictureUrl}
                                            alt={ch.channelTitle || "YouTube Channel"}
                                            referrerPolicy="no-referrer"
                                            className="w-10 h-10 rounded-full object-cover border border-neutral-200 dark:border-neutral-700 shrink-0"
                                          />
                                        ) : (
                                          <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/40 flex items-center justify-center text-red-600 shrink-0">
                                            <YoutubeIcon className="w-5 h-5" />
                                          </div>
                                        )}
                                        <div className="min-w-0">
                                          <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 dark:text-neutral-400 block">
                                            YouTube Channel
                                          </span>
                                          <span className="text-sm font-bold text-neutral-900 dark:text-neutral-100 block mt-0.5 truncate">
                                            {ch.channelTitle || "YouTube Channel"}
                                          </span>
                                          {ch.customUrl && (
                                            <span className="text-xs text-neutral-500 dark:text-neutral-400 block truncate">
                                              {ch.customUrl}
                                            </span>
                                          )}
                                        </div>
                                      </div>

                                      <span
                                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold shrink-0 ${
                                          isYouTubeExpired
                                            ? "bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800"
                                            : "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800"
                                        }`}
                                      >
                                        {isYouTubeConnected ? "✓ Connected" : "Expired"}
                                      </span>
                                    </div>

                                    {isYouTubeExpired && (
                                      <button
                                        type="button"
                                        onClick={handleConnectYouTube}
                                        disabled={isConnectingYouTube}
                                        className="mt-3 w-full py-2 px-3 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                                      >
                                        {isConnectingYouTube ? "Redirecting..." : "Re-authorize YouTube"}
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <div className="p-4 rounded-2xl bg-neutral-50/70 dark:bg-neutral-900/40 border border-neutral-200/80 dark:border-neutral-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-10 h-10 rounded-full bg-red-50 dark:bg-red-950/40 flex items-center justify-center text-red-600 shrink-0">
                                    <YoutubeIcon className="w-5 h-5" />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="text-sm font-bold text-neutral-900 dark:text-neutral-100">
                                      Connect YouTube <span className="text-red-500">*</span>
                                    </p>
                                    <p className="text-xs text-neutral-500 dark:text-neutral-400">
                                      Verify your YouTube channel and sync subscriber metrics
                                    </p>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={handleConnectYouTube}
                                  disabled={isConnectingYouTube}
                                  className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors shrink-0 cursor-pointer disabled:opacity-60"
                                >
                                  {isConnectingYouTube ? "Connecting..." : "Connect YouTube"}
                                </button>
                              </div>
                            )}

                            {youtubeFeedback && (
                              <div
                                className={`text-[11px] p-2.5 rounded-xl flex items-center justify-between gap-2 ${
                                  youtubeFeedback.type === "success"
                                    ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900"
                                    : youtubeFeedback.type === "warning"
                                    ? "bg-amber-50 text-amber-700 dark:bg-amber-950/30 dark:text-amber-400 border border-amber-200 dark:border-amber-900"
                                    : "bg-red-50 text-red-700 dark:bg-red-950/30 dark:text-red-400 border border-red-200 dark:border-red-900"
                                }`}
                              >
                                <span>{youtubeFeedback.message}</span>
                                <button
                                  type="button"
                                  onClick={() => setYoutubeFeedback(null)}
                                  className="text-xs opacity-60 hover:opacity-100 cursor-pointer"
                                >
                                  ✕
                                </button>
                              </div>
                            )}
                          </div>
                          {/* TikTok */}
                          <div className="relative flex items-center">
                            <TiktokIcon className="w-4 h-4 text-neutral-900 dark:text-neutral-100 absolute left-3" />
                            <input
                              type="text"
                              name="tiktok"
                              value={formData.socialLinks.tiktok}
                              onChange={handleSocialChange}
                              placeholder="TikTok Username / URL"
                              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-pink-500 transition-all"
                            />
                          </div>
                          {/* X (Twitter) */}
                          <div className="relative flex items-center">
                            <XTwitterIcon className="w-3.5 h-3.5 text-neutral-900 dark:text-neutral-100 absolute left-3" />
                            <input
                              type="text"
                              name="twitter"
                              value={formData.socialLinks.twitter || ""}
                              onChange={handleSocialChange}
                              placeholder="X (Twitter) Username / URL"
                              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-pink-500 transition-all"
                            />
                          </div>
                          {/* Website / Media Kit */}
                          <div className="relative flex items-center">
                            <GlobeIcon className="w-4 h-4 text-neutral-500 absolute left-3" />
                            <input
                              type="text"
                              name="website"
                              value={formData.socialLinks.website}
                              onChange={handleSocialChange}
                              placeholder="Website / Media Kit URL"
                              className="w-full pl-9 pr-3 py-2 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-pink-500 transition-all"
                            />
                          </div>
                        </div>
                      </div>

                      {/* Date of Birth & Gender Identity */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {/* Date of Birth */}
                        <div className="space-y-1.5">
                          <label htmlFor="dob" className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                            Date of Birth *
                          </label>
                          <div className="relative flex items-center">
                            <CalendarIcon className="w-4 h-4 text-neutral-400 absolute left-3 pointer-events-none" />
                            <input
                              id="dob"
                              type="date"
                              max={new Date().toISOString().split("T")[0]}
                              disabled={isSubmitting}
                              value={formData.dob}
                              onChange={(e) => {
                                setFormData((prev) => ({ ...prev, dob: e.target.value }));
                                setValidationError(null);
                              }}
                              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:border-pink-500 transition-all cursor-pointer"
                            />
                          </div>
                        </div>

                        {/* Gender Identity */}
                        <div className="space-y-1.5">
                          <label htmlFor="gender" className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                            Gender *
                          </label>
                          <select
                            id="gender"
                            disabled={isSubmitting}
                            value={formData.gender}
                            onChange={(e) => {
                              setFormData((prev) => ({ ...prev, gender: e.target.value }));
                              setValidationError(null);
                            }}
                            className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:border-pink-500 transition-all cursor-pointer"
                          >
                            <option value="">Select Gender</option>
                            {GENDER_OPTIONS.map((g) => (
                              <option key={g.id} value={g.id}>
                                {g.label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {/* Languages */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                          Languages (Spoken & Content) *
                        </label>
                        {formData.languages.length > 0 && (
                          <div className="flex flex-wrap gap-1.5 mb-1.5">
                            {formData.languages.map((lang) => (
                              <span
                                key={lang}
                                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-pink-50 dark:bg-pink-950/40 border border-pink-200 text-pink-700 dark:text-pink-300 text-xs font-medium"
                              >
                                <span>{lang}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRemoveLanguage(lang)}
                                  className="hover:opacity-75 cursor-pointer"
                                >
                                  <XMarkIcon className="w-3 h-3" />
                                </button>
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={languageInput}
                            onChange={(e) => setLanguageInput(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") {
                                e.preventDefault();
                                handleAddLanguage(e);
                              }
                            }}
                            placeholder="Type a language (e.g. English, Hindi) and press Enter"
                            className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-900 dark:text-neutral-100 placeholder:text-neutral-400 focus:outline-none focus:border-pink-500 transition-all"
                          />
                          <button
                            type="button"
                            onClick={handleAddLanguage}
                            disabled={!languageInput.trim()}
                            className="px-3.5 py-2 rounded-xl bg-neutral-950 text-white dark:bg-neutral-100 dark:text-neutral-950 text-xs font-medium cursor-pointer disabled:opacity-40"
                          >
                            Add
                          </button>
                        </div>
                        <div className="flex flex-wrap gap-1 pt-1">
                          {POPULAR_LANGUAGES.slice(0, 5).map((l) => (
                            <button
                              key={l}
                              type="button"
                              onClick={() => {
                                if (!formData.languages.includes(l)) {
                                  setFormData((prev) => ({
                                    ...prev,
                                    languages: [...prev.languages, l],
                                  }));
                                }
                              }}
                              className="text-[11px] px-2 py-0.5 rounded-md bg-neutral-50 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 cursor-pointer"
                            >
                              + {l}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Ethnicity */}
                      <div className="space-y-1.5">
                        <label htmlFor="ethnicity" className="text-xs font-semibold uppercase tracking-wider text-neutral-800 dark:text-neutral-200 block">
                          Ethnicity / Cultural Background (Optional)
                        </label>
                        <select
                          id="ethnicity"
                          disabled={isSubmitting}
                          value={
                            ETHNICITY_OPTIONS.includes(formData.ethnicity)
                              ? formData.ethnicity
                              : formData.ethnicity
                              ? "Other"
                              : ""
                          }
                          onChange={(e) => {
                            const val = e.target.value;
                            if (val === "Other") {
                              setFormData((prev) => ({
                                ...prev,
                                ethnicity: prev.ethnicity && !ETHNICITY_OPTIONS.includes(prev.ethnicity) ? prev.ethnicity : "Other",
                              }));
                            } else {
                              setFormData((prev) => ({ ...prev, ethnicity: val }));
                            }
                            setValidationError(null);
                          }}
                          className="w-full px-3 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-neutral-900 dark:text-neutral-100 text-sm focus:outline-none focus:border-pink-500 transition-all cursor-pointer"
                        >
                          <option value="">Select ethnicity (optional) / Prefer not to disclose</option>
                          {ETHNICITY_OPTIONS.map((eth) => (
                            <option key={eth} value={eth}>{eth}</option>
                          ))}
                          <option value="Other">Other</option>
                        </select>
                        {(formData.ethnicity === "Other" ||
                          (formData.ethnicity && !ETHNICITY_OPTIONS.includes(formData.ethnicity))) && (
                          <input
                            type="text"
                            maxLength={100}
                            value={formData.ethnicity === "Other" ? "" : formData.ethnicity}
                            onChange={(e) => setFormData((prev) => ({ ...prev, ethnicity: e.target.value || "Other" }))}
                            placeholder="Specify ethnicity (optional)"
                            className="w-full px-3 py-2 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs mt-2"
                          />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =========================================================
                  STEP 2: PORTFOLIO WORK
              ========================================================= */}
              {currentStep === 2 && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-neutral-100 dark:border-neutral-800">
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-neutral-950 dark:text-white tracking-tight">
                        Portfolio Work
                      </h2>
                      <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
                        Showcase your top past collaborations, campaigns, or creative content. Add at least 1 project to proceed.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenAddProject}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-neutral-200 font-sans font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer shrink-0"
                    >
                      <PlusIcon className="w-4 h-4" />
                      <span>Add Project</span>
                    </button>
                  </div>

                  {/* Projects List Counter */}
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-neutral-500 pt-1">
                    <span>Projects Added ({portfolios?.length || 0})</span>
                    <span className="text-pink-600 font-medium">
                      {portfolios && portfolios.length > 0
                        ? "✓ Portfolio requirement satisfied"
                        : "* At least 1 project required"}
                    </span>
                  </div>

                  {/* Portfolio Projects Cards */}
                  {Array.isArray(portfolios) && portfolios.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[500px] overflow-y-auto pr-1">
                      {portfolios.map((item) => {
                        const projectId = item._id || item.id;
                        return (
                          <div
                            key={projectId}
                            className="bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl overflow-hidden flex flex-col justify-between group shadow-xs hover:border-pink-500 transition-all"
                          >
                            <div className="aspect-video bg-neutral-200 dark:bg-neutral-700 relative overflow-hidden">
                              {item.coverImage ? (
                                <img
                                  src={item.coverImage}
                                  alt={item.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-neutral-400">
                                  <CameraIcon className="w-8 h-8" />
                                </div>
                              )}
                              <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-neutral-950/80 backdrop-blur-xs text-[10px] text-white font-medium">
                                {item.category || "Creative"}
                              </span>
                            </div>
                            <div className="p-3.5 space-y-1 flex-1">
                              <h3 className="font-bold text-xs sm:text-sm text-neutral-900 dark:text-neutral-100 line-clamp-1">
                                {item.title}
                              </h3>
                              {item.description && (
                                <p className="text-[11px] text-neutral-500 line-clamp-2 leading-relaxed">
                                  {item.description}
                                </p>
                              )}
                            </div>
                            <div className="px-3.5 py-2.5 border-t border-neutral-200/60 dark:border-neutral-700/60 flex items-center justify-end gap-2 bg-white/40 dark:bg-neutral-900/40">
                              <button
                                type="button"
                                onClick={() => handleOpenEditProject(item)}
                                className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <PencilIcon className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteProject(projectId)}
                                disabled={deletingProjectId === projectId}
                                className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:text-red-500 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <TrashIcon className="w-3 h-3" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-12 px-4 rounded-2xl border-2 border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20">
                      <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-pink-50 dark:bg-pink-950/30 text-pink-500 flex items-center justify-center">
                        <CameraIcon className="w-6 h-6" />
                      </div>
                      <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mb-1">
                        No portfolio projects added yet
                      </h3>
                      <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
                        Upload past content, campaign photos, or video links showcasing your creative abilities.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenAddProject}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 text-xs font-semibold cursor-pointer shadow-xs"
                      >
                        <PlusIcon className="w-4 h-4" />
                        <span>Add Your First Project</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* =========================================================
                  STEP 3: SERVICES & PACKAGES
              ========================================================= */}
              {currentStep === 3 && (
                <div className="space-y-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-neutral-100 dark:border-neutral-800">
                    <div>
                      <h2 className="text-lg sm:text-xl font-bold text-neutral-950 dark:text-white tracking-tight">
                        Services & Packages
                      </h2>
                      <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-0.5">
                        Set up your standard packages, deliverables, and rates. Brands can hire you directly using these offerings. Add at least 1 service to proceed.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenAddService}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-neutral-200 font-sans font-semibold text-xs sm:text-sm shadow-xs transition-all cursor-pointer shrink-0"
                    >
                      <PlusIcon className="w-4 h-4" />
                      <span>Add Service</span>
                    </button>
                  </div>

                  {/* Services Counter */}
                  <div className="flex items-center justify-between text-xs font-semibold uppercase tracking-wider text-neutral-500 pt-1">
                    <span>Services Created ({services?.length || 0})</span>
                    <span className="text-pink-600 font-medium">
                      {services?.some((s) => s.isActive !== false)
                        ? "✓ Active service requirement met"
                        : "* At least 1 active service required"}
                    </span>
                  </div>

                  {/* Services Cards */}
                  {Array.isArray(services) && services.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-1">
                      {services.map((service) => {
                        const serviceId = service._id || service.id;
                        const validDeliverables = getDeliverablesList(service.deliverables);
                        const formattedPrice = formatPrice(service);

                        return (
                          <div
                            key={serviceId}
                            className="bg-neutral-50 dark:bg-neutral-800/40 border border-neutral-200/80 dark:border-neutral-800 rounded-2xl overflow-hidden shadow-xs hover:border-pink-500 transition-all flex flex-col justify-between"
                          >
                            <div>
                              <ServiceCardCover coverImage={service.coverImage} title={service.title}>
                                <div className="absolute top-2.5 left-2.5 z-10 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/95 dark:bg-neutral-900/90 shadow-xs border border-white/20">
                                  {getPlatformIcon(service.platform)}
                                  <span className="text-[10px] font-bold tracking-wider uppercase text-neutral-900 dark:text-neutral-100">
                                    {getPlatformLabel(service.platform)}
                                  </span>
                                </div>
                                <div className="absolute top-2.5 right-2.5 z-10 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white/95 dark:bg-neutral-900/90 shadow-xs border border-white/20 text-[10px] font-semibold">
                                  <span
                                    className={`w-1.5 h-1.5 rounded-full ${
                                      service.isActive !== false ? "bg-emerald-500" : "bg-amber-500"
                                    }`}
                                  />
                                  <span className={service.isActive !== false ? "text-emerald-600" : "text-amber-600"}>
                                    {service.isActive !== false ? "Active" : "Inactive"}
                                  </span>
                                </div>
                              </ServiceCardCover>

                              <div className="p-4 space-y-2.5">
                                <div>
                                  <h3 className="font-bold text-sm text-neutral-900 dark:text-neutral-100 line-clamp-1">
                                    {service.title}
                                  </h3>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-[11px] text-neutral-500">
                                      {service.category || "Creative Campaign"}
                                    </span>
                                    {service.contentType && (
                                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-pink-50 dark:bg-pink-950/40 text-pink-600 text-[10px] font-semibold">
                                        {getContentTypeLabel(service.platform, service.contentType)}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                <div className="p-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 flex items-center justify-between">
                                  <span className="text-[11px] text-neutral-500">Starting from</span>
                                  <span className="font-bold text-sm text-neutral-900 dark:text-neutral-100">
                                    {formattedPrice}
                                  </span>
                                </div>

                                {validDeliverables.length > 0 && (
                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    {validDeliverables.slice(0, 3).map((deliv, idx) => (
                                      <span
                                        key={idx}
                                        className="px-2 py-0.5 rounded-md bg-white dark:bg-neutral-900 text-[10px] text-neutral-600 dark:text-neutral-400 border border-neutral-200 dark:border-neutral-800"
                                      >
                                        ✓ {deliv}
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            </div>

                            <div className="px-4 py-2.5 border-t border-neutral-200/60 dark:border-neutral-700/60 bg-white/40 dark:bg-neutral-900/40 flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => handleOpenEditService(service)}
                                className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:text-neutral-900 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <PencilIcon className="w-3 h-3" />
                                <span>Edit</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteService(serviceId)}
                                disabled={deletingServiceId === serviceId}
                                className="px-2.5 py-1 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 hover:text-red-500 text-xs font-medium inline-flex items-center gap-1 cursor-pointer"
                              >
                                <TrashIcon className="w-3 h-3" />
                                <span>Delete</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-center py-12 px-4 rounded-2xl border-2 border-dashed border-neutral-200 dark:border-neutral-800 bg-neutral-50/50 dark:bg-neutral-800/20">
                      <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-pink-50 dark:bg-pink-950/30 text-pink-500 flex items-center justify-center">
                        <TagIcon className="w-6 h-6" />
                      </div>
                      <h3 className="text-sm font-bold text-neutral-900 dark:text-neutral-100 mb-1">
                        No services added yet
                      </h3>
                      <p className="text-xs text-neutral-500 max-w-sm mx-auto mb-4">
                        Define your collaboration packages and delivery timelines for brands.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenAddService}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 text-xs font-semibold cursor-pointer shadow-xs"
                      >
                        <PlusIcon className="w-4 h-4" />
                        <span>Add Your First Service</span>
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* =========================================================
                  STEP 4: PAYMENT DETAILS (STRIPE CARD VERIFICATION)
              ========================================================= */}
              {currentStep === 4 && (
                <div className="max-w-xl mx-auto py-2 sm:py-6">
                  <div className="bg-white dark:bg-neutral-900 rounded-2xl border border-neutral-200/90 dark:border-neutral-800 p-6 sm:p-8 shadow-xs space-y-6">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <h3 className="text-base sm:text-lg font-semibold text-neutral-900 dark:text-white">
                          Payout Details (Optional)
                        </h3>
                        <p className="text-xs sm:text-sm text-neutral-500 dark:text-neutral-400 mt-1">
                          Add your UPI ID or Bank Account so brands can pay you directly after approving deliverables. Zero platform commission.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleContinue}
                        disabled={isSubmitting}
                        className="shrink-0 text-xs font-semibold text-[#ff4f87] hover:underline cursor-pointer disabled:opacity-50"
                      >
                        Skip for now →
                      </button>
                    </div>

                    {/* UPI ID */}
                    <div className="space-y-1.5">
                      <label className="block text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300">
                        UPI ID
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. yourname@okaxis"
                        value={payoutDetails.upiId}
                        onChange={(e) =>
                          setPayoutDetails((prev) => ({ ...prev, upiId: e.target.value }))
                        }
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#ff4f87] transition-colors"
                      />
                    </div>

                    <div className="relative flex items-center py-1">
                      <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800" />
                      <span className="shrink-0 mx-3 text-[11px] font-medium uppercase tracking-wider text-neutral-400">
                        And / Or Bank Account
                      </span>
                      <div className="flex-grow border-t border-neutral-200 dark:border-neutral-800" />
                    </div>

                    {/* Bank Account Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Account Holder Name
                        </label>
                        <input
                          type="text"
                          placeholder="Full name as per bank"
                          value={payoutDetails.bankAccount.accountHolderName}
                          onChange={(e) =>
                            setPayoutDetails((prev) => ({
                              ...prev,
                              bankAccount: { ...prev.bankAccount, accountHolderName: e.target.value },
                            }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#ff4f87] transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Bank Name (Optional)
                        </label>
                        <input
                          type="text"
                          placeholder="e.g. HDFC Bank"
                          value={payoutDetails.bankAccount.bankName}
                          onChange={(e) =>
                            setPayoutDetails((prev) => ({
                              ...prev,
                              bankAccount: { ...prev.bankAccount, bankName: e.target.value },
                            }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#ff4f87] transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          Account Number
                        </label>
                        <input
                          type="text"
                          inputMode="numeric"
                          placeholder="Enter account number"
                          value={payoutDetails.bankAccount.accountNumber}
                          onChange={(e) =>
                            setPayoutDetails((prev) => ({
                              ...prev,
                              bankAccount: { ...prev.bankAccount, accountNumber: e.target.value },
                            }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#ff4f87] transition-colors"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs sm:text-sm font-medium text-neutral-700 dark:text-neutral-300">
                          IFSC Code
                        </label>
                        <input
                          type="text"
                          maxLength={11}
                          placeholder="e.g. HDFC0001234"
                          value={payoutDetails.bankAccount.ifscCode}
                          onChange={(e) =>
                            setPayoutDetails((prev) => ({
                              ...prev,
                              bankAccount: {
                                ...prev.bankAccount,
                                ifscCode: e.target.value.toUpperCase(),
                              },
                            }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-white dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs sm:text-sm text-neutral-900 dark:text-white uppercase placeholder:text-neutral-400 focus:outline-none focus:border-[#ff4f87] transition-colors"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* =========================================================
                  ACTION BUTTONS (BOTTOM BAR)
              ========================================================= */}
              <div className="mt-8 pt-6 border-t border-neutral-100 dark:border-neutral-800 flex items-center justify-between">
                <button
                  type="button"
                  onClick={currentStep > 1 ? handleBack : () => router.push("/")}
                  disabled={isSubmitting}
                  className="px-5 py-2.5 rounded-xl bg-white dark:bg-neutral-900 border border-neutral-300 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200 hover:bg-neutral-50 dark:hover:bg-neutral-800 text-sm font-medium transition-colors cursor-pointer disabled:opacity-50"
                >
                  {currentStep > 1 && <ArrowLeftIcon className="w-4 h-4 mr-1 inline-block" />}{currentStep === 1 ? "Cancel" : "Back"}
                </button>

                <button
                  type="button"
                  onClick={handleContinue}
                  disabled={
                    isSubmitting ||
                    deletingProjectId ||
                    deletingServiceId ||
                    isInitialLoading ||
                    ((currentStep === 1 || currentStep === 4) && (isLoadingInstagram || isLoadingFacebook || isLoadingYouTube))
                  }
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-neutral-950 text-white hover:bg-neutral-800 dark:bg-neutral-100 dark:text-neutral-950 dark:hover:bg-neutral-200 text-sm font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <>
                      <svg className="animate-spin w-4 h-4 text-white dark:text-neutral-950" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                      </svg>
                      <span>Processing...</span>
                    </>
                  ) : (
                    <>
                      <span>
                        {currentStep === 1
                          ? "Continue"
                          : currentStep === 2
                          ? "Continue to Services"
                          : currentStep === 3
                          ? "Continue to Payment Details"
                          : "Complete Onboarding"}
                      </span>
                      <ArrowRightIcon className="w-4 h-4" />
                    </>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </main>

      {/* =========================================================
          MODALS FOR PORTFOLIO AND SERVICES
      ========================================================= */}
      <PortfolioFormModal
        isOpen={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        project={editingProject}
        onSuccess={() => {
          setIsProjectModalOpen(false);
          dispatch(getPortfolios());
        }}
      />

      <ServiceFormModal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        service={editingService}
        onSuccess={() => {
          setIsServiceModalOpen(false);
          dispatch(getServices({ limit: 50 }));
        }}
      />

      {/* =========================================================
          MODAL: MULTIPLE INSTAGRAM ACCOUNTS SELECTION
      ========================================================= */}
      {isSelectionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5 animate-in zoom-in-95 duration-150">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-pink-50 dark:bg-pink-950/40 text-pink-500 flex items-center justify-center shrink-0">
                <InstagramIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-neutral-950 dark:text-white">
                  Select Instagram Account
                </h3>
                <p className="text-xs text-neutral-500 dark:text-neutral-400 mt-0.5">
                  Multiple professional accounts were found. Choose which one to connect.
                </p>
              </div>
            </div>

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {isLoadingSelectableAccounts ? (
                <div className="flex flex-col items-center justify-center py-8 text-neutral-400 gap-2">
                  <svg className="animate-spin w-5 h-5 text-[#ff2d6c]" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                  </svg>
                  <p className="text-xs">Loading available Instagram accounts...</p>
                </div>
              ) : selectableAccounts.length === 0 ? (
                <div className="text-center py-6 text-xs text-neutral-400">
                  No accounts found. Please reconnect to try again.
                </div>
              ) : (
                selectableAccounts.map((acc) => {
                  const isSelected = selectedAccountId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => setSelectedAccountId(acc.id)}
                      className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#ff2d6c] bg-pink-50/50 dark:bg-pink-950/20 shadow-xs"
                          : "border-neutral-200 dark:border-neutral-800 hover:border-neutral-300 dark:hover:border-neutral-700 bg-white dark:bg-neutral-950"
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold ${
                          isSelected
                            ? "bg-[#ff2d6c] text-white"
                            : "bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300"
                        }`}>
                          @
                        </div>
                        <div>
                          <p className="text-xs font-bold text-neutral-900 dark:text-neutral-100">
                            @{acc.username}
                          </p>
                          <p className="text-[10px] text-neutral-400">
                            ID: {acc.id}
                          </p>
                        </div>
                      </div>
                      <div className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                        isSelected
                          ? "border-[#ff2d6c] bg-[#ff2d6c] text-white"
                          : "border-neutral-300 dark:border-neutral-700"
                      }`}>
                        {isSelected && <CheckIcon className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
              <button
                type="button"
                onClick={() => {
                  setIsSelectionModalOpen(false);
                  setPendingSelectionTicket(null);
                  setSelectedAccountId("");
                  setSelectableAccounts([]);
                  setInstagramFeedback({
                    type: "warning",
                    message: "Instagram account selection was cancelled."
                  });
                }}
                disabled={isSelectingAccount}
                className="px-4 py-2 rounded-xl text-xs font-medium text-neutral-600 dark:text-neutral-400 hover:text-neutral-900 dark:hover:text-neutral-100 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAccountSelection}
                disabled={!selectedAccountId || isSelectingAccount || isLoadingSelectableAccounts}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ff2d6c] hover:bg-[#e0144c] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSelectingAccount ? (
                  <>
                    <svg className="animate-spin w-3.5 h-3.5 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Connecting...</span>
                  </>
                ) : (
                  <span>Connect Selected Account</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      <YouTubeChannelSelectionModal
        isOpen={isYouTubeSelectionModalOpen}
        onClose={() => {
          setIsYouTubeSelectionModalOpen(false);
          setYoutubeFeedback({
            type: "warning",
            message: "YouTube channel selection was cancelled. Click 'Connect YouTube' to retry."
          });
        }}
        onSuccess={(data) => {
          setIsYouTubeSelectionModalOpen(false);
          fetchConnectedYouTubeAccount();
          const count = Array.isArray(data?.channels) ? data.channels.length : 1;
          setYoutubeFeedback({
            type: "success",
            message: `${count} YouTube channel${count > 1 ? "s" : ""} connected successfully!`
          });
        }}
      />
    </div>
  );
}
