"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter, usePathname } from "next/navigation";
import { useDispatch, useSelector } from "react-redux";
import CreatorSidebar from "@/components/creator/dashboard/CreatorSidebar";
import CreatorHeader from "@/components/creator/dashboard/CreatorHeader";
import {
  getCreatorProfile,
  createCreatorProfile,
  updateCreatorProfile,
} from "@/redux/creator/profile/profile_slice";
import { fetchCreatorWorkspaces } from "@/redux/creator/workspace/workspace_slice";
import { updateAuthUserName } from "@/redux/auth/auth_slice";
import { uploadSingleImageApi } from "@/lib/upload";
import axiosInstance from "@/lib/axios";
import ProfileVerificationStatusCard from "@/components/common/ProfileVerificationStatusCard";
import FacebookPageSelectionModal from "@/components/creator/profile/FacebookPageSelectionModal";
import YouTubeChannelSelectionModal from "@/components/creator/profile/YouTubeChannelSelectionModal";

// =========================================================
// HELPER FOR INITIALS & DATE
// =========================================================
function getCreatorDisplayInitial(name) {
  if (name && typeof name === "string" && name.trim()) {
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return "CR";
}

function resolveVerifiedInstagramUrl(instagramAccount, profileConnection) {
  const activeSource =
    instagramAccount && instagramAccount.status !== "DISCONNECTED"
      ? instagramAccount
      : profileConnection && profileConnection.status !== "DISCONNECTED"
        ? profileConnection
        : null;
  const username = activeSource?.username;
  if (typeof username === "string" && username.trim()) {
    return `https://instagram.com/${username.trim()}`;
  }
  return "";
}

function resolveVerifiedFacebookUrl(facebookAccount, profileConnection) {
  const activeSource =
    facebookAccount && facebookAccount.status !== "DISCONNECTED"
      ? facebookAccount
      : profileConnection && profileConnection.status !== "DISCONNECTED"
        ? profileConnection
        : null;
  if (!activeSource) return "";
  if (typeof activeSource.pageUrl === "string" && activeSource.pageUrl.trim()) {
    return activeSource.pageUrl.trim();
  }
  if (typeof activeSource.username === "string" && activeSource.username.trim()) {
    return `https://facebook.com/${activeSource.username.trim()}`;
  }
  if (typeof activeSource.pageId === "string" && activeSource.pageId.trim()) {
    return `https://facebook.com/${activeSource.pageId.trim()}`;
  }
  return "";
}

function formatJoinedDate(dateStr) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatNumber(num) {
  if (typeof num !== "number" || isNaN(num)) return "0";
  if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace(/\.0$/, "")}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, "")}K`;
  return new Intl.NumberFormat("en-IN").format(num);
}

function formatSocialMetricCount(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return "N/A";
  return formatNumber(value);
}

function formatSyncDateWithTime(dateValue) {
  if (!dateValue) return "Not synced yet";
  const date = new Date(dateValue);
  const time = date.getTime();
  if (!Number.isFinite(time) || isNaN(time) || time <= 0) {
    return "Not synced yet";
  }

  try {
    const formattedDate = new Intl.DateTimeFormat("en-GB", {
      day: "numeric",
      month: "short",
      year: "numeric",
    }).format(date);

    const formattedTime = new Intl.DateTimeFormat("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
      .format(date)
      .toLowerCase();

    return `Last synced: ${formattedDate}, ${formattedTime}`;
  } catch {
    return "Not synced yet";
  }
}

// =========================================================
// ERROR FORMATTER HELPER (EXACT BRAND SYNTAX)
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

    try {
      const json = JSON.stringify(err);
      if (json && json !== "{}") return json;
    } catch {
      // ignore serialization error
    }
  }
  return String(err) || fallback;
}

// =========================================================
// SVG ICONS
// =========================================================
function UserIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
    </svg>
  );
}

function GlobeIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 100-18 9 9 0 000 18zM2.25 12h19.5M12 2.25a15.3 15.3 0 014.5 9.75 15.3 15.3 0 01-4.5 9.75 15.3 15.3 0 01-4.5-9.75A15.3 15.3 0 0112 2.25z" />
    </svg>
  );
}

function UserGroupIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  );
}

function CheckBadgeIcon({ className = "w-4 h-4 text-secondary" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 20 20">
      <path
        fillRule="evenodd"
        d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.857-9.809a.75.75 0 00-1.214-.882l-3.483 4.79-1.88-1.88a.75.75 0 10-1.06 1.061l2.5 2.5a.75.75 0 001.137-.089l4-5.5z"
        clipRule="evenodd"
      />
    </svg>
  );
}

function CheckCircleIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function PencilIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L6.832 19.82a4.5 4.5 0 01-1.897 1.13l-2.685.8.8-2.685a4.5 4.5 0 011.13-1.897L16.863 4.487zm0 0L19.5 7.125" />
    </svg>
  );
}

function MapPinIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
    </svg>
  );
}

function MailIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21.75 6.75v10.5a2.25 2.25 0 01-2.25 2.25h-15a2.25 2.25 0 01-2.25-2.25V6.75m19.5 0A2.25 2.25 0 0019.5 4.5h-15a2.25 2.25 0 00-2.25 2.25m19.5 0v.243a2.25 2.25 0 01-1.07 1.916l-7.5 4.615a2.25 2.25 0 01-2.36 0L3.32 8.91a2.25 2.25 0 01-1.07-1.916V6.75" />
    </svg>
  );
}

function ExternalLinkIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25" />
    </svg>
  );
}

function CameraIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.827 6.175A2.31 2.31 0 015.186 7.23c-.38.054-.757.112-1.134.175C2.999 7.58 2.25 8.507 2.25 9.574V18a2.25 2.25 0 002.25 2.25h15A2.25 2.25 0 0021.75 18V9.574c0-1.067-.75-1.994-1.802-2.169a47.865 47.865 0 00-1.134-.175 2.31 2.31 0 01-1.64-1.055l-.822-1.316a2.192 2.192 0 00-1.736-1.039 48.774 48.774 0 00-5.232 0 2.192 2.192 0 00-1.736 1.039l-.821 1.316z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 12.75a4.5 4.5 0 11-9 0 4.5 4.5 0 019 0zM18.75 10.5h.008v.008h-.008V10.5z" />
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

function CalendarIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 9v7.5" />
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

function SearchIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
    </svg>
  );
}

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

function LockClosedIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" />
    </svg>
  );
}

function ShieldCheckIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
    </svg>
  );
}

function ChartBarIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
    </svg>
  );
}

function HandshakeIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 14.15v4.25c0 1.094-.787 2.036-1.872 2.18-2.087.277-4.216.42-6.378.42s-4.291-.143-6.378-.42c-1.085-.144-1.872-1.086-1.872-2.18v-4.25m16.5 0a2.18 2.18 0 00.75-1.661V8.706c0-1.081-.768-2.015-1.837-2.175a48.114 48.114 0 00-3.413-.387m4.5 8.006c-.194.165-.42.295-.673.38A23.978 23.978 0 0112 15.75c-2.648 0-5.195-.429-7.577-1.22a2.016 2.016 0 01-.673-.38m0 0A2.18 2.18 0 013 12.489V8.706c0-1.081.768-2.015 1.837-2.175a48.111 48.111 0 013.413-.387m7.5 0V5.25A2.25 2.25 0 0013.5 3h-3a2.25 2.25 0 00-2.25 2.25v.894m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  );
}

function GenderIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 3h5v5m0-5l-6 6m1 4a5 5 0 11-7.07-7.07 5 5 0 017.07 7.07z" />
    </svg>
  );
}

function UsersIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  );
}

function ArrowLeftIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
    </svg>
  );
}

function UploadIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5" />
    </svg>
  );
}

function LinkIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M13.19 8.688a4.5 4.5 0 011.242 7.244l-4.5 4.5a4.5 4.5 0 01-6.364-6.364l1.757-1.757m13.35-.622l1.757-1.757a4.5 4.5 0 00-6.364-6.364l-4.5 4.5a4.5 4.5 0 001.242 7.244" />
    </svg>
  );
}

function ShareIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M7.217 10.907a2.25 2.25 0 100 2.186m0-2.186c.18.324.283.696.283 1.093s-.103.77-.283 1.093m0-2.186l9.566-5.314m-9.566 7.5l9.566 5.314m0 0a2.25 2.25 0 103.935 2.186 2.25 2.25 0 00-3.935-2.186zm0-12.814a2.25 2.25 0 103.933-2.185 2.25 2.25 0 00-3.933 2.185z" />
    </svg>
  );
}

function EyeIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

function GenderFemaleIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4a5 5 0 100 10 5 5 0 000-10zm0 10v6m-3-3h6" />
    </svg>
  );
}

function GenderMaleIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M10 14a5 5 0 100-10 5 5 0 000 10zm4-10h6m0 0v6m0-6L14 10" />
    </svg>
  );
}

function GenderNonBinaryIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M18.178 8c5.096 0 5.096 8 0 8-5.095 0-7.267-8-12.356-8-5.096 0-5.096 8 0 8 5.095 0 7.261-8 12.356-8z" />
    </svg>
  );
}

function GenderOtherIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

function GenderPrivateIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 3l18 18" />
    </svg>
  );
}

function StarIcon({ className = "w-4 h-4", filled = true }) {
  return (
    <svg
      className={className}
      fill={filled ? "currentColor" : "none"}
      viewBox="0 0 24 24"
      stroke="currentColor"
      strokeWidth={1.5}
    >
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z"
      />
    </svg>
  );
}

function SyncArrowsIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.023 9.348h4.992v-.001M2.985 19.644v-4.992m0 0h4.992m-4.993 0l3.181 3.183a8.25 8.25 0 0013.803-3.7M4.031 9.865a8.25 8.25 0 0113.803-3.7l3.181 3.182m0-4.991v4.99" />
    </svg>
  );
}

function ClockIcon({ className = "w-3.5 h-3.5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

function AlertCircleIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
    </svg>
  );
}

function LayersIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.429 9.75L2.25 12l4.179 2.25m0-4.5l5.571 3 5.571-3m-11.142 0L2.25 7.5 12 2.25l9.75 5.25-4.179 2.25m0 0L21.75 12l-4.179 2.25m0 0l4.179 2.25L12 21.75 2.25 16.5l4.179-2.25m11.142 0l-5.571 3-5.571-3" />
    </svg>
  );
}

function SocialAvatar({ url, alt, fallbackIcon, className = "w-11 h-11 rounded-xl" }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const cleanUrl = typeof url === "string" ? url.trim() : "";
  const showImage = Boolean(cleanUrl) && failedUrl !== cleanUrl;

  if (showImage) {
    return (
      /* eslint-disable-next-line @next/next/no-img-element */
      <img
        src={cleanUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailedUrl(cleanUrl)}
        className={`${className} object-cover shrink-0 border border-border-theme bg-surface-muted`}
      />
    );
  }

  return fallbackIcon;
}

function CreatorProfileSearchParamsBridge({ onOAuthQuery }) {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const lastProcessedQueryRef = useRef("");

  useEffect(() => {
    if (!searchParams) return;

    const instagramStatus = searchParams.get("instagram");
    const facebookStatus = searchParams.get("facebook");
    const youtubeStatus = searchParams.get("youtube");
    const requestedTab = searchParams.get("tab");

    if (!instagramStatus && !facebookStatus && !youtubeStatus && requestedTab !== "social") {
      return;
    }

    const currentQueryKey = searchParams.toString();
    if (lastProcessedQueryRef.current === currentQueryKey) return;
    lastProcessedQueryRef.current = currentQueryKey;

    onOAuthQuery({
      instagramStatus,
      facebookStatus,
      youtubeStatus,
      requestedTab,
      username: searchParams.get("username"),
      channelTitle: searchParams.get("channelTitle"),
      message: searchParams.get("message"),
      ticket: searchParams.get("ticket"),
      connected: searchParams.get("connected"),
      failed: searchParams.get("failed"),
    });

    const params = new URLSearchParams(searchParams.toString());
    params.delete("instagram");
    params.delete("facebook");
    params.delete("youtube");
    params.delete("channelTitle");
    params.delete("username");
    params.delete("connected");
    params.delete("failed");
    params.delete("message");
    params.delete("ticket");
    params.delete("tab");
    const newQuery = params.toString();
    const cleanUrl = newQuery ? `${pathname}?${newQuery}` : pathname;
    router.replace(cleanUrl, { scroll: false });
  }, [searchParams, router, pathname, onOAuthQuery]);

  return null;
}

// =========================================================
// ONBOARDING & PROFILE CONSTANTS (SHARED TAXONOMY)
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

const GENDER_OPTIONS = [
  { id: "female", label: "Female", desc: "She / Her", icon: GenderFemaleIcon },
  { id: "male", label: "Male", desc: "He / Him", icon: GenderMaleIcon },
  { id: "non-binary", label: "Non-binary", desc: "They / Them / Enby", icon: GenderNonBinaryIcon },
  { id: "other", label: "Other", desc: "Self-described identity", icon: GenderOtherIcon },
  { id: "prefer_not_to_say", label: "Prefer not to say", desc: "Keep private", icon: GenderPrivateIcon },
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

function formatDobForInput(dobVal) {
  if (!dobVal) return "";
  const d = new Date(dobVal);
  if (isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
}

function formatDobForDisplay(dobVal) {
  if (!dobVal) return "Not specified";
  const d = new Date(dobVal);
  if (isNaN(d.getTime())) return "Not specified";
  const formatted = d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  const today = new Date();
  let age = today.getFullYear() - d.getFullYear();
  const m = today.getMonth() - d.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < d.getDate())) {
    age--;
  }
  return age > 0 ? `${formatted} (${age} years)` : formatted;
}

function getGenderDisplay(genderVal) {
  if (!genderVal) return "Not specified";
  const found = GENDER_OPTIONS.find((g) => g.id === genderVal);
  return found ? found.label : genderVal;
}

// =========================================================
// SHARED AVATAR PREVIEW COMPONENT (EXACT BRAND LOGO PREVIEW SYNTAX)
// =========================================================
function CreatorAvatarPreview({
  url,
  alt = "Creator Profile Picture",
  initials = "CR",
  isUploading = false,
  className = "w-20 h-20 sm:w-22 sm:h-22",
}) {
  const [loadedUrl, setLoadedUrl] = useState(null);
  const [failedUrl, setFailedUrl] = useState(null);

  const cleanUrl = typeof url === "string" ? url.trim() : "";
  const isLoaded = Boolean(cleanUrl) && loadedUrl === cleanUrl;
  const isFailed = Boolean(cleanUrl) && failedUrl === cleanUrl;
  const isLoading = Boolean(cleanUrl) && !isLoaded && !isFailed;

  return (
    <div
      className={`relative ${className} rounded-2xl overflow-hidden shadow-sm shrink-0 flex items-center justify-center bg-[#111111] dark:bg-[#16161e] border border-border-theme dark:border-[#262632] text-white`}
    >
      {cleanUrl && !isFailed ? (
        <>
          {isLoading && (
            <div className="absolute inset-0 bg-surface-muted animate-pulse flex items-center justify-center text-text-secondary/40 font-serif font-semibold text-2xl uppercase select-none tracking-wide">
              {initials}
            </div>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            key={cleanUrl}
            src={cleanUrl}
            alt={alt}
            onLoad={() => {
              setLoadedUrl(cleanUrl);
            }}
            onError={() => {
              setFailedUrl(cleanUrl);
            }}
            className={`w-full h-full object-cover object-center transition-opacity duration-300 ${isLoaded ? "opacity-100" : "opacity-0"
              }`}
          />
        </>
      ) : (
        <div className="w-full h-full flex items-center justify-center select-none font-serif font-semibold text-3xl sm:text-4xl text-white tracking-wide">
          <div className="flex items-center">
            <span>{initials || "CR"}</span>
            <span className="text-xl sm:text-2xl font-light -mt-2.5 ml-0.5">⁺</span>
          </div>
        </div>
      )}

      {isUploading && (
        <div className="absolute inset-0 bg-black/50 backdrop-blur-xs flex flex-col items-center justify-center text-white gap-1 z-10">
          <svg
            className="animate-spin h-5 w-5 text-white"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            />
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"
            />
          </svg>
          <span className="text-[10px] font-semibold">Uploading...</span>
        </div>
      )}
    </div>
  );
}

// =========================================================
// CREATOR PROFILE FORM / VIEW COMPONENT
// =========================================================
export default function CreatorProfile() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("profile");
  const [isEditing, setIsEditing] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [saveError, setSaveError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [initialFetchDone, setInitialFetchDone] = useState(false);
  const [isRetrying, setIsRetrying] = useState(false);
  const [lastFetchError, setLastFetchError] = useState("");

  // Instagram Social Presence state
  const [instagramAccount, setInstagramAccount] = useState(null);
  const [isLoadingInstagram, setIsLoadingInstagram] = useState(true);
  const [instagramFetchError, setInstagramFetchError] = useState(null);
  const [isConnectingInstagram, setIsConnectingInstagram] = useState(false);
  const [isRefreshingInstagram, setIsRefreshingInstagram] = useState(false);
  const [isDisconnectingInstagram, setIsDisconnectingInstagram] = useState(false);
  const [instagramFeedback, setInstagramFeedback] = useState(null);

  // Instagram multiple-account selection modal state (when OAuth yields >1 IG accounts)
  const [igSelectionOpen, setIgSelectionOpen] = useState(false);
  const [igSelectableAccounts, setIgSelectableAccounts] = useState([]);
  const [igSelectedAccountId, setIgSelectedAccountId] = useState("");
  const [igSelectionTicket, setIgSelectionTicket] = useState(null);
  const [isLoadingIgAccounts, setIsLoadingIgAccounts] = useState(false);
  const [isSelectingIgAccount, setIsSelectingIgAccount] = useState(false);
  const [igSelectionError, setIgSelectionError] = useState(null);

  // Facebook Social Presence state
  const [facebookAccount, setFacebookAccount] = useState(null);
  const [facebookPages, setFacebookPages] = useState([]);
  const [facebookPersonalProfile, setFacebookPersonalProfile] = useState(null);
  const [isLoadingFacebook, setIsLoadingFacebook] = useState(true);
  const [isConnectingFacebook, setIsConnectingFacebook] = useState(false);
  const [isRefreshingFacebook, setIsRefreshingFacebook] = useState(false);
  const [refreshingFbPageId, setRefreshingFbPageId] = useState(null);
  const [isDisconnectingFacebook, setIsDisconnectingFacebook] = useState(false);
  const [disconnectingFbPageId, setDisconnectingFbPageId] = useState(null);
  const [isDisconnectingFbProfile, setIsDisconnectingFbProfile] = useState(false);
  const [facebookFeedback, setFacebookFeedback] = useState(null);

  // Facebook multiple-Page selection modal state
  const [fbSelectionModalOpen, setFbSelectionModalOpen] = useState(false);
  const [fbSelectablePages, setFbSelectablePages] = useState([]);
  const [fbSelectedPageId, setFbSelectedPageId] = useState("");
  const [fbSelectionTicket, setFbSelectionTicket] = useState(null);
  const [isLoadingFbPages, setIsLoadingFbPages] = useState(false);
  const [isSelectingFbPage, setIsSelectingFbPage] = useState(false);
  const [fbSelectionError, setFbSelectionError] = useState(null);

  // YouTube connection & channels state
  const [youtubeConnection, setYoutubeConnection] = useState(null);
  const [youtubeChannels, setYoutubeChannels] = useState([]);
  const [isLoadingYouTube, setIsLoadingYouTube] = useState(true);
  const [isConnectingYouTube, setIsConnectingYouTube] = useState(false);
  const [isRefreshingYouTube, setIsRefreshingYouTube] = useState(false);
  const [refreshingYtChannelId, setRefreshingYtChannelId] = useState(null);
  const [disconnectingYtChannelId, setDisconnectingYtChannelId] = useState(null);
  const [isDisconnectingYtConnection, setIsDisconnectingYtConnection] = useState(false);
  const [youtubeFeedback, setYoutubeFeedback] = useState(null);
  const [youtubeFetchError, setYoutubeFetchError] = useState(null);
  const [isYouTubeSelectionModalOpen, setIsYouTubeSelectionModalOpen] = useState(false);

  const fileInputRef = useRef(null);

  const dispatch = useDispatch();
  const { profile, loading, error } = useSelector(
    (state) => state.profile || {}
  );
  const authUser = useSelector((state) => state.auth?.user);
  const { workspaces, pagination: workspacePagination } = useSelector(
    (state) => state.creatorWorkspace || {}
  );

  // Fetch connected Instagram account status
  const fetchConnectedInstagramAccount = useCallback(() => {
    return axiosInstance
      .get("/creator/instagram/account")
      .then((res) => {
        setInstagramFetchError(null);
        const account = res.data?.data?.account;
        if (account && account.status !== "DISCONNECTED") {
          setInstagramAccount(account);
        } else {
          setInstagramAccount(null);
        }
      })
      .catch((err) => {
        setInstagramAccount(null);
        const msg =
          err.response?.data?.message ||
          "Could not load Instagram connection status. Please refresh and try again.";
        setInstagramFetchError(msg);
      })
      .finally(() => {
        setIsLoadingInstagram(false);
      });
  }, []);

  // Fetch connected Facebook Page details
  const fetchConnectedFacebookAccount = useCallback(() => {
    return axiosInstance
      .get("/creator/facebook/account")
      .then((res) => {
        const data = res.data?.data || {};
        const account = data.account && data.account.status !== "DISCONNECTED" ? data.account : null;
        const pages = Array.isArray(data.connectedPages)
          ? data.connectedPages.filter((page) => page && page.status !== "DISCONNECTED")
          : account
          ? [account]
          : [];
        const personalProfile =
          data.personalProfile && data.personalProfile.status !== "DISCONNECTED"
            ? data.personalProfile
            : null;
        setFacebookPages(pages);
        setFacebookPersonalProfile(personalProfile);
        setFacebookAccount(account);
        return { account, connectedPages: pages, personalProfile };
      })
      .catch(() => {
        setFacebookAccount(null);
        setFacebookPages([]);
        setFacebookPersonalProfile(null);
        setFacebookFeedback({ type: "error", message: "Could not load Facebook connection status. Please refresh and try again." });
        return null;
      })
      .finally(() => {
        setIsLoadingFacebook(false);
      });
  }, []);

  const fetchConnectedYouTubeAccount = useCallback(() => {
    setIsLoadingYouTube(true);
    setYoutubeFetchError(null);
    return axiosInstance
      .get("/creator/youtube/account")
      .then((res) => {
        const data = res.data?.data || {};
        const conn = data.connection || null;
        const channels = Array.isArray(data.channels) ? data.channels : [];
        setYoutubeConnection(conn);
        setYoutubeChannels(channels);
        return { connection: conn, channels };
      })
      .catch((err) => {
        setYoutubeFetchError(
          err?.response?.data?.message || "Unable to load YouTube account status. Please try again."
        );
        return null;
      })
      .finally(() => {
        setIsLoadingYouTube(false);
      });
  }, []);

  useEffect(() => {
    fetchConnectedInstagramAccount();
    fetchConnectedFacebookAccount();
    fetchConnectedYouTubeAccount();
  }, [fetchConnectedInstagramAccount, fetchConnectedFacebookAccount, fetchConnectedYouTubeAccount]);

  // Handle OAuth callback query parameters returning to Profile -> Social Presence
  const handleOAuthQuery = useCallback(
    ({ instagramStatus, facebookStatus, youtubeStatus, requestedTab, username, channelTitle, message, ticket, connected, failed }) => {
      setIsEditing(false);
      setActiveTab("social");

      if (instagramStatus) {
        if (instagramStatus === "success") {
          const rawUser = username?.trim();
          const displayUser = rawUser
            ? rawUser.startsWith("@")
              ? rawUser
              : `@${rawUser}`
            : null;
          setInstagramFeedback({
            type: "success",
            message: displayUser
              ? `Instagram account ${displayUser} connected successfully!`
              : "Instagram account connected successfully!",
          });
          fetchConnectedInstagramAccount();
          dispatch(getCreatorProfile());
        } else if (instagramStatus === "cancelled") {
          setInstagramFeedback({
            type: "warning",
            message: "Instagram connection was cancelled. No changes were made.",
          });
        } else if (instagramStatus === "multiple_accounts") {
          if (ticket) {
            setIgSelectionTicket(ticket);
            setIgSelectedAccountId("");
            setIgSelectableAccounts([]);
            setIgSelectionError(null);
            setIsLoadingIgAccounts(true);
            setIgSelectionOpen(true);
            setInstagramFeedback(null);

            axiosInstance
              .post("/creator/instagram/pending-accounts", { ticket })
              .then((res) => {
                const accounts = res.data?.data?.accounts;
                if (Array.isArray(accounts) && accounts.length > 0) {
                  setIgSelectableAccounts(accounts);
                } else {
                  setIgSelectionOpen(false);
                  setInstagramFeedback({
                    type: "warning",
                    message: "No eligible Instagram accounts were found in this session. Please reconnect.",
                  });
                }
              })
              .catch((err) => {
                setIgSelectionOpen(false);
                setInstagramFeedback({
                  type: "error",
                  message:
                    err.response?.data?.message ||
                    "Failed to load eligible Instagram accounts. Please try reconnecting.",
                });
              })
              .finally(() => {
                setIsLoadingIgAccounts(false);
              });
          } else {
            setInstagramFeedback({
              type: "info",
              message:
                "Multiple Instagram Professional accounts were found. Please ensure only one account is linked or try connecting again.",
            });
          }
        } else if (instagramStatus === "error") {
          setInstagramFeedback({
            type: "error",
            message: message?.trim() || "Instagram authorization failed. Please try again.",
          });
        }
      }

      if (facebookStatus) {
        if (facebookStatus === "connected" || facebookStatus === "profile_connected") {
          fetchConnectedFacebookAccount().then((fbResult) => {
            if (!fbResult) return;
            if (fbResult.connectedPages?.length > 0) {
              setFacebookFeedback({
                type: "success",
                message: "Facebook Page connected successfully!",
              });
            } else if (fbResult.personalProfile?.status === "CONNECTED") {
              setFacebookFeedback({
                type: "info",
                message: "Personal Facebook Profile connected! No Facebook Pages were found to link.",
              });
            } else {
              setFacebookFeedback({
                type: "success",
                message: "Facebook connection updated successfully!",
              });
            }
          });
          dispatch(getCreatorProfile());
        } else if (facebookStatus === "partial") {
          fetchConnectedFacebookAccount();
          dispatch(getCreatorProfile());
          setFacebookFeedback({
            type: "warning",
            message:
              `Connected ${connected || "some"} Facebook Page(s), but ${failed || "1"} could not be linked` +
              (message?.trim() ? `: ${message.trim()}` : "."),
          });
        } else if (facebookStatus === "cancelled") {
          setFacebookFeedback({
            type: "warning",
            message: "Facebook Page connection was cancelled. No changes were made.",
          });
        } else if (facebookStatus === "multiple_pages") {
          if (ticket) {
            setFbSelectionTicket(ticket);
            setFbSelectedPageId("");
            setFbSelectablePages([]);
            setFbSelectionError(null);
            setIsLoadingFbPages(true);
            setFbSelectionModalOpen(true);
            setFacebookFeedback(null);

            axiosInstance
              .post("/creator/facebook/pending-accounts", { ticket })
              .then((res) => {
                const pages = res.data?.data?.pages || res.data?.data?.accounts;
                if (Array.isArray(pages) && pages.length > 0) {
                  setFbSelectablePages(pages);
                } else {
                  setFbSelectionModalOpen(false);
                  setFacebookFeedback({
                    type: "warning",
                    message: "No eligible Facebook Pages were found in this selection session. Please reconnect.",
                  });
                }
              })
              .catch((err) => {
                setFbSelectionModalOpen(false);
                setFacebookFeedback({
                  type: "error",
                  message:
                    err.response?.data?.message ||
                    "Failed to load eligible Facebook Pages. Please try reconnecting.",
                });
              })
              .finally(() => {
                setIsLoadingFbPages(false);
              });
          } else {
            setFacebookFeedback({
              type: "error",
              message: "Missing selection session ticket for Facebook Pages. Please try connecting again.",
            });
          }
        } else if (facebookStatus === "error") {
          setFacebookFeedback({
            type: "error",
            message: message?.trim() || "Facebook authorization failed. Please try again.",
          });
        }
      }

      if (youtubeStatus) {
        if (youtubeStatus === "connected") {
          fetchConnectedYouTubeAccount();
          dispatch(getCreatorProfile());
          setYoutubeFeedback({
            type: "success",
            message: channelTitle?.trim()
              ? `YouTube channel "${channelTitle.trim()}" connected successfully!`
              : "YouTube channel connected successfully!",
          });
        } else if (youtubeStatus === "multiple_channels") {
          setIsYouTubeSelectionModalOpen(true);
        } else if (youtubeStatus === "cancelled") {
          setYoutubeFeedback({
            type: "warning",
            message: "YouTube authorization was cancelled.",
          });
        } else if (youtubeStatus === "error") {
          setYoutubeFeedback({
            type: "error",
            message: message?.trim() || "YouTube authorization failed. Please try again.",
          });
        }
      }

      if (requestedTab === "social") {
        setActiveTab("social");
      }
    },
    [dispatch, fetchConnectedInstagramAccount, fetchConnectedFacebookAccount, fetchConnectedYouTubeAccount]
  );

  // YouTube OAuth, sync & disconnect handlers
  const handleConnectYouTube = async () => {
    setIsConnectingYouTube(true);
    setYoutubeFeedback(null);
    try {
      const res = await axiosInstance.get("/creator/youtube/connect?origin=profile");
      const authUrl = res.data?.data?.authUrl;
      if (!authUrl || typeof authUrl !== "string") {
        throw new Error("Authorization URL was not returned by server.");
      }
      window.location.href = authUrl;
    } catch (err) {
      setYoutubeFeedback({
        type: "error",
        message: err?.response?.data?.message || err?.message || "Failed to initiate YouTube connection.",
      });
      setIsConnectingYouTube(false);
    }
  };

  const handleRefreshYouTubeAll = async () => {
    setIsRefreshingYouTube(true);
    setYoutubeFeedback(null);
    try {
      await axiosInstance.post("/creator/youtube/refresh");
      await fetchConnectedYouTubeAccount();
      setYoutubeFeedback({
        type: "success",
        message: "YouTube channel metrics refreshed successfully.",
      });
    } catch (err) {
      setYoutubeFeedback({
        type: "error",
        message: err?.response?.data?.message || "Failed to refresh YouTube metrics.",
      });
    } finally {
      setIsRefreshingYouTube(false);
    }
  };

  const handleRefreshYouTubeChannel = async (channelId) => {
    setRefreshingYtChannelId(channelId);
    setYoutubeFeedback(null);
    try {
      await axiosInstance.post(`/creator/youtube/channels/${encodeURIComponent(channelId)}/refresh`);
      await fetchConnectedYouTubeAccount();
      setYoutubeFeedback({
        type: "success",
        message: "YouTube channel refreshed successfully.",
      });
    } catch (err) {
      setYoutubeFeedback({
        type: "error",
        message: err?.response?.data?.message || "Failed to refresh YouTube channel.",
      });
    } finally {
      setRefreshingYtChannelId(null);
    }
  };

  const handleDisconnectYouTubeChannel = async (channelId, title) => {
    if (!window.confirm(`Disconnect YouTube channel "${title || channelId}" from CreatorLink?`)) {
      return;
    }
    setDisconnectingYtChannelId(channelId);
    setYoutubeFeedback(null);
    try {
      await axiosInstance.delete(`/creator/youtube/channels/${encodeURIComponent(channelId)}`);
      await fetchConnectedYouTubeAccount();
      dispatch(getCreatorProfile());
      setYoutubeFeedback({
        type: "info",
        message: `Disconnected YouTube channel "${title || channelId}".`,
      });
    } catch (err) {
      setYoutubeFeedback({
        type: "error",
        message: err?.response?.data?.message || "Failed to disconnect YouTube channel.",
      });
    } finally {
      setDisconnectingYtChannelId(null);
    }
  };

  const handleDisconnectYouTubeConnection = async () => {
    if (
      !window.confirm(
        "Disconnect your Google/YouTube connection? This will disconnect all linked YouTube channels and revoke access."
      )
    ) {
      return;
    }
    setIsDisconnectingYtConnection(true);
    setYoutubeFeedback(null);
    try {
      await axiosInstance.delete("/creator/youtube/connection");
      await fetchConnectedYouTubeAccount();
      dispatch(getCreatorProfile());
      setYoutubeFeedback({
        type: "info",
        message: "Google/YouTube connection disconnected.",
      });
    } catch (err) {
      setYoutubeFeedback({
        type: "error",
        message: err?.response?.data?.message || "Failed to disconnect Google/YouTube connection.",
      });
    } finally {
      setIsDisconnectingYtConnection(false);
    }
  };

  // Instagram OAuth, sync, disconnect & selection handlers
  const handleConnectInstagram = async () => {
    setIsConnectingInstagram(true);
    setInstagramFeedback(null);
    try {
      const res = await axiosInstance.get("/creator/instagram/connect?origin=profile");
      const authUrl = res.data?.data?.authUrl;
      if (!authUrl || typeof authUrl !== "string") {
        throw new Error("Authorization URL was not returned by the server.");
      }
      window.location.href = authUrl;
    } catch (err) {
      setInstagramFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Failed to initiate Instagram connection. Please try again.",
      });
      setIsConnectingInstagram(false);
    }
  };

  const handleRefreshInstagram = async () => {
    if (isRefreshingInstagram || !instagramAccount) return;
    setIsRefreshingInstagram(true);
    setInstagramFeedback(null);
    try {
      const res = await axiosInstance.post("/creator/instagram/refresh");
      const updatedAccount = res.data?.data?.account;
      if (updatedAccount) {
        setInstagramAccount(updatedAccount);
      }
      dispatch(getCreatorProfile());
      setInstagramFeedback({
        type: "success",
        message: res.data?.message || "Instagram metrics refreshed successfully!",
      });
    } catch (err) {
      setInstagramFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to refresh Instagram metrics. Please try again later.",
      });
      if (err.response?.status === 401) {
        fetchConnectedInstagramAccount();
      }
    } finally {
      setIsRefreshingInstagram(false);
    }
  };

  const handleDisconnectInstagram = async () => {
    if (isDisconnectingInstagram || !instagramAccount) return;
    setIsDisconnectingInstagram(true);
    setInstagramFeedback(null);
    try {
      const res = await axiosInstance.post("/creator/instagram/disconnect");
      setInstagramAccount(null);
      dispatch(getCreatorProfile());
      setInstagramFeedback({
        type: "warning",
        message: res.data?.message || "Instagram account disconnected.",
      });
    } catch (err) {
      setInstagramFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          "Failed to disconnect Instagram account. Please try again.",
      });
    } finally {
      setIsDisconnectingInstagram(false);
    }
  };

  const handleConfirmInstagramSelection = async () => {
    if (!igSelectionTicket || !igSelectedAccountId || isSelectingIgAccount) return;
    setIsSelectingIgAccount(true);
    setIgSelectionError(null);
    try {
      const res = await axiosInstance.post("/creator/instagram/select-account", {
        ticket: igSelectionTicket,
        selectedAccountId: igSelectedAccountId,
        origin: "profile",
      });
      setIgSelectionOpen(false);
      setIgSelectionTicket(null);
      setIgSelectableAccounts([]);
      setIgSelectedAccountId("");
      const connectedUser = res.data?.data?.account?.username;
      setInstagramFeedback({
        type: "success",
        message: connectedUser
          ? `Instagram account @${connectedUser} connected successfully!`
          : "Instagram account connected successfully!",
      });
      await fetchConnectedInstagramAccount();
      dispatch(getCreatorProfile());
    } catch (err) {
      setIgSelectionError(
        err.response?.data?.message ||
          err.message ||
          "Failed to connect the selected Instagram account. Please try again."
      );
    } finally {
      setIsSelectingIgAccount(false);
    }
  };

  // Facebook OAuth, sync, disconnect & Page selection handlers
  const handleConnectFacebook = async () => {
    setIsConnectingFacebook(true);
    setFacebookFeedback(null);
    try {
      const res = await axiosInstance.get("/creator/facebook/connect?origin=profile");
      const authUrl = res.data?.data?.authUrl;
      if (!authUrl || typeof authUrl !== "string") {
        throw new Error("Authorization URL was not returned by the server.");
      }
      window.location.href = authUrl;
    } catch (err) {
      setFacebookFeedback({
        type: "error",
        message:
          err.response?.data?.message ||
          err.message ||
          "Failed to initiate Facebook Page connection. Please try again.",
      });
      setIsConnectingFacebook(false);
    }
  };

  const refreshFacebookPage = async (pageId, pageName = "Facebook Page") => {
    if (!pageId || refreshingFbPageId) return;
    setRefreshingFbPageId(pageId);
    setIsRefreshingFacebook(true);
    setFacebookFeedback(null);
    try {
      const res = await axiosInstance.post(`/creator/facebook/pages/${encodeURIComponent(pageId)}/refresh`);
      await fetchConnectedFacebookAccount();
      dispatch(getCreatorProfile());
      setFacebookFeedback({
        type: "success",
        message: res.data?.message || `${pageName} metrics refreshed successfully!`,
      });
    } catch (err) {
      setFacebookFeedback({
        type: "error",
        message: err.response?.data?.message || `Failed to refresh ${pageName}.`,
      });
      await fetchConnectedFacebookAccount();
    } finally {
      setRefreshingFbPageId(null);
      setIsRefreshingFacebook(false);
    }
  };

  const disconnectFacebookPage = async (pageId, pageName = "Facebook Page") => {
    if (!pageId || disconnectingFbPageId) return;
    setDisconnectingFbPageId(pageId);
    setIsDisconnectingFacebook(true);
    setFacebookFeedback(null);
    try {
      const res = await axiosInstance.delete(`/creator/facebook/pages/${encodeURIComponent(pageId)}`);
      await fetchConnectedFacebookAccount();
      dispatch(getCreatorProfile());
      setFacebookFeedback({
        type: "warning",
        message: res.data?.message || `${pageName} disconnected.`,
      });
    } catch (err) {
      setFacebookFeedback({ type: "error", message: err.response?.data?.message || `Failed to disconnect ${pageName}.` });
    } finally {
      setDisconnectingFbPageId(null);
      setIsDisconnectingFacebook(false);
    }
  };

  const disconnectFacebookProfile = async () => {
    if (isDisconnectingFbProfile) return;
    setIsDisconnectingFbProfile(true);
    setFacebookFeedback(null);
    try {
      await axiosInstance.post("/creator/facebook/profile/disconnect");
      await fetchConnectedFacebookAccount();
      dispatch(getCreatorProfile());
      setFacebookFeedback({ type: "warning", message: "Personal Facebook Profile disconnected." });
    } catch (err) {
      setFacebookFeedback({ type: "error", message: err.response?.data?.message || "Failed to disconnect Facebook Profile." });
    } finally {
      setIsDisconnectingFbProfile(false);
    }
  };

  const handleCloseFacebookModal = () => {
    if (isSelectingFbPage) return;
    setFbSelectionModalOpen(false);
    setFbSelectionTicket(null);
    setFbSelectedPageId("");
    setFbSelectablePages([]);
    setFbSelectionError(null);
    setFacebookFeedback({
      type: "warning",
      message: "Facebook Page selection was cancelled.",
    });
  };

  const handleConfirmFacebookPageSelection = async () => {
    if (!fbSelectionTicket || !fbSelectedPageId || isSelectingFbPage) return;
    setIsSelectingFbPage(true);
    setFbSelectionError(null);
    try {
      const res = await axiosInstance.post("/creator/facebook/select-account", {
        ticket: fbSelectionTicket,
        selectedPageId: fbSelectedPageId,
        origin: "profile",
      });
      const selectedName = res.data?.data?.account?.pageName;
      setFbSelectionModalOpen(false);
      setFbSelectionTicket(null);
      setFbSelectablePages([]);
      setFbSelectedPageId("");
      setFacebookFeedback({
        type: "success",
        message: selectedName
          ? `Facebook Page "${selectedName}" connected successfully!`
          : "Facebook Page connected successfully!",
      });
      await fetchConnectedFacebookAccount();
      dispatch(getCreatorProfile());
    } catch (err) {
      setFbSelectionError(
        err.response?.data?.message ||
          err.message ||
          "Failed to connect the selected Facebook Page. Please try again."
      );
    } finally {
      setIsSelectingFbPage(false);
    }
  };

  const isInstagramLinked = Boolean(
    (instagramAccount && instagramAccount.status !== "DISCONNECTED") ||
    (profile?.instagramConnection && profile.instagramConnection.status !== "DISCONNECTED")
  );
  const isInstagramExpired = Boolean(
    instagramAccount?.status === "EXPIRED" ||
    profile?.instagramConnection?.status === "EXPIRED"
  );

  const isFacebookLinked = Boolean(
    facebookPages.some((p) => p && p.status !== "DISCONNECTED") ||
    (facebookAccount && facebookAccount.status !== "DISCONNECTED") ||
    (profile?.facebookConnection && profile.facebookConnection.status !== "DISCONNECTED")
  );
  const isFacebookConnected = Boolean(
    facebookPages.some((p) => p && p.status === "CONNECTED") ||
    (facebookAccount && facebookAccount.status === "CONNECTED")
  );
  const primaryYouTubeChannel =
    youtubeChannels.find((c) => c && c.status === "CONNECTED") ||
    youtubeChannels.find((c) => c && c.status !== "DISCONNECTED") ||
    null;
  const isYouTubeLinked = Boolean(primaryYouTubeChannel);
  const isYouTubeExpired = Boolean(
    !youtubeChannels.some((c) => c && c.status === "CONNECTED") &&
    (youtubeConnection?.status === "EXPIRED" || youtubeChannels.some((c) => c && c.status === "EXPIRED"))
  );
  const verifiedYouTubeUrl = primaryYouTubeChannel?.channelId
    ? primaryYouTubeChannel.customUrl
      ? `https://youtube.com/${primaryYouTubeChannel.customUrl.replace(/^\/+/, "")}`
      : `https://youtube.com/channel/${primaryYouTubeChannel.channelId}`
    : "";
  const isFacebookExpired = Boolean(
    !isFacebookConnected &&
    (facebookPages.some((p) => p && p.status === "EXPIRED") ||
      facebookAccount?.status === "EXPIRED" ||
      profile?.facebookConnection?.status === "EXPIRED")
  );
  const isFacebookProfileExpired = Boolean(facebookPersonalProfile?.status === "EXPIRED");

  const [formData, setFormData] = useState({
    name: "",
    title: "",
    bio: "",
    category: "Fashion & Luxury",
    keywords: [],
    location: "",
    profileImage: "",
    isPublic: true,
    socialLinks: {
      instagram: "",
      facebook: "",
      twitter: "",
      youtube: "",
      tiktok: "",
      website: "",
    },
    dob: "",
    gender: "",
    languages: [],
    ethnicity: "",
    followerCount: "",
    engagementRate: "",
  });

  const [keywordInput, setKeywordInput] = useState("");
  const [payoutDetails, setPayoutDetails] = useState({
    upiId: "",
    bankAccount: {
      accountHolderName: "",
      accountNumber: "",
      ifscCode: "",
      bankName: "",
    },
  });
  const [isSavingPayout, setIsSavingPayout] = useState(false);
  const [isEditingPayout, setIsEditingPayout] = useState(false);

  useEffect(() => {
    if (profile?.payoutDetails) {
      setPayoutDetails({
        upiId: profile.payoutDetails.upiId || "",
        bankAccount: {
          accountHolderName: profile.payoutDetails.bankAccount?.accountHolderName || "",
          accountNumber: profile.payoutDetails.bankAccount?.accountNumber || "",
          ifscCode: profile.payoutDetails.bankAccount?.ifscCode || "",
          bankName: profile.payoutDetails.bankAccount?.bankName || "",
        },
      });
    }
  }, [profile]);

  const handleSavePayoutDetails = async () => {
    setIsSavingPayout(true);
    setSuccessMessage("");
    try {
      const actionResult = await dispatch(
        updateCreatorProfile({
          payoutDetails: {
            upiId: payoutDetails.upiId.trim(),
            bankAccount: {
              accountHolderName: payoutDetails.bankAccount.accountHolderName.trim(),
              accountNumber: payoutDetails.bankAccount.accountNumber.trim(),
              ifscCode: payoutDetails.bankAccount.ifscCode.trim().toUpperCase(),
              bankName: payoutDetails.bankAccount.bankName.trim(),
            },
          },
        })
      );
      if (updateCreatorProfile.fulfilled.match(actionResult)) {
        setSuccessMessage("Payout details saved successfully!");
        setIsEditingPayout(false);
      }
    } finally {
      setIsSavingPayout(false);
    }
  };
  const [languageInput, setLanguageInput] = useState("");

  // Fetch creator profile and collaborations on mount
  useEffect(() => {
    let isMounted = true;
    dispatch(getCreatorProfile()).finally(() => {
      if (isMounted) {
        setInitialFetchDone(true);
      }
    });
    dispatch(fetchCreatorWorkspaces({ page: 1, limit: 10 }));
    return () => {
      isMounted = false;
    };
  }, [dispatch]);

  // Sync form data whenever profile in Redux updates, unless the user is actively editing
  useEffect(() => {
    if (profile && !isEditing) {
      const verifiedIgUrl = resolveVerifiedInstagramUrl(instagramAccount, profile.instagramConnection);
      const expectedIgUrl = isInstagramLinked && verifiedIgUrl
        ? verifiedIgUrl
        : (profile.socialLinks?.instagram || "");
      const verifiedFbUrl = resolveVerifiedFacebookUrl(facebookAccount, profile.facebookConnection);
      const expectedFbUrl = isFacebookLinked && verifiedFbUrl
        ? verifiedFbUrl
        : (profile.socialLinks?.facebook || "");
      const resolvedFollowers = profile.followerCount !== undefined && profile.followerCount !== null
        ? String(profile.followerCount)
        : (instagramAccount?.followersCount !== undefined && instagramAccount?.followersCount !== null
            ? String(instagramAccount.followersCount)
            : "");
      const resolvedEngagement = profile.engagementRate !== undefined && profile.engagementRate !== null
        ? String(profile.engagementRate)
        : (instagramAccount?.engagementRate !== undefined && instagramAccount?.engagementRate !== null
            ? String(instagramAccount.engagementRate)
            : "");

      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData({
        name: profile.user?.name || authUser?.name || "",
        title: profile.title || "",
        bio: profile.bio || "",
        category: profile.category || "Fashion & Luxury",
        keywords: Array.isArray(profile.keywords) ? profile.keywords : [],
        location: profile.location || "",
        profileImage: profile.profileImage || "",
        isPublic: profile.isPublic ?? true,
        socialLinks: {
          instagram: expectedIgUrl,
          facebook: expectedFbUrl,
          twitter: profile.socialLinks?.twitter || "",
          youtube: profile.socialLinks?.youtube || "",
          tiktok: profile.socialLinks?.tiktok || "",
          website: profile.socialLinks?.website || "",
        },
        dob: formatDobForInput(profile.dob),
        gender: profile.gender || "",
        languages: Array.isArray(profile.languages) ? profile.languages : [],
        ethnicity: profile.ethnicity || "",
        followerCount: resolvedFollowers,
        engagementRate: resolvedEngagement,
      });
    } else if (!profile && authUser && !isEditing) {
      setFormData((prev) => ({
        ...prev,
        name: authUser.name || prev.name,
      }));
    }
  }, [profile, authUser, isEditing, instagramAccount, facebookAccount, isInstagramLinked, isFacebookLinked]);

  // Top-level input change handler
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  // Keyword tag handlers (max 10)
  const handleAddKeyword = () => {
    const clean = keywordInput.trim().replace(/^#/, "");
    if (!clean) return;
    if (formData.keywords.includes(clean)) {
      setKeywordInput("");
      return;
    }
    if (formData.keywords.length >= 10) return;
    setFormData((prev) => ({
      ...prev,
      keywords: [...prev.keywords, clean],
    }));
    setKeywordInput("");
  };

  const handleRemoveKeyword = (kwToRemove) => {
    setFormData((prev) => ({
      ...prev,
      keywords: prev.keywords.filter((kw) => kw !== kwToRemove),
    }));
  };

  // Language tag handlers (max 10)
  const handleAddLanguage = () => {
    const clean = languageInput.trim();
    if (!clean) return;
    if (formData.languages.includes(clean)) {
      setLanguageInput("");
      return;
    }
    if (formData.languages.length >= 10) return;
    setFormData((prev) => ({
      ...prev,
      languages: [...prev.languages, clean],
    }));
    setLanguageInput("");
  };

  const handleRemoveLanguage = (langToRemove) => {
    setFormData((prev) => ({
      ...prev,
      languages: prev.languages.filter((l) => l !== langToRemove),
    }));
  };

  // Nested social links change handler
  const handleSocialChange = (e) => {
    const { name, value } = e.target;
    if (name === "instagram" && isInstagramLinked) return;
    if (name === "youtube" && isYouTubeLinked) return;
    if (name === "facebook" && isFacebookLinked) return;
    setFormData((prev) => ({
      ...prev,
      socialLinks: {
        ...(prev.socialLinks || {}),
        [name]: value,
      },
    }));
  };

  const handleToggleVisibility = () => {
    setFormData((prev) => ({
      ...prev,
      isPublic: !prev.isPublic,
    }));
  };

  // Image file selection and instant upload
  const handleFileSelect = async (e) => {
    const file = e.target?.files?.[0];
    if (!file) return;

    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setUploadError("Please upload a valid image file (JPEG, PNG, or WebP).");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setUploadError("Image size must be less than 5 MB.");
      return;
    }

    setUploadError("");
    setIsUploadingImage(true);

    try {
      const uploadRes = await uploadSingleImageApi(file, "creatorlink/profiles");
      const uploadedUrl =
        uploadRes?.url ||
        uploadRes?.secure_url ||
        uploadRes?.data?.url ||
        uploadRes?.data?.secure_url;

      if (uploadedUrl) {
        setFormData((prev) => ({
          ...prev,
          profileImage: uploadedUrl,
        }));

        if (profile && (profile._id || profile.id) && !isEditing) {
          const updatePayload = {
            profileImage: uploadedUrl,
          };
          const actionResult = await dispatch(updateCreatorProfile(updatePayload));
          if (updateCreatorProfile.fulfilled.match(actionResult)) {
            setSuccessMessage("Profile picture updated successfully!");
          }
        }
      } else {
        setUploadError("Could not retrieve uploaded image URL.");
      }
    } catch (err) {
      const errMsg = formatErrorMessage(
        err?.response?.data?.message || err?.message || err,
        "Failed to upload profile picture."
      );
      setUploadError(errMsg);
    } finally {
      setIsUploadingImage(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  // Reset form to active profile
  const handleCancel = () => {
    setIsEditing(false);
    setSaveError("");
    setUploadError("");
    setSuccessMessage("");
    setKeywordInput("");
    setLanguageInput("");
    if (profile) {
      const verifiedIgUrl = resolveVerifiedInstagramUrl(instagramAccount, profile.instagramConnection);
      const expectedIgUrl = isInstagramLinked && verifiedIgUrl
        ? verifiedIgUrl
        : (profile.socialLinks?.instagram || "");
      const verifiedFbUrl = resolveVerifiedFacebookUrl(facebookAccount, profile.facebookConnection);
      const expectedFbUrl = isFacebookLinked && verifiedFbUrl
        ? verifiedFbUrl
        : (profile.socialLinks?.facebook || "");
      const resolvedFollowers = profile.followerCount !== undefined && profile.followerCount !== null
        ? String(profile.followerCount)
        : (instagramAccount?.followersCount !== undefined && instagramAccount?.followersCount !== null
            ? String(instagramAccount.followersCount)
            : "");
      const resolvedEngagement = profile.engagementRate !== undefined && profile.engagementRate !== null
        ? String(profile.engagementRate)
        : (instagramAccount?.engagementRate !== undefined && instagramAccount?.engagementRate !== null
            ? String(instagramAccount.engagementRate)
            : "");

      setFormData({
        name: profile.user?.name || authUser?.name || "",
        title: profile.title || "",
        bio: profile.bio || "",
        category: profile.category || "Fashion & Luxury",
        keywords: Array.isArray(profile.keywords) ? profile.keywords : [],
        location: profile.location || "",
        profileImage: profile.profileImage || "",
        isPublic: profile.isPublic ?? true,
        socialLinks: {
          instagram: expectedIgUrl,
          facebook: expectedFbUrl,
          twitter: profile.socialLinks?.twitter || "",
          youtube: profile.socialLinks?.youtube || "",
          tiktok: profile.socialLinks?.tiktok || "",
          website: profile.socialLinks?.website || "",
        },
        dob: formatDobForInput(profile.dob),
        gender: profile.gender || "",
        languages: Array.isArray(profile.languages) ? profile.languages : [],
        ethnicity: profile.ethnicity || "",
        followerCount: resolvedFollowers,
        engagementRate: resolvedEngagement,
      });
    } else if (authUser) {
      setFormData((prev) => ({
        ...prev,
        name: authUser.name || "",
      }));
    }
  };

  // Form submission handler
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    setSuccessMessage("");
    setSaveError("");
    setUploadError("");

    const trimmedName = formData.name ? formData.name.trim() : "";
    if (!trimmedName || trimmedName.length < 2) {
      setSaveError("Full Name must be at least 2 characters.");
      return;
    }
    if (trimmedName.length > 70) {
      setSaveError("Full Name must not exceed 70 characters.");
      return;
    }
    if (formData.title && formData.title.length > 150) {
      setSaveError("Professional headline must not exceed 150 characters.");
      return;
    }
    if (formData.bio && formData.bio.length > 1000) {
      setSaveError("Bio must not exceed 1000 characters.");
      return;
    }
    if (!formData.category || !formData.category.trim()) {
      setSaveError("Please select a primary category.");
      return;
    }
    if (formData.category.trim().length > 100) {
      setSaveError("Category must not exceed 100 characters.");
      return;
    }
    if (formData.keywords && formData.keywords.length > 10) {
      setSaveError("Keywords cannot exceed 10 tags.");
      return;
    }
    if (formData.languages && formData.languages.length > 10) {
      setSaveError("Languages cannot exceed 10 items.");
      return;
    }
    if (formData.dob && formData.dob.trim()) {
      const parsedDate = new Date(formData.dob);
      if (Number.isNaN(parsedDate.getTime())) {
        setSaveError("Please enter a valid date of birth.");
        return;
      }
      if (parsedDate > new Date()) {
        setSaveError("Date of birth cannot be in the future.");
        return;
      }
    }

    if (
      formData.followerCount !== "" &&
      formData.followerCount !== undefined &&
      formData.followerCount !== null
    ) {
      const parsedFollowers = Number(formData.followerCount);
      if (
        Number.isNaN(parsedFollowers) ||
        !Number.isInteger(parsedFollowers) ||
        parsedFollowers < 0
      ) {
        setSaveError("Follower count must be a non-negative whole number (0 or greater).");
        return;
      }
    }

    if (
      formData.engagementRate !== "" &&
      formData.engagementRate !== undefined &&
      formData.engagementRate !== null
    ) {
      const parsedEng = Number(formData.engagementRate);
      if (
        Number.isNaN(parsedEng) ||
        parsedEng < 0 ||
        parsedEng > 100
      ) {
        setSaveError("Engagement rate must be a percentage between 0 and 100.");
        return;
      }
    }

    const hasExistingProfile = Boolean(profile && (profile._id || profile.id));

    const payload = {
      name: trimmedName,
      title: formData.title ? formData.title.trim() : "",
      bio: formData.bio ? formData.bio.trim() : "",
      category: formData.category.trim(),
      keywords: Array.isArray(formData.keywords) ? formData.keywords : [],
      location: formData.location ? formData.location.trim() : "",
      profileImage: formData.profileImage || "",
      isPublic: Boolean(formData.isPublic),
      socialLinks: {
        ...(!isInstagramLinked && {
          instagram: formData.socialLinks?.instagram ? formData.socialLinks.instagram.trim() : "",
        }),
        ...(!isFacebookLinked && {
          facebook: formData.socialLinks?.facebook ? formData.socialLinks.facebook.trim() : "",
        }),
        twitter: formData.socialLinks?.twitter ? formData.socialLinks.twitter.trim() : "",
        ...(!isYouTubeLinked && {
          youtube: formData.socialLinks?.youtube ? formData.socialLinks.youtube.trim() : "",
        }),
        tiktok: formData.socialLinks?.tiktok ? formData.socialLinks.tiktok.trim() : "",
        website: formData.socialLinks?.website ? formData.socialLinks.website.trim() : "",
      },
      languages: Array.isArray(formData.languages) ? formData.languages : [],
      ethnicity: formData.ethnicity ? formData.ethnicity.trim() : "",
    };

    // Persist or clear optional DOB
    if (formData.dob && formData.dob.trim()) {
      const parsedDate = new Date(formData.dob);
      if (!Number.isNaN(parsedDate.getTime())) {
        payload.dob = formData.dob.trim();
      } else {
        payload.dob = null;
      }
    } else {
      payload.dob = null;
    }

    // Persist or clear optional Gender
    if (
      formData.gender &&
      ["male", "female", "non-binary", "other", "prefer_not_to_say"].includes(formData.gender)
    ) {
      payload.gender = formData.gender;
    } else {
      payload.gender = null;
    }

    if (
      formData.followerCount !== "" &&
      formData.followerCount !== undefined &&
      formData.followerCount !== null
    ) {
      payload.followerCount = parseInt(formData.followerCount, 10);
    } else {
      payload.followerCount = null;
    }

    if (
      formData.engagementRate !== "" &&
      formData.engagementRate !== undefined &&
      formData.engagementRate !== null
    ) {
      payload.engagementRate = Number(parseFloat(formData.engagementRate).toFixed(2));
    } else {
      payload.engagementRate = null;
    }

    try {
      setIsSubmitting(true);
      let actionResult;
      if (hasExistingProfile) {
        actionResult = await dispatch(updateCreatorProfile(payload));
      } else {
        actionResult = await dispatch(createCreatorProfile(payload));
      }

      if (
        updateCreatorProfile.fulfilled.match(actionResult) ||
        createCreatorProfile.fulfilled.match(actionResult)
      ) {
        dispatch(updateAuthUserName(trimmedName));
        setSuccessMessage(
          hasExistingProfile
            ? "Creator profile updated successfully!"
            : "Creator profile created successfully!"
        );
        setIsEditing(false);
      } else {
        const errMsg = formatErrorMessage(
          actionResult?.payload || error,
          hasExistingProfile
            ? "Failed to update creator profile."
            : "Failed to create creator profile."
        );
        setSaveError(errMsg);
      }
    } catch (err) {
      const errMsg = formatErrorMessage(
        err?.response?.data?.message || err?.message || err,
        "An unexpected error occurred while saving."
      );
      setSaveError(errMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const isNotFoundError =
    Boolean(error) &&
    (typeof error === "string"
      ? error.toLowerCase().includes("not found")
      : typeof error === "object" && typeof error?.message === "string"
        ? error.message.toLowerCase().includes("not found")
        : false);

  const handleRetry = async () => {
    if (isRetrying || loading) return;

    try {
      setIsRetrying(true);
      setLastFetchError(
        formatErrorMessage(error, "An error occurred while loading your profile.")
      );
      const actionResult = await dispatch(getCreatorProfile());
      if (getCreatorProfile.fulfilled.match(actionResult)) {
        setLastFetchError("");
      } else if (getCreatorProfile.rejected.match(actionResult)) {
        setLastFetchError(
          formatErrorMessage(
            actionResult.payload,
            "An error occurred while loading your profile."
          )
        );
      }
    } finally {
      setIsRetrying(false);
    }
  };

  const displayFetchError =
    (error && formatErrorMessage(error)) ||
    lastFetchError ||
    "An error occurred while loading your profile.";

  // Dynamic values falling back to clean authentic states
  const creatorName = profile?.user?.name || authUser?.name || "Creator";
  const title = profile?.title || formData.title || "";
  const category = profile?.category || formData.category || "Content Creator";
  const keywords =
    Array.isArray(profile?.keywords) && profile.keywords.length > 0
      ? profile.keywords
      : Array.isArray(formData.keywords)
        ? formData.keywords
        : [];
  const dob = profile?.dob || formData.dob || "";
  const gender = profile?.gender || formData.gender || "";
  const languages =
    Array.isArray(profile?.languages) && profile.languages.length > 0
      ? profile.languages
      : Array.isArray(formData.languages)
        ? formData.languages
        : [];
  const ethnicity = profile?.ethnicity || formData.ethnicity || "";
  const location = profile?.location || formData.location || "";
  const displayEmail = profile?.user?.email || authUser?.email || "";
  const websiteUrl = profile?.socialLinks?.website || formData.socialLinks?.website || "";
  const displayInitial = getCreatorDisplayInitial(creatorName);
  const bio =
    profile?.bio ||
    formData.bio ||
    "Digital creator, fashion enthusiast, and creative visual storyteller collaborating with modern brands. Passionate about curating high-aesthetic lifestyle content and connecting authentic audiences with innovative products.";
  const connectedIgUsername = isInstagramLinked
    ? (
        (instagramAccount && instagramAccount.status !== "DISCONNECTED" ? instagramAccount.username : "") ||
        (profile?.instagramConnection && profile.instagramConnection.status !== "DISCONNECTED"
          ? profile.instagramConnection.username
          : "") ||
        ""
      )
    : "";
  const verifiedInstagramUrl = resolveVerifiedInstagramUrl(instagramAccount, profile?.instagramConnection);
  const instagramUrl =
    isInstagramLinked && verifiedInstagramUrl
      ? verifiedInstagramUrl
      : (profile?.socialLinks?.instagram || formData.socialLinks?.instagram || "");
  const twitterUrl = profile?.socialLinks?.twitter || formData.socialLinks?.twitter || "";
  const youtubeUrl = profile?.socialLinks?.youtube || formData.socialLinks?.youtube || "";
  const tiktokUrl = profile?.socialLinks?.tiktok || formData.socialLinks?.tiktok || "";
  const verifiedFacebookUrl = resolveVerifiedFacebookUrl(facebookAccount, profile?.facebookConnection);
  const facebookUrl =
    isFacebookLinked && verifiedFacebookUrl
      ? verifiedFacebookUrl
      : (profile?.socialLinks?.facebook || formData.socialLinks?.facebook || "");
  const dynamicWorkspacesCount =
    workspacePagination?.totalItems ??
    workspacePagination?.totalWorkspaces ??
    (Array.isArray(workspaces) ? workspaces.length : 0);

  const collaborationsCount =
    typeof profile?.collaborationsCount === "number" && profile.collaborationsCount > 0
      ? profile.collaborationsCount
      : dynamicWorkspacesCount || profile?.collaborationsCount || profile?.completedCampaignsCount || 0;
  const followerCount =
    typeof profile?.followerCount === "number"
      ? profile.followerCount
      : (typeof instagramAccount?.followersCount === "number" ? instagramAccount.followersCount : null);
  const engagementRate =
    typeof profile?.engagementRate === "number"
      ? profile.engagementRate
      : (typeof instagramAccount?.engagementRate === "number" ? instagramAccount.engagementRate : null);
  const isPublic = profile?.isPublic ?? formData.isPublic ?? true;
  const joinedOn = formatJoinedDate(profile?.createdAt || profile?.user?.createdAt || authUser?.createdAt);

  // Creator type/platform label based on profile title or connected social platforms
  const creatorPlatformLabel = useMemo(() => {
    if (title && typeof title === "string" && title.trim()) {
      return title.trim();
    }
    const platforms = [];
    if (instagramUrl) platforms.push("Instagram");
    if (youtubeUrl) platforms.push("YouTube");
    if (tiktokUrl) platforms.push("TikTok");
    if (twitterUrl) platforms.push("X");
    if (facebookUrl) platforms.push("Facebook");

    if (platforms.length >= 3) {
      return "All Platform Creator";
    }
    if (platforms.length === 2) {
      return `${platforms[0]} & ${platforms[1]} Creator`;
    }
    if (platforms.length === 1) {
      return `${platforms[0]} Creator`;
    }
    return "All Platform Creator";
  }, [title, instagramUrl, youtubeUrl, tiktokUrl, twitterUrl, facebookUrl]);

  // Profile completion calculation (strictly independent of isOnboarded)
  const completionStats = useMemo(() => {
    const checks = [
      {
        id: "name",
        label: "Full Name",
        complete: Boolean(creatorName && creatorName.trim() && creatorName !== "Creator"),
      },
      {
        id: "avatar",
        label: "Profile Picture",
        complete: Boolean(profile?.profileImage || formData.profileImage),
      },
      {
        id: "title",
        label: "Professional Headline",
        complete: Boolean((profile?.title || formData.title)?.trim()),
      },
      {
        id: "bio",
        label: "Bio & About",
        complete: Boolean((profile?.bio || formData.bio)?.trim()),
      },
      {
        id: "category",
        label: "Primary Category",
        complete: Boolean((profile?.category || formData.category)?.trim()),
      },
      {
        id: "keywords",
        label: "Keywords",
        complete: Array.isArray(keywords) && keywords.length > 0,
      },
      {
        id: "location",
        label: "Location",
        complete: Boolean((profile?.location || formData.location)?.trim()),
      },
      {
        id: "demographics",
        label: "Demographics",
        complete: Boolean(
          (profile?.dob || formData.dob) && (profile?.gender || formData.gender)
        ),
      },
      {
        id: "languages",
        label: "Languages Spoken",
        complete: Array.isArray(languages) && languages.length > 0,
      },
      {
        id: "socials",
        label: "Connected Channels",
        complete: Boolean(
          websiteUrl || instagramUrl || twitterUrl || youtubeUrl || tiktokUrl || facebookUrl
        ),
      },
      {
        id: "metrics",
        label: "Follower Count & Metrics",
        complete:
          (profile?.followerCount !== null && profile?.followerCount !== undefined) ||
          (profile?.engagementRate !== null && profile?.engagementRate !== undefined),
      },
    ];

    const completedCount = checks.filter((c) => c.complete).length;
    const percentage = Math.round((completedCount / checks.length) * 100);
    const missingItems = checks.filter((c) => !c.complete);

    return {
      percentage,
      completedCount,
      totalCount: checks.length,
      missingItems,
      isFullyComplete: percentage === 100,
    };
  }, [
    creatorName,
    profile?.profileImage,
    formData.profileImage,
    profile?.title,
    formData.title,
    profile?.bio,
    formData.bio,
    profile?.category,
    formData.category,
    keywords,
    profile?.location,
    formData.location,
    profile?.dob,
    formData.dob,
    profile?.gender,
    formData.gender,
    languages,
    websiteUrl,
    instagramUrl,
    twitterUrl,
    youtubeUrl,
    tiktokUrl,
    facebookUrl,
    profile?.followerCount,
    profile?.engagementRate,
  ]);

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      <Suspense fallback={null}>
        <CreatorProfileSearchParamsBridge onOAuthQuery={handleOAuthQuery} />
      </Suspense>

      {/* Hidden File Input for Avatar Uploads */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileSelect}
        className="hidden"
        aria-label="Upload creator profile image file"
      />

      {/* Sidebar Component */}
      <CreatorSidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      {/* Main Content Area Offset by Desktop Sidebar */}
      <div className="flex-1 lg:ml-64 flex flex-col min-w-0">
        {/* Header Bar Component */}
        <CreatorHeader setMobileOpen={setMobileOpen} />

        {/* Profile Main Container */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-5 sm:py-6 space-y-6 max-w-[1400px] w-full mx-auto min-w-0">

          {/* Section Heading */}
          {isEditing ? (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border-theme/60">
              <div className="flex items-start sm:items-center gap-3">
                <button
                  type="button"
                  onClick={handleCancel}
                  className="p-2 -ml-2 rounded-xl text-black dark:text-white hover:bg-black/5 dark:hover:bg-white/5 transition-colors cursor-pointer shrink-0"
                  title="Back to profile"
                  aria-label="Back to profile"
                >
                  <ArrowLeftIcon className="w-5 h-5" />
                </button>
                <div>
                  <h1 className="font-serif font-semibold text-2xl sm:text-3xl text-slate-900 dark:text-foreground tracking-wide">
                    Creator Profile
                  </h1>
                  <p className="text-xs sm:text-sm text-text-secondary mt-0.5 font-sans">
                    Update your public creator identity, social channels, and marketplace visibility.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0 font-sans">
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={isSubmitting || isUploadingImage}
                  className="px-5 py-2.5 rounded-xl border border-slate-300 dark:border-border-theme bg-white dark:bg-[#16161e] hover:bg-slate-50 dark:hover:bg-surface-muted text-slate-900 dark:text-white text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSubmit}
                  disabled={isSubmitting || isUploadingImage}
                  className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-black hover:bg-neutral-900 text-white text-xs sm:text-sm font-semibold transition-all shadow-xs hover:shadow-md cursor-pointer disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-1.5">
                      <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Saving...</span>
                    </span>
                  ) : (
                    <>
                      <CheckIcon className="w-4 h-4 text-white" />
                      <span>Save Changes</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <span className="inline-block px-3 py-1 rounded-full text-[10px] font-semibold tracking-wider uppercase bg-[#fff0f4] dark:bg-[#2a171f] text-[#ff2d6c] border border-[#ff2d6c]/20 mb-2 font-sans">
                  ACCOUNT MANAGEMENT
                </span>
                <h1 className="font-serif font-semibold text-2xl sm:text-3xl text-slate-900 dark:text-foreground tracking-wide">
                  Creator Profile
                </h1>
                <p className="text-xs sm:text-sm text-text-secondary mt-1 font-sans">
                  Manage your public creator identity, social channels, and marketplace visibility.
                </p>
              </div>

              {/* Edit / View Profile Button */}
              <button
                type="button"
                onClick={() => {
                  setSuccessMessage("");
                  setSaveError("");
                  setUploadError("");
                  setIsEditing(!isEditing);
                }}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#252525] hover:bg-[#111111] text-white text-xs font-semibold tracking-wide transition-all shadow-xs hover:shadow-md cursor-pointer shrink-0"
              >
                <PencilIcon className="w-4 h-4" />
                <span>{isEditing ? "View Profile" : "Edit Profile"}</span>
              </button>
            </div>
          )}

          {/* Success Message Alert */}
          {successMessage && (
            <div className="bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 rounded-2xl p-4 text-xs font-sans flex items-center justify-between">
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="w-5 h-5 shrink-0" />
                <span>{successMessage}</span>
              </div>
              <button
                type="button"
                onClick={() => setSuccessMessage("")}
                className="text-emerald-500/70 hover:text-emerald-500 text-xs font-semibold cursor-pointer ml-2"
                aria-label="Dismiss success message"
              >
                ✕
              </button>
            </div>
          )}

          {/* Upload Error Banner */}
          {uploadError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl p-4 text-xs font-sans flex items-center justify-between">
              <span>{formatErrorMessage(uploadError, "Failed to upload image.")}</span>
              <button
                type="button"
                onClick={() => setUploadError("")}
                className="text-red-500/70 hover:text-red-500 text-xs font-semibold cursor-pointer ml-2"
                aria-label="Dismiss upload error"
              >
                ✕
              </button>
            </div>
          )}

          {/* Save Error Banner */}
          {saveError && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl p-4 text-xs font-sans flex items-center justify-between">
              <span>{formatErrorMessage(saveError, "Failed to save profile.")}</span>
              <button
                type="button"
                onClick={() => setSaveError("")}
                className="text-red-500/70 hover:text-red-500 text-xs font-semibold cursor-pointer ml-2"
                aria-label="Dismiss save error"
              >
                ✕
              </button>
            </div>
          )}

          {/* Profile Fetch Error Banner with Retry */}
          {(error || isRetrying) && !isNotFoundError && !profile && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl p-4 text-xs font-sans flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <span>{displayFetchError}</span>
              <button
                type="button"
                onClick={handleRetry}
                disabled={isRetrying || loading}
                className="inline-flex items-center justify-center px-4 py-1.5 rounded-xl bg-[#111111] hover:bg-black text-red-400 border border-red-500/30 hover:border-red-500/50 text-xs font-semibold transition-all cursor-pointer self-start sm:self-auto disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isRetrying || loading ? (
                  <span className="flex items-center gap-1.5">
                    <span className="w-3 h-3 border-2 border-red-500/40 border-t-red-500 rounded-full animate-spin" />
                    <span>Retrying...</span>
                  </span>
                ) : (
                  <span>Retry</span>
                )}
              </button>
            </div>
          )}

          {/* Initial Loading Skeleton */}
          {(loading || !initialFetchDone) && !profile && !isRetrying && !error && (
            <div className="space-y-6 animate-pulse">
              <div className="bg-white dark:bg-surface border border-border-theme rounded-2xl p-6 sm:p-8 shadow-xs flex flex-col sm:flex-row items-start sm:items-center gap-6">
                <div className="w-20 h-20 rounded-2xl bg-surface-muted shrink-0" />
                <div className="space-y-2 flex-1 w-full">
                  <div className="h-7 w-48 bg-surface-muted rounded-lg" />
                  <div className="h-4 w-72 bg-surface-muted rounded-md" />
                </div>
              </div>
              <div className="bg-white dark:bg-surface border border-border-theme rounded-2xl p-6 sm:p-8 shadow-xs space-y-4">
                <div className="h-5 w-40 bg-surface-muted rounded-md" />
                <div className="h-4 w-full bg-surface-muted rounded-md" />
                <div className="h-4 w-2/3 bg-surface-muted rounded-md" />
              </div>
            </div>
          )}

          {/* ========================================================= */}
          {/* VIEW MODE: EXACT REFERENCE SYNTAX (PINK ACCENTS & CLEAN CARDS) */}
          {/* ========================================================= */}
          {!isEditing && !((loading || !initialFetchDone) && !profile && !isRetrying && !error) && (Boolean(profile) || isNotFoundError || (initialFetchDone && !error)) && (
            <div className="space-y-6">

              {/* VIEW MODE TABS: PROFILE | SOCIAL PRESENCE */}
              <div
                className="flex items-center gap-6 sm:gap-8 border-b border-border-theme font-sans"
                role="tablist"
                aria-label="Creator profile sections"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "profile"}
                  onClick={() => setActiveTab("profile")}
                  className={`pb-3 px-1 -mb-px text-sm font-semibold transition-all cursor-pointer border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    activeTab === "profile"
                      ? "border-[#FF3678] text-[#FF3678]"
                      : "border-transparent text-slate-700 dark:text-text-secondary hover:text-slate-900 dark:hover:text-foreground"
                  }`}
                >
                  <UserIcon className="w-4 h-4 shrink-0" />
                  <span>Profile</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={activeTab === "social"}
                  onClick={() => setActiveTab("social")}
                  className={`pb-3 px-1 -mb-px text-sm font-semibold transition-all cursor-pointer border-b-2 flex items-center gap-2 whitespace-nowrap shrink-0 ${
                    activeTab === "social"
                      ? "border-[#FF3678] text-[#FF3678]"
                      : "border-transparent text-slate-700 dark:text-text-secondary hover:text-slate-900 dark:hover:text-foreground"
                  }`}
                >
                  <LayersIcon className="w-4 h-4 shrink-0" />
                  <span>Social Presence</span>
                </button>
              </div>

              {activeTab === "profile" && (
                <>
              {/* 1. HERO BANNER CARD (MATCHING BRAND PROFILE LAYOUT) */}
              <div className="bg-white dark:bg-surface border border-border-theme rounded-2xl p-6 sm:p-7 relative overflow-hidden shadow-xs">
                {/* Dreamy subtle pastel wave accent in corner */}
                <div className="absolute right-0 top-0 bottom-0 w-full sm:w-1/2 pointer-events-none opacity-40 dark:opacity-10 overflow-hidden select-none">
                  <svg
                    viewBox="0 0 400 200"
                    preserveAspectRatio="none"
                    className="w-full h-full text-pink-100 dark:text-pink-950"
                  >
                    <path
                      d="M100,0 C220,130 180,180 400,200 L400,0 Z"
                      fill="currentColor"
                      fillOpacity="0.5"
                    />
                  </svg>
                </div>

                <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                  {/* Left: Avatar + Title + Category + Location + Website + Social Media Links */}
                  <div className="flex items-start sm:items-center gap-4 sm:gap-5 min-w-0">
                    {/* Creator Avatar with Camera Button */}
                    <div className="relative shrink-0">
                      <CreatorAvatarPreview
                        url={profile?.profileImage}
                        alt={creatorName}
                        initials={displayInitial}
                        isUploading={isUploadingImage}
                        className="w-20 h-20 sm:w-22 sm:h-22"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingImage}
                        aria-label="Change profile picture"
                        title="Change profile picture"
                        className={`absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-surface border border-border-theme text-text-secondary hover:text-foreground hover:bg-surface-muted shadow-xs transition-colors cursor-pointer ${
                          isUploadingImage ? "opacity-50 cursor-not-allowed" : ""
                        }`}
                      >
                        <CameraIcon className="w-3.5 h-3.5 text-secondary" />
                      </button>
                    </div>

                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="font-serif font-semibold text-2xl sm:text-[26px] text-slate-900 dark:text-foreground tracking-wide break-words">
                          {creatorName}
                        </h2>
                        {Boolean(profile?.verification ? profile.verification.status === "approved" : profile?.isVerifiedBadge) && (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-secondary/10 text-secondary border border-secondary/20 shadow-xs"
                            title="Official Verified Creator"
                          >
                            <CheckBadgeIcon className="w-3.5 h-3.5" />
                            Verified Creator
                          </span>
                        )}
                        {connectedIgUsername && isInstagramLinked && !isInstagramExpired && (
                          <a
                            href={instagramUrl || `https://instagram.com/${connectedIgUsername}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#fff0f4] dark:bg-[#ff2d6c]/10 text-[#ff2d6c] border border-[#ff2d6c]/20 hover:border-[#ff2d6c]/40 transition-colors shadow-2xs"
                            title={`Connected Instagram: @${connectedIgUsername}`}
                          >
                            <InstagramIcon className="w-3 h-3" />
                            <span>@{connectedIgUsername}</span>
                          </a>
                        )}
                        {connectedIgUsername && isInstagramExpired && (
                          <span
                            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shadow-2xs"
                            title="Instagram Connection Expired"
                          >
                            <InstagramIcon className="w-3 h-3" />
                            <span>@{connectedIgUsername} (Expired)</span>
                          </span>
                        )}
                      </div>


                      {/* Creator type / platform label */}
                      {creatorPlatformLabel && (
                        <p className="text-sm sm:text-base font-normal text-text-secondary font-sans leading-snug">
                          {creatorPlatformLabel}
                        </p>
                      )}

                      {/* Location, Joined Date, Website & Social Channels */}
                      <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-xs font-sans text-text-secondary pt-0.5">
                        {location && (
                          <span className="inline-flex items-center gap-1.5 text-text-secondary">
                            <MapPinIcon className="w-3.5 h-3.5 text-text-secondary shrink-0" />
                            <span>{location}</span>
                          </span>
                        )}

                        {location && joinedOn && (
                          <span className="text-border-theme">•</span>
                        )}

                        {joinedOn && (
                          <span className="inline-flex items-center gap-1.5 text-text-secondary">
                            <CalendarIcon className="w-3.5 h-3.5 text-text-secondary shrink-0" />
                            <span>Joined {joinedOn}</span>
                          </span>
                        )}

                        {(location || joinedOn) && (websiteUrl || instagramUrl || youtubeUrl || twitterUrl || tiktokUrl || facebookUrl) && (
                          <span className="text-border-theme hidden sm:inline">|</span>
                        )}

                        {websiteUrl && (
                          <a
                            href={websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[#ff2d6c] hover:underline font-medium break-all"
                            title={websiteUrl}
                          >
                            <GlobeIcon className="w-3.5 h-3.5 text-[#ff2d6c] shrink-0" />
                            <span className="break-all">{websiteUrl.replace(/^https?:\/\/(www\.)?/, "")}</span>
                            <ExternalLinkIcon className="w-3 h-3 text-[#ff2d6c] shrink-0" />
                          </a>
                        )}

                        {(instagramUrl || youtubeUrl || twitterUrl || tiktokUrl || facebookUrl) && (
                          <div className="flex items-center gap-1.5 ml-0.5">
                            {instagramUrl && (
                              <a
                                href={instagramUrl.startsWith("http") ? instagramUrl : `https://${instagramUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded-md text-text-secondary hover:text-[#ff2d6c] hover:bg-[#fff0f4] dark:hover:bg-[#ff2d6c]/10 transition-colors"
                                title={connectedIgUsername ? `@${connectedIgUsername} on Instagram` : "Instagram"}
                              >
                                <InstagramIcon className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {youtubeUrl && (
                              <a
                                href={youtubeUrl.startsWith("http") ? youtubeUrl : `https://${youtubeUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded-md text-text-secondary hover:text-[#ff2d6c] hover:bg-[#fff0f4] dark:hover:bg-[#ff2d6c]/10 transition-colors"
                                title="YouTube"
                              >
                                <YoutubeIcon className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {twitterUrl && (
                              <a
                                href={twitterUrl.startsWith("http") ? twitterUrl : `https://${twitterUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded-md text-text-secondary hover:text-[#ff2d6c] hover:bg-[#fff0f4] dark:hover:bg-[#ff2d6c]/10 transition-colors"
                                title="X (Twitter)"
                              >
                                <XTwitterIcon className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {tiktokUrl && (
                              <a
                                href={tiktokUrl.startsWith("http") ? tiktokUrl : `https://${tiktokUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded-md text-text-secondary hover:text-[#ff2d6c] hover:bg-[#fff0f4] dark:hover:bg-[#ff2d6c]/10 transition-colors"
                                title="TikTok"
                              >
                                <TiktokIcon className="w-3.5 h-3.5" />
                              </a>
                            )}
                            {facebookUrl && (
                              <a
                                href={facebookUrl.startsWith("http") ? facebookUrl : `https://${facebookUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="p-1 rounded-md text-text-secondary hover:text-[#ff2d6c] hover:bg-[#fff0f4] dark:hover:bg-[#ff2d6c]/10 transition-colors"
                                title="Facebook"
                              >
                                <FacebookIcon className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        )}
                        {!location && !joinedOn && !websiteUrl && !instagramUrl && !youtubeUrl && !twitterUrl && !tiktokUrl && !facebookUrl && (
                          <span className="text-text-secondary/60 italic">Location and social links not set</span>
                        )}
                      </div>

                      {/* Bottom Badges Row: Profile Active + Highlighted Category / Niche Badge */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        {/* Profile Active Badge */}
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                            isPublic
                              ? "bg-emerald-500/10 dark:bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30"
                              : "bg-amber-500/10 dark:bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30"
                          }`}
                        >
                          <CheckIcon className="w-3 h-3 shrink-0" />
                          <span>{isPublic ? "Profile Active" : "Profile Private"}</span>
                        </span>

                        {/* Highlighted Category / Niche Badge with Sparkles */}
                        {category && (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#fff0f4] dark:bg-[#ff2d6c]/10 text-[#ff2d6c] border border-[#ff2d6c]/20">
                            <SparklesIcon className="w-3.5 h-3.5 text-[#ff2d6c] shrink-0" />
                            <span>{category}</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Right: 3 Creator Statistics Columns (Followers, Engagement, Collaborations) */}
                  <div className="flex items-center justify-around sm:justify-end gap-6 sm:gap-8 shrink-0 pt-4 lg:pt-0 border-t lg:border-t-0 border-border-theme/60">
                    <div className="text-center sm:text-left">
                      <span className="block text-[22px] sm:text-[24px] font-semibold font-sans text-slate-900 dark:text-foreground leading-none">
                        {followerCount !== null ? formatNumber(followerCount) : "0"}
                      </span>
                      <span className="block text-[10px] sm:text-[11px] text-text-secondary mt-1.5 font-sans leading-tight">
                        Followers
                      </span>
                    </div>
                    <div className="h-10 w-px bg-border-theme" />
                    <div className="text-center sm:text-left">
                      <span className="block text-[22px] sm:text-[24px] font-semibold font-sans text-slate-900 dark:text-foreground leading-none">
                        {engagementRate !== null ? `${engagementRate}%` : "Unavailable"}
                      </span>
                      <span className="block text-[10px] sm:text-[11px] text-text-secondary mt-1.5 font-sans leading-tight">
                        Engagement
                      </span>
                    </div>
                    <div className="h-10 w-px bg-border-theme" />
                    <div className="text-center sm:text-left">
                      <span className="block text-[22px] sm:text-[24px] font-semibold font-sans text-slate-900 dark:text-foreground leading-none">
                        {collaborationsCount}
                      </span>
                      <span className="block text-[10px] sm:text-[11px] text-text-secondary mt-1.5 font-sans leading-tight">
                        Collaborations
                      </span>
                    </div>
                  </div>
                </div>
              </div>

                  {/* Administrative Verification Status & Feedback */}
                  <ProfileVerificationStatusCard
                    role="creator"
                    verification={profile?.verification}
                    onRefresh={() => dispatch(getCreatorProfile())}
                  />

                  {/* 2. TWO-COLUMN MAIN CONTENT GRID */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">

                {/* LEFT COLUMN: 7 COLS on lg */}
                <div className="lg:col-span-7 space-y-5 sm:space-y-6">

                  {/* Card 1: About Me */}
                  <div className="bg-white dark:bg-[#131318] border border-border-theme dark:border-[#22222e] rounded-3xl p-6 sm:p-7 shadow-xs space-y-5">
                    {/* Header */}
                    <div className="flex items-center gap-2.5">
                      <UserIcon className="w-4 h-4 text-black dark:text-white" />
                      <h3 className="font-semibold text-base text-slate-900 dark:text-foreground font-sans tracking-wide">
                        About Me
                      </h3>
                    </div>

                    {/* Bio paragraph */}
                    {bio ? (
                      <p className="text-xs sm:text-sm text-text-secondary leading-relaxed font-sans whitespace-pre-line">
                        {bio}
                      </p>
                    ) : (
                      <p className="text-xs sm:text-sm text-text-secondary/70 italic font-sans">
                        No bio provided yet. Click &apos;Edit Profile&apos; to introduce yourself and describe your creative style to brands.
                      </p>
                    )}

                    {/* Keywords Subsection */}
                    <div className="pt-3 border-t border-border-theme/60 space-y-2.5">
                      <div className="flex items-center gap-2">
                        <TagIcon className="w-4 h-4 text-black dark:text-white" />
                        <span className="text-xs sm:text-sm font-semibold text-slate-900 dark:text-foreground font-sans">
                          Keywords
                        </span>
                        {keywords.length > 0 && (
                          <span className="text-xs text-text-secondary font-sans">({keywords.length})</span>
                        )}
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {keywords.length > 0 ? (
                          keywords.map((kw) => (
                            <span
                              key={kw}
                              className="px-3 py-1 rounded-lg text-xs font-medium bg-surface-muted text-text-secondary border border-border-theme hover:border-secondary/30 transition-colors font-sans"
                            >
                              #{kw.replace(/^#/, "")}
                            </span>
                          ))
                        ) : (
                          <span className="text-xs text-text-secondary font-sans">No keywords specified</span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Card: Portfolio Showcase */}
                  <div className="bg-white dark:bg-[#131318] border border-border-theme dark:border-[#22222e] rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-secondary/10 text-secondary flex items-center justify-center shrink-0 border border-secondary/20">
                        <PaletteIcon className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-foreground">
                          Creative Portfolio
                        </h4>
                        <p className="text-xs text-text-secondary mt-0.5">
                          Showcase your media kit, past work samples, and high-impact campaign deliverables.
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/creator/portfolio"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-100 text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                      <span>Manage Portfolio</span>
                      <ExternalLinkIcon className="w-3 h-3 shrink-0" />
                    </Link>
                  </div>

                  {/* Card: Services & Packages */}
                  <div className="bg-white dark:bg-[#131318] border border-border-theme dark:border-[#22222e] rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 text-emerald-500 flex items-center justify-center shrink-0 border border-emerald-500/20">
                        <BoltIcon className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-foreground">
                          Services & Offerings
                        </h4>
                        <p className="text-xs text-text-secondary mt-0.5">
                          Configure your standard packages, deliverables, revisions, and production turnaround times.
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/creator/services"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-100 text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                      <span>Manage Services</span>
                      <ExternalLinkIcon className="w-3 h-3 shrink-0" />
                    </Link>
                  </div>

                  {/* Card: Client Reviews & Reputation */}
                  <div className="bg-white dark:bg-[#131318] border border-border-theme dark:border-[#22222e] rounded-3xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0 border border-amber-500/20">
                        <StarIcon className="w-5 h-5 fill-amber-400 text-amber-400" />
                      </div>
                      <div>
                        <h4 className="font-semibold text-sm sm:text-base text-slate-900 dark:text-foreground">
                          Client Reviews & Reputation
                        </h4>
                        <p className="text-xs text-text-secondary mt-0.5">
                          Verified ratings, testimonials, and feedback received from brand partners on completed collaborations.
                        </p>
                      </div>
                    </div>
                    <Link
                      href="/creator/reviews"
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-black hover:bg-neutral-800 dark:hover:bg-neutral-100 text-xs font-semibold shadow-xs transition-colors cursor-pointer shrink-0"
                    >
                      <span>View Client Reviews</span>
                      <ExternalLinkIcon className="w-3 h-3 shrink-0" />
                    </Link>
                  </div>


                </div>

                {/* RIGHT COLUMN: 5 COLS on lg */}
                <div className="lg:col-span-5 space-y-5 sm:space-y-6">

                  {/* Card 3: Identity & Demographics */}
                  <div className="bg-white dark:bg-[#131318] border border-border-theme dark:border-[#22222e] rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
                    {/* Header */}
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <LockClosedIcon className="w-4 h-4 text-black dark:text-white" />
                        <h3 className="font-semibold text-base text-slate-900 dark:text-foreground font-sans tracking-wide">
                          Identity & Demographics
                        </h3>
                      </div>
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-secondary/15 text-secondary border border-secondary/30 font-sans">
                        <ShieldCheckIcon className="w-3.5 h-3.5 shrink-0" />
                        <span>Private & Confidential</span>
                      </span>
                    </div>

                    <p className="text-xs text-text-secondary leading-relaxed font-sans">
                      This information is only used for campaign matching and is never shown on your public profile.
                    </p>

                    {/* Rows */}
                    <div className="space-y-3.5 pt-2 font-sans text-xs">
                      {/* Date of Birth */}
                      <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-theme/40">
                        <div className="flex items-center gap-2 text-text-secondary">
                          <CalendarIcon className="w-4 h-4 text-black dark:text-white" />
                          <span className="font-medium">Date of Birth</span>
                        </div>
                        <span className="font-medium text-slate-900 dark:text-foreground text-right">
                          {formatDobForDisplay(dob)}
                        </span>
                      </div>

                      {/* Gender */}
                      <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-theme/40">
                        <div className="flex items-center gap-2 text-text-secondary">
                          <GenderIcon className="w-4 h-4 text-black dark:text-white" />
                          <span className="font-medium">Gender</span>
                        </div>
                        <span className="font-medium text-slate-900 dark:text-foreground capitalize text-right">
                          {gender ? getGenderDisplay(gender) : "Not specified"}
                        </span>
                      </div>

                      {/* Languages */}
                      <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-theme/40 flex-wrap">
                        <div className="flex items-center gap-2 text-text-secondary">
                          <GlobeIcon className="w-4 h-4 text-black dark:text-white" />
                          <span className="font-medium">Languages</span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 justify-end">
                          {languages.length > 0 ? (
                            languages.map((lang) => (
                              <span
                                key={lang}
                                className="px-2.5 py-0.5 rounded-lg text-xs font-medium bg-surface-muted text-text-secondary border border-border-theme"
                              >
                                {lang}
                              </span>
                            ))
                          ) : (
                            <span className="font-medium text-slate-900 dark:text-foreground">Not specified</span>
                          )}
                        </div>
                      </div>

                      {/* Ethnicity */}
                      <div className="flex items-center justify-between gap-3 py-1.5">
                        <div className="flex items-center gap-2 text-text-secondary">
                          <UserGroupIcon className="w-4 h-4 text-black dark:text-white" />
                          <span className="font-medium">Ethnicity / Cultural Background</span>
                        </div>
                        <span className="font-medium text-slate-900 dark:text-foreground text-right">
                          {ethnicity || "Not specified"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card 4: Contact & Location */}
                  <div className="bg-white dark:bg-[#131318] border border-border-theme dark:border-[#22222e] rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
                    {/* Header */}
                    <div className="flex items-center gap-2.5">
                      <MapPinIcon className="w-4 h-4 text-black dark:text-white" />
                      <h3 className="font-semibold text-base text-slate-900 dark:text-foreground font-sans tracking-wide">
                        Contact & Location
                      </h3>
                    </div>

                    {/* Rows */}
                    <div className="space-y-3.5 font-sans text-xs">
                      <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-theme/40">
                        <div className="flex items-center gap-2 text-text-secondary">
                          <MapPinIcon className="w-4 h-4 text-black dark:text-white" />
                          <span className="font-medium">Location</span>
                        </div>
                        <span className="font-medium text-slate-900 dark:text-foreground text-right">{location || "Not specified"}</span>
                      </div>

                      <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-theme/40">
                        <div className="flex items-center gap-2 text-text-secondary">
                          <MailIcon className="w-4 h-4 text-black dark:text-white" />
                          <span className="font-medium">Email</span>
                        </div>
                        <span className="font-medium text-slate-900 dark:text-foreground text-right break-all max-w-[200px] min-[400px]:max-w-none">
                          {displayEmail || "Not specified"}
                        </span>
                      </div>

                      {/* Connected Socials / Website */}
                      <div className="pt-2 space-y-2">
                        <span className="text-[11px] uppercase tracking-wider font-semibold text-text-secondary block">
                          Connected Channels
                        </span>
                        {(websiteUrl || instagramUrl || twitterUrl || (isYouTubeLinked ? verifiedYouTubeUrl : youtubeUrl) || tiktokUrl || facebookUrl) ? (
                          <div className="flex flex-wrap gap-2">
                            {websiteUrl && (
                              <a
                                href={websiteUrl.startsWith("http") ? websiteUrl : `https://${websiteUrl}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted hover:bg-secondary/10 text-text-secondary hover:text-secondary border border-border-theme hover:border-secondary/30 transition-all text-xs"
                              >
                                <GlobeIcon className="w-3.5 h-3.5" />
                                <span className="break-all">{websiteUrl.replace(/^https?:\/\//, "")}</span>
                                <ExternalLinkIcon className="w-3 h-3 opacity-60" />
                              </a>
                            )}
                            {instagramUrl && (
                              <a
                                href={instagramUrl.startsWith("http") ? instagramUrl : `https://instagram.com/${instagramUrl.replace(/^@/, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted hover:bg-secondary/10 text-text-secondary hover:text-secondary border border-border-theme hover:border-secondary/30 transition-all text-xs"
                              >
                                <InstagramIcon className="w-3.5 h-3.5" />
                                <span>{connectedIgUsername ? `@${connectedIgUsername}` : "Instagram"}</span>
                                <ExternalLinkIcon className="w-3 h-3 opacity-60" />
                              </a>
                            )}
                            {twitterUrl && (
                              <a
                                href={twitterUrl.startsWith("http") ? twitterUrl : `https://x.com/${twitterUrl.replace(/^@/, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted hover:bg-secondary/10 text-text-secondary hover:text-secondary border border-border-theme hover:border-secondary/30 transition-all text-xs"
                              >
                                <XTwitterIcon className="w-3.5 h-3.5" />
                                <span>Twitter / X</span>
                                <ExternalLinkIcon className="w-3 h-3 opacity-60" />
                              </a>
                            )}
                            {(isYouTubeLinked ? verifiedYouTubeUrl : youtubeUrl) && (
                              <a
                                href={(isYouTubeLinked ? verifiedYouTubeUrl : youtubeUrl).startsWith("http") ? (isYouTubeLinked ? verifiedYouTubeUrl : youtubeUrl) : `https://youtube.com/@${(isYouTubeLinked ? verifiedYouTubeUrl : youtubeUrl).replace(/^@/, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted hover:bg-secondary/10 text-text-secondary hover:text-secondary border border-border-theme hover:border-secondary/30 transition-all text-xs"
                              >
                                <YoutubeIcon className="w-3.5 h-3.5" />
                                <span>{primaryYouTubeChannel?.channelTitle || "YouTube"}</span>
                                <ExternalLinkIcon className="w-3 h-3 opacity-60" />
                              </a>
                            )}
                            {tiktokUrl && (
                              <a
                                href={tiktokUrl.startsWith("http") ? tiktokUrl : `https://tiktok.com/@${tiktokUrl.replace(/^@/, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted hover:bg-secondary/10 text-text-secondary hover:text-secondary border border-border-theme hover:border-secondary/30 transition-all text-xs"
                              >
                                <TiktokIcon className="w-3.5 h-3.5" />
                                <span>TikTok</span>
                                <ExternalLinkIcon className="w-3 h-3 opacity-60" />
                              </a>
                            )}
                            {facebookUrl && (
                              <a
                                href={facebookUrl.startsWith("http") ? facebookUrl : `https://facebook.com/${facebookUrl.replace(/^@/, "")}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-muted hover:bg-secondary/10 text-text-secondary hover:text-secondary border border-border-theme hover:border-secondary/30 transition-all text-xs"
                              >
                                <FacebookIcon className="w-3.5 h-3.5" />
                                <span>Facebook</span>
                                <ExternalLinkIcon className="w-3 h-3 opacity-60" />
                              </a>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-text-secondary font-sans italic block pt-1">
                            No channels connected
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Card 5: Payout Details (Optional) */}
                  <div className="bg-white dark:bg-[#131318] border border-border-theme dark:border-[#22222e] rounded-3xl p-6 sm:p-7 shadow-xs space-y-4">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-semibold text-base text-slate-900 dark:text-foreground font-sans tracking-wide">
                            Payout Details
                          </h3>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-secondary/10 text-secondary">
                            Optional
                          </span>
                        </div>
                        <p className="text-xs text-text-secondary mt-1">
                          Add your UPI ID or bank account so brands can pay you directly after deliverable approval.
                        </p>
                      </div>
                      {!isEditingPayout && (
                        <button
                          type="button"
                          onClick={() => setIsEditingPayout(true)}
                          className="shrink-0 px-3 py-1.5 rounded-xl border border-border-theme text-xs font-semibold text-foreground hover:border-[#ff4f87] hover:text-[#ff4f87] transition-colors cursor-pointer"
                        >
                          {payoutDetails.upiId || payoutDetails.bankAccount.accountNumber ? "Edit" : "Add"}
                        </button>
                      )}
                    </div>

                    {!isEditingPayout ? (
                      <div className="space-y-3 font-sans text-xs">
                        <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-theme/40">
                          <span className="font-medium text-text-secondary">UPI ID</span>
                          <span className="font-medium text-slate-900 dark:text-foreground text-right">
                            {payoutDetails.upiId || "Not added"}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-1.5 border-b border-border-theme/40">
                          <span className="font-medium text-text-secondary">Bank Account</span>
                          <span className="font-medium text-slate-900 dark:text-foreground text-right">
                            {payoutDetails.bankAccount.accountNumber
                              ? `${payoutDetails.bankAccount.bankName ? `${payoutDetails.bankAccount.bankName} • ` : ""}••••${payoutDetails.bankAccount.accountNumber.slice(-4)} (${payoutDetails.bankAccount.ifscCode})`
                              : "Not added"}
                          </span>
                        </div>
                      </div>
                    ) : (
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-text-secondary mb-1">
                          UPI ID
                        </label>
                        <input
                          type="text"
                          placeholder="yourname@okhdfcbank"
                          value={payoutDetails.upiId}
                          onChange={(e) =>
                            setPayoutDetails((prev) => ({ ...prev, upiId: e.target.value }))
                          }
                          className="w-full px-3.5 py-2.5 rounded-xl bg-surface-muted/40 dark:bg-neutral-950 border border-border-theme text-xs sm:text-sm text-foreground placeholder:text-text-secondary/60 focus:outline-none focus:border-[#ff4f87] transition-colors"
                        />
                      </div>

                      <div className="pt-2 border-t border-border-theme/50">
                        <span className="text-[11px] uppercase tracking-wider font-semibold text-text-secondary block mb-2.5">
                          Bank Account Details
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1">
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
                              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-muted/40 dark:bg-neutral-950 border border-border-theme text-xs sm:text-sm text-foreground placeholder:text-text-secondary/60 focus:outline-none focus:border-[#ff4f87] transition-colors"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1">
                              Bank Name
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
                              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-muted/40 dark:bg-neutral-950 border border-border-theme text-xs sm:text-sm text-foreground placeholder:text-text-secondary/60 focus:outline-none focus:border-[#ff4f87] transition-colors"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1">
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
                              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-muted/40 dark:bg-neutral-950 border border-border-theme text-xs sm:text-sm text-foreground placeholder:text-text-secondary/60 focus:outline-none focus:border-[#ff4f87] transition-colors"
                            />
                          </div>

                          <div>
                            <label className="block text-xs font-medium text-text-secondary mb-1">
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
                              className="w-full px-3.5 py-2.5 rounded-xl bg-surface-muted/40 dark:bg-neutral-950 border border-border-theme text-xs sm:text-sm text-foreground uppercase placeholder:text-text-secondary/60 focus:outline-none focus:border-[#ff4f87] transition-colors"
                            />
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setIsEditingPayout(false)}
                          disabled={isSavingPayout}
                          className="px-4 py-2.5 rounded-xl border border-border-theme text-xs font-semibold text-text-secondary hover:text-foreground transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSavePayoutDetails}
                          disabled={isSavingPayout}
                          className="btn-primary-anim px-5 py-2.5 rounded-xl bg-[#ff4f87] hover:bg-[#e84378] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                        >
                          {isSavingPayout ? "Saving..." : "Save Payout Details"}
                        </button>
                      </div>
                    </div>
                    )}
                  </div>

                </div>

              </div>
                </>
              )}

              {/* SOCIAL PRESENCE TAB */}
              {activeTab === "social" && (
                <section className="bg-white dark:bg-surface border border-border-theme rounded-3xl p-5 sm:p-7 shadow-xs space-y-6 font-sans">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h2 className="font-serif font-semibold text-xl sm:text-2xl text-slate-900 dark:text-foreground tracking-wide">
                        Social Media Presence
                      </h2>
                      <p className="text-xs sm:text-sm text-text-secondary mt-0.5">
                        Connect and sync your verified social accounts for accurate audience insights.
                      </p>
                    </div>
                  </div>

                  {/* Two-Column Platform Cards */}
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 sm:gap-6 items-stretch">
                    {/* ========================================== */}
                    {/* INSTAGRAM CARD */}
                    {/* ========================================== */}
                    <div className="bg-white dark:bg-[#131318] border border-border-theme rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-sm">
                      <div className="space-y-5">
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-[#feda75] via-[#d62976] to-[#4f5bd5] text-white flex items-center justify-center shrink-0 shadow-2xs">
                              <InstagramIcon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-base font-bold text-foreground tracking-tight">
                                Instagram
                              </h3>
                              <p className="text-xs text-text-secondary">
                                Professional Account
                              </p>
                            </div>
                          </div>

                          {/* Status Badge */}
                          {isLoadingInstagram ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-neutral-500/10 text-neutral-400 border border-neutral-500/10 animate-pulse shrink-0">
                              <span className="h-3 w-16 bg-neutral-400/20 rounded" />
                            </span>
                          ) : instagramAccount?.status === "EXPIRED" ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/40 shrink-0">
                              <AlertCircleIcon className="w-3.5 h-3.5" />
                              <span>Expired</span>
                            </span>
                          ) : instagramAccount ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40 shrink-0">
                              <CheckIcon className="w-3 h-3" />
                              <span>Connected</span>
                            </span>
                          ) : instagramFetchError ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-500 border border-red-500/20 shrink-0">
                              <AlertCircleIcon className="w-3.5 h-3.5" />
                              <span>Error</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-neutral-500/10 text-text-secondary border border-border-theme shrink-0">
                              <span>Not Connected</span>
                            </span>
                          )}
                        </div>

                        {/* Instagram Feedback Banner */}
                        {instagramFeedback && (
                          <div
                            className={`flex items-center justify-between gap-2.5 p-3 rounded-xl text-xs ${
                              instagramFeedback.type === "success"
                                ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                : instagramFeedback.type === "warning"
                                ? "bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400"
                                : instagramFeedback.type === "info"
                                ? "bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400"
                                : "bg-red-500/10 border border-red-500/20 text-red-500"
                            }`}
                          >
                            <span className="font-medium leading-relaxed">{instagramFeedback.message}</span>
                            <button
                              type="button"
                              onClick={() => setInstagramFeedback(null)}
                              aria-label="Dismiss Instagram notification"
                              className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                            >
                              ✕
                            </button>
                          </div>
                        )}

                        {/* Card Body */}
                        {isLoadingInstagram ? (
                          <div className="space-y-4 animate-pulse">
                            <div className="flex items-center gap-3.5">
                              <div className="w-14 h-14 rounded-full bg-foreground/10 shrink-0" />
                              <div className="space-y-2 flex-1">
                                <div className="h-4 w-36 bg-foreground/10 rounded" />
                                <div className="h-3 w-28 bg-foreground/10 rounded" />
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-3">
                              <div className="h-14 bg-foreground/10 rounded-xl" />
                              <div className="h-14 bg-foreground/10 rounded-xl" />
                              <div className="h-14 bg-foreground/10 rounded-xl" />
                            </div>
                          </div>
                        ) : instagramAccount ? (
                          <div className="space-y-5">
                            {instagramAccount.status === "EXPIRED" && (
                              <div className="flex items-start gap-2 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300">
                                <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                                <span>
                                  {instagramAccount.disconnectionReason ||
                                    "Your Instagram connection has expired. Please reconnect to resume metric syncing."}
                                </span>
                              </div>
                            )}

                            {/* Profile Row */}
                            <div className="flex items-center gap-4">
                              <div className="p-0.5 rounded-full bg-gradient-to-tr from-[#f58529] via-[#dd2a7b] to-[#8134af] shrink-0">
                                <div className="p-0.5 rounded-full bg-surface">
                                  <SocialAvatar
                                    url={instagramAccount.profilePictureUrl}
                                    alt={instagramAccount.username ? `@${instagramAccount.username}` : "Instagram"}
                                    className="w-14 h-14 rounded-full"
                                    fallbackIcon={
                                      <div className="w-14 h-14 rounded-full bg-[#fff0f4] dark:bg-[#2a171f] text-[#ff2d6c] flex items-center justify-center">
                                        <InstagramIcon className="w-6 h-6" />
                                      </div>
                                    }
                                  />
                                </div>
                              </div>

                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex items-center gap-1.5 min-w-0">
                                  <span className="text-sm sm:text-base font-bold text-foreground truncate">
                                    {instagramAccount.name || profile?.user?.name || authUser?.name || (instagramAccount.username ? `@${instagramAccount.username}` : "Instagram Account")}
                                  </span>
                                  {Boolean(profile?.verification ? profile.verification.status === "approved" : profile?.isVerifiedBadge) && (
                                    <CheckBadgeIcon className="w-4 h-4 text-[#1877F2] shrink-0" />
                                  )}
                                </div>

                                {instagramAccount.username && (
                                  <a
                                    href={`https://instagram.com/${instagramAccount.username}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-[#ff2d6c] transition-colors truncate max-w-full"
                                  >
                                    <span className="truncate">@{instagramAccount.username}</span>
                                    <ExternalLinkIcon className="w-3 h-3 shrink-0" />
                                  </a>
                                )}

                                {instagramAccount.accountType && (
                                  <div>
                                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-surface border border-border-theme text-text-secondary capitalize">
                                      {instagramAccount.accountType.replace(/_/g, " ").toLowerCase()}
                                    </span>
                                  </div>
                                )}
                              </div>
                            </div>

                            {/* 3-Column Metrics Row */}
                            <div className="grid grid-cols-3 divide-x divide-gray-200 dark:divide-border-theme py-1">
                              <div className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-2.5 pr-1 sm:pr-2">
                                <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-surface-muted text-gray-900 dark:text-foreground flex items-center justify-center shrink-0">
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                  </svg>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-base sm:text-lg font-bold text-foreground tracking-tight">
                                    {formatSocialMetricCount(instagramAccount.followersCount)}
                                  </div>
                                  <div className="text-[11px] text-text-secondary font-medium">
                                    Followers
                                  </div>
                                </div>
                              </div>
                              <div className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-2.5 px-1 sm:px-3">
                                <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-surface-muted text-gray-900 dark:text-foreground flex items-center justify-center shrink-0">
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                                  </svg>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-base sm:text-lg font-bold text-foreground tracking-tight">
                                    {formatSocialMetricCount(instagramAccount.mediaCount)}
                                  </div>
                                  <div className="text-[11px] text-text-secondary font-medium">
                                    Posts
                                  </div>
                                </div>
                              </div>
                              <div className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-2.5 pl-1 sm:pl-3">
                                <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-surface-muted text-gray-900 dark:text-foreground flex items-center justify-center shrink-0">
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                  </svg>
                                </div>
                                <div className="min-w-0">
                                  <div className="text-base sm:text-lg font-bold text-foreground tracking-tight">
                                    {typeof instagramAccount.engagementRate === "number"
                                      ? `${instagramAccount.engagementRate}%`
                                      : "N/A"}
                                  </div>
                                  <div className="text-[11px] text-text-secondary font-medium">
                                    Engagement Rate
                                  </div>
                                </div>
                              </div>
                            </div>

                            {/* Additional Verified Engagement Pills when available */}
                            {(typeof instagramAccount.averageLikes === "number" ||
                              typeof instagramAccount.averageComments === "number" ||
                              typeof instagramAccount.averageViews === "number" ||
                              typeof instagramAccount.latestViews === "number") && (
                              <div className="flex flex-wrap items-center gap-2">
                                {typeof instagramAccount.averageLikes === "number" && (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white dark:bg-surface border border-gray-200 dark:border-border-theme text-gray-900 dark:text-foreground">
                                    <HeartIcon className="w-3.5 h-3.5 text-gray-900 dark:text-foreground" />
                                    <span>{instagramAccount.averageLikes.toLocaleString()} Avg Likes</span>
                                  </span>
                                )}
                                {typeof instagramAccount.averageComments === "number" && (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white dark:bg-surface border border-gray-200 dark:border-border-theme text-gray-900 dark:text-foreground">
                                    <svg className="w-3.5 h-3.5 text-gray-900 dark:text-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                      <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                                    </svg>
                                    <span>{instagramAccount.averageComments.toLocaleString()} Avg Comments</span>
                                  </span>
                                )}
                                {typeof instagramAccount.averageViews === "number" && (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white dark:bg-surface border border-gray-200 dark:border-border-theme text-gray-900 dark:text-foreground">
                                    <span>{instagramAccount.averageViews.toLocaleString()} Avg Views</span>
                                  </span>
                                )}
                                {typeof instagramAccount.latestViews === "number" && (
                                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-white dark:bg-surface border border-gray-200 dark:border-border-theme text-gray-900 dark:text-foreground">
                                    <span>{instagramAccount.latestViews.toLocaleString()} Newest Views</span>
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Verified Profile Link Button */}
                            {instagramAccount.username && (
                              <a
                                href={`https://instagram.com/${instagramAccount.username}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#fff0f4] dark:bg-[#2a171f] hover:bg-[#ffe3ec] dark:hover:bg-[#381d28] text-[#ff2d6c] border border-[#ff2d6c]/20 text-xs font-semibold transition-colors"
                              >
                                <span>View on Instagram</span>
                                <ExternalLinkIcon className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        ) : instagramFetchError ? (
                          <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 space-y-2">
                            <p className="text-xs sm:text-sm font-semibold text-red-500">
                              Unable to load Instagram status
                            </p>
                            <p className="text-xs text-red-500/90 leading-relaxed">
                              {instagramFetchError}
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setInstagramFetchError(null);
                                setIsLoadingInstagram(true);
                                fetchConnectedInstagramAccount();
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/25 text-red-500 text-xs font-semibold transition-colors cursor-pointer"
                            >
                              <SyncArrowsIcon className="w-3.5 h-3.5" />
                              <span>Retry</span>
                            </button>
                          </div>
                        ) : (
                          <div className="p-4 rounded-xl bg-surface border border-dashed border-border-theme space-y-1.5">
                            <p className="text-xs sm:text-sm font-semibold text-foreground">
                              No Instagram Professional account connected
                            </p>
                            <p className="text-xs text-text-secondary leading-relaxed">
                              Connect your Instagram Creator or Business account via Meta to sync verified follower counts and post engagement rates.
                            </p>
                          </div>
                        )}
                      </div>

                      {/* Card Footer */}
                      <div className="pt-4 border-t border-border-theme space-y-3">
                        <div className="flex items-center gap-2 text-xs text-text-secondary">
                          <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {instagramAccount
                              ? formatSyncDateWithTime(instagramAccount.lastSyncedAt || instagramAccount.updatedAt)
                              : "Not synced yet"}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={handleConnectInstagram}
                            disabled={isConnectingInstagram || isRefreshingInstagram || isDisconnectingInstagram}
                            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-gray-950 hover:bg-gray-800 text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isConnectingInstagram ? (
                              <>
                                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                                <span>Connecting...</span>
                              </>
                            ) : (
                              <>
                                <InstagramIcon className="w-3.5 h-3.5" />
                                <span>{instagramAccount ? "Reconnect Instagram" : "Connect Instagram"}</span>
                              </>
                            )}
                          </button>

                          {instagramAccount && instagramAccount.status !== "EXPIRED" && (
                            <button
                              type="button"
                              onClick={handleRefreshInstagram}
                              disabled={isRefreshingInstagram || isConnectingInstagram || isDisconnectingInstagram}
                              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-theme bg-surface hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              <SyncArrowsIcon className={`w-3.5 h-3.5 ${isRefreshingInstagram ? "animate-spin" : ""}`} />
                              <span>{isRefreshingInstagram ? "Syncing..." : "Sync Metrics"}</span>
                            </button>
                          )}

                          {instagramAccount && (
                            <button
                              type="button"
                              onClick={handleDisconnectInstagram}
                              disabled={isDisconnectingInstagram || isConnectingInstagram || isRefreshingInstagram}
                              className="inline-flex items-center justify-center px-3 py-2 rounded-xl text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ml-auto"
                            >
                              {isDisconnectingInstagram ? "Disconnecting..." : "Disconnect"}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* ========================================== */}
                    {/* FACEBOOK INTEGRATION CARD (UNIFIED) */}
                    {/* ========================================== */}
                    <div className="bg-background/40 dark:bg-[#131318] border border-border-theme rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-2xs">
                      <div className="space-y-5">
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1877F2] border border-blue-200/70 dark:border-blue-800/40 flex items-center justify-center shrink-0">
                              <FacebookIcon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-base font-bold text-foreground tracking-tight">
                                Facebook Integration
                              </h3>
                              <p className="text-xs text-text-secondary truncate">
                                Personal account and managed Pages
                              </p>
                            </div>
                          </div>

                          {/* Overall Status Badge */}
                          {isLoadingFacebook ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-neutral-500/10 text-neutral-400 border border-neutral-500/10 animate-pulse shrink-0">
                              <span className="h-3 w-16 bg-neutral-400/20 rounded" />
                            </span>
                          ) : isFacebookConnected ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40 shrink-0">
                              <CheckIcon className="w-3 h-3" />
                              <span>Connected</span>
                            </span>
                          ) : isFacebookExpired ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/40 shrink-0">
                              <AlertCircleIcon className="w-3.5 h-3.5" />
                              <span>Expired</span>
                            </span>
                          ) : isFacebookProfileExpired ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/40 shrink-0">
                              <AlertCircleIcon className="w-3.5 h-3.5" />
                              <span>Profile Expired</span>
                            </span>
                          ) : facebookPersonalProfile?.status === "CONNECTED" ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-[#1877F2] border border-blue-200/60 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800/40 shrink-0">
                              <span>Profile Only</span>
                            </span>
                          ) : instagramFetchError ? (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-red-500/10 text-red-500 border border-red-500/20 shrink-0">
                              <AlertCircleIcon className="w-3.5 h-3.5" />
                              <span>Error</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-neutral-500/10 text-text-secondary border border-border-theme shrink-0">
                              <span>Not Connected</span>
                            </span>
                          )}
                        </div>

                        {/* Facebook Feedback Banner */}
                        {facebookFeedback && (
                          <div
                            className={`flex items-center justify-between gap-2.5 p-3 rounded-xl text-xs ${
                              facebookFeedback.type === "success"
                                ? "bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                                : facebookFeedback.type === "warning"
                                ? "bg-amber-500/10 border border-amber-500/20 text-amber-600 dark:text-amber-400"
                                : facebookFeedback.type === "info"
                                ? "bg-blue-500/10 border border-blue-500/20 text-blue-600 dark:text-blue-400"
                                : "bg-red-500/10 border border-red-500/20 text-red-500"
                            }`}
                          >
                            <span className="font-medium leading-relaxed">{facebookFeedback.message}</span>
                            <button
                              type="button"
                              onClick={() => setFacebookFeedback(null)}
                              aria-label="Dismiss Facebook notification"
                              className="opacity-60 hover:opacity-100 cursor-pointer shrink-0"
                            >
                              ✕
                            </button>
                          </div>
                        )}

                        {isLoadingFacebook ? (
                          <div className="space-y-4 animate-pulse">
                            <div className="flex items-center gap-3">
                              <div className="w-11 h-11 rounded-full bg-foreground/10 shrink-0" />
                              <div className="space-y-2 flex-1">
                                <div className="h-4 w-32 bg-foreground/10 rounded" />
                                <div className="h-3 w-44 bg-foreground/10 rounded" />
                              </div>
                            </div>
                            <div className="space-y-2">
                              <div className="h-14 bg-foreground/10 rounded-xl" />
                              <div className="h-14 bg-foreground/10 rounded-xl" />
                            </div>
                          </div>
                        ) : (
                          <>
                            {/* Personal Facebook Profile Section */}
                            <div className="space-y-3 pt-1">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                                  Personal Facebook Profile
                                </h4>
                                {facebookPersonalProfile && facebookPersonalProfile.status !== "DISCONNECTED" && (
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                      facebookPersonalProfile.status === "EXPIRED"
                                        ? "bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400"
                                        : "bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400"
                                    }`}
                                  >
                                    {facebookPersonalProfile.status === "EXPIRED" ? "Expired" : "Connected"}
                                  </span>
                                )}
                              </div>

                              {facebookPersonalProfile && facebookPersonalProfile.status !== "DISCONNECTED" ? (
                                <div className="space-y-2.5">
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-3 min-w-0 flex-1">
                                      <SocialAvatar
                                        url={facebookPersonalProfile.profilePictureUrl}
                                        alt={facebookPersonalProfile.name || "Facebook profile"}
                                        className="w-11 h-11 rounded-full"
                                        fallbackIcon={
                                          <div className="w-11 h-11 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#1877F2] flex items-center justify-center shrink-0">
                                            <FacebookIcon className="w-5 h-5" />
                                          </div>
                                        }
                                      />
                                      <div className="min-w-0 flex-1">
                                        <p className="text-sm font-semibold text-foreground break-words">
                                          {facebookPersonalProfile.name || "Facebook User"}
                                        </p>
                                        <p className="text-xs text-text-secondary break-all">
                                          Facebook ID: {facebookPersonalProfile.facebookUserId}
                                        </p>
                                      </div>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={disconnectFacebookProfile}
                                      disabled={isDisconnectingFbProfile || isConnectingFacebook}
                                      className="inline-flex items-center justify-center px-2.5 py-1.5 rounded-lg text-xs font-semibold text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                                    >
                                      {isDisconnectingFbProfile ? "Disconnecting..." : "Disconnect Profile"}
                                    </button>
                                  </div>
                                  {facebookPersonalProfile.status === "EXPIRED" && (
                                    <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-xs text-amber-700 dark:text-amber-300">
                                      <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
                                      <span>
                                        {facebookPersonalProfile.disconnectionReason ||
                                          "Your Personal Facebook Profile connection has expired. Please reconnect Facebook."}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <p className="text-xs text-text-secondary">
                                  Personal Facebook Profile is not connected.
                                </p>
                              )}
                            </div>

                            {/* Connected Facebook Pages Section */}
                            <div className="space-y-3 pt-4 border-t border-border-theme">
                              <div className="flex items-center justify-between gap-2">
                                <h4 className="text-xs font-bold uppercase tracking-wider text-text-secondary">
                                  Facebook Pages ({facebookPages.length})
                                </h4>
                                {facebookPages.length > 0 ? (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#1877F2] border border-blue-200/60 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800/40">
                                    {facebookPages.filter((p) => p.status === "CONNECTED").length}{" "}
                                    {facebookPages.filter((p) => p.status === "CONNECTED").length === 1 ? "Page" : "Pages"} Connected
                                  </span>
                                ) : facebookPersonalProfile?.status === "CONNECTED" ? (
                                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-[#1877F2] border border-blue-200/60 dark:bg-blue-950/40 dark:text-blue-400 dark:border-blue-800/40">
                                    Profile Only
                                  </span>
                                ) : null}
                              </div>

                              {facebookPages.length > 0 ? (
                                <div className="space-y-2.5">
                                  {facebookPages.map((page) => {
                                    const isPageExpired = page.status === "EXPIRED";
                                    const isPageRefreshing = refreshingFbPageId === page.pageId;
                                    const isPageDisconnecting = disconnectingFbPageId === page.pageId;
                                    return (
                                      <div key={page.pageId} className="p-3.5 rounded-xl border border-border-theme bg-surface space-y-2">
                                        <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-start sm:justify-between gap-3">
                                          <div className="flex items-start gap-3 min-w-[180px] flex-1">
                                            <SocialAvatar
                                              url={page.profilePictureUrl}
                                              alt={page.pageName || "Facebook Page"}
                                              className="w-10 h-10 rounded-full"
                                              fallbackIcon={
                                                <div className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/40 text-[#1877F2] flex items-center justify-center shrink-0">
                                                  <FacebookIcon className="w-4 h-4" />
                                                </div>
                                              }
                                            />
                                            <div className="min-w-0 flex-1 space-y-1">
                                              <div className="flex items-center gap-1.5 flex-wrap">
                                                <p className="text-sm font-semibold text-foreground break-words">
                                                  {page.pageName}
                                                </p>
                                                {page.pageUrl && (
                                                  <a
                                                    href={page.pageUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    aria-label={`View ${page.pageName} on Facebook`}
                                                    className="text-text-secondary hover:text-[#1877F2] shrink-0"
                                                  >
                                                    <ExternalLinkIcon className="w-3.5 h-3.5" />
                                                  </a>
                                                )}
                                              </div>
                                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-text-secondary leading-relaxed">
                                                <span className="break-all">Page ID: {page.pageId}</span>
                                                {typeof page.followersCount === "number" && (
                                                  <span>· Followers: {formatSocialMetricCount(page.followersCount)}</span>
                                                )}
                                                {typeof page.averageViews === "number" && (
                                                  <span>· Avg Views: {formatSocialMetricCount(page.averageViews)}</span>
                                                )}
                                                {typeof page.latestViews === "number" && (
                                                  <span>· Newest Views: {formatSocialMetricCount(page.latestViews)}</span>
                                                )}
                                                {page.category && (
                                                  <span>· {page.category}</span>
                                                )}
                                              </div>
                                            </div>
                                          </div>

                                          <div className="flex flex-wrap items-center gap-1.5 shrink-0 sm:pt-0.5">
                                            <span
                                              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                                isPageExpired
                                                  ? "bg-amber-50 text-amber-700 border border-amber-200/60 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800/40"
                                                  : "bg-emerald-50 text-emerald-700 border border-emerald-200/60 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800/40"
                                              }`}
                                            >
                                              {isPageExpired ? "Expired" : "Active"}
                                            </span>
                                            {!isPageExpired && (
                                              <button
                                                type="button"
                                                onClick={() => refreshFacebookPage(page.pageId, page.pageName)}
                                                disabled={isPageRefreshing || isPageDisconnecting || isConnectingFacebook}
                                                title="Refresh Page metrics"
                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg border border-border-theme bg-background hover:bg-surface-muted text-[11px] font-semibold text-foreground transition-colors cursor-pointer disabled:opacity-50"
                                              >
                                                <SyncArrowsIcon className={`w-3 h-3 ${isPageRefreshing ? "animate-spin" : ""}`} />
                                                <span>{isPageRefreshing ? "..." : "Refresh"}</span>
                                              </button>
                                            )}
                                            <button
                                              type="button"
                                              onClick={() => disconnectFacebookPage(page.pageId, page.pageName)}
                                              disabled={isPageDisconnecting || isPageRefreshing || isConnectingFacebook}
                                              className="inline-flex items-center px-2 py-1 rounded-lg text-[11px] font-semibold text-red-500 hover:bg-red-500/10 transition-colors cursor-pointer disabled:opacity-50"
                                            >
                                              {isPageDisconnecting ? "..." : "Disconnect"}
                                            </button>
                                          </div>
                                        </div>

                                        {isPageExpired && (
                                          <div className="flex items-start gap-2 p-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[11px] text-amber-700 dark:text-amber-300">
                                            <AlertCircleIcon className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                                            <span>
                                              {page.disconnectionReason ||
                                                "Your Facebook Page connection has expired. Please reconnect to resume metric syncing."}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    );
                                  })}
                                </div>
                              ) : isFacebookProfileExpired ? (
                                <div className="p-3.5 rounded-xl bg-surface border border-dashed border-amber-500/40 space-y-1">
                                  <p className="text-xs font-semibold text-foreground">
                                    Personal Profile expired — no Facebook Page linked
                                  </p>
                                  <p className="text-[11px] text-text-secondary leading-relaxed">
                                    Your Personal Facebook Profile connection has expired and no Facebook Page is currently linked. Reconnect Facebook to restore access or link a Facebook Page.
                                  </p>
                                </div>
                              ) : facebookPersonalProfile?.status === "CONNECTED" ? (
                                <div className="p-3.5 rounded-xl bg-surface border border-dashed border-border-theme space-y-1">
                                  <p className="text-xs font-semibold text-foreground">
                                    Personal Profile connected — no Facebook Page linked
                                  </p>
                                  <p className="text-[11px] text-text-secondary leading-relaxed">
                                    Your Personal Facebook Profile is connected, but no managed Facebook Page is currently linked. Connect a Facebook Page to display verified Page followers and insights.
                                  </p>
                                </div>
                              ) : (
                                <div className="p-3.5 rounded-xl bg-surface border border-dashed border-border-theme space-y-1">
                                  <p className="text-xs font-semibold text-foreground">
                                    No Facebook Page connected
                                  </p>
                                  <p className="text-[11px] text-text-secondary leading-relaxed">
                                    Connect your Facebook account via Meta to link your Personal Profile and managed Facebook Pages.
                                  </p>
                                </div>
                              )}

                              {/* Connect / Connect Another Page Button */}
                              <button
                                type="button"
                                onClick={handleConnectFacebook}
                                disabled={isConnectingFacebook || isRefreshingFacebook || isDisconnectingFacebook}
                                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-border-theme bg-surface hover:bg-surface-muted text-[#1877F2] text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {isConnectingFacebook ? (
                                  <>
                                    <span className="w-3.5 h-3.5 border-2 border-[#1877F2]/30 border-t-[#1877F2] rounded-full animate-spin" />
                                    <span>Connecting...</span>
                                  </>
                                ) : (
                                  <span>
                                    {facebookPages.length > 0
                                      ? "+ Connect Another Facebook Page"
                                      : facebookPersonalProfile?.status === "CONNECTED"
                                      ? "+ Connect Facebook Pages"
                                      : "Connect Facebook"}
                                  </span>
                                )}
                              </button>
                            </div>
                          </>
                        )}
                      </div>

                      {/* Card Footer */}
                      <div className="pt-4 border-t border-border-theme flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-xs text-text-secondary">
                          <ClockIcon className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {facebookPages.length > 0
                              ? formatSyncDateWithTime(facebookPages[0].lastSyncedAt || facebookPages[0].updatedAt)
                              : "Not synced yet"}
                          </span>
                        </div>

                        {isFacebookConnected && (
                          <button
                            type="button"
                            onClick={() => {
                              const firstConnected = facebookPages.find((p) => p.status === "CONNECTED");
                              if (firstConnected) {
                                refreshFacebookPage(firstConnected.pageId, firstConnected.pageName);
                              }
                            }}
                            disabled={isRefreshingFacebook || isConnectingFacebook || isDisconnectingFacebook}
                            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-border-theme bg-surface hover:bg-surface-muted text-xs font-semibold text-foreground transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            <SyncArrowsIcon className={`w-3.5 h-3.5 ${isRefreshingFacebook ? "animate-spin" : ""}`} />
                            <span>{isRefreshingFacebook ? "Syncing..." : "Sync Data"}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {/* ========================================== */}
                    {/* YOUTUBE CARD */}
                    {/* ========================================== */}
                    <div className="bg-white dark:bg-[#131318] border border-border-theme rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 shadow-sm">
                      <div className="space-y-5">
                        {/* Card Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-11 h-11 rounded-xl bg-red-50 dark:bg-red-950/30 text-[#FF0000] border border-red-100 dark:border-red-900/40 flex items-center justify-center shrink-0">
                              <YoutubeIcon className="w-5 h-5" />
                            </div>
                            <div className="min-w-0">
                              <h3 className="text-base font-bold text-foreground tracking-tight">
                                YouTube
                              </h3>
                              <p className="text-xs text-text-secondary">
                                Professional Account
                              </p>
                            </div>
                          </div>

                          {isLoadingYouTube ? (
                            <span className="h-6 w-24 rounded-full bg-surface-muted animate-pulse shrink-0" />
                          ) : youtubeFetchError ? (
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200 shrink-0">
                              Error
                            </span>
                          ) : (() => {
                            const hasConnectedYt = youtubeChannels.some((c) => c.status === "CONNECTED");
                            const hasExpiredYt =
                              youtubeChannels.some((c) => c.status === "EXPIRED") ||
                              (!hasConnectedYt && youtubeConnection?.status === "EXPIRED");

                            if (hasConnectedYt && hasExpiredYt) {
                              return (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                                  Partially Connected
                                </span>
                              );
                            }
                            if (hasConnectedYt) {
                              return (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                                  Connected
                                </span>
                              );
                            }
                            if (hasExpiredYt) {
                              return (
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 shrink-0">
                                  Expired
                                </span>
                              );
                            }
                            return (
                              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-surface-muted text-text-secondary border border-border-theme shrink-0">
                                Not Connected
                              </span>
                            );
                          })()}
                        </div>

                        {youtubeFeedback && (
                          <div
                            className={`text-xs p-3 rounded-xl flex items-center justify-between gap-2 border ${
                              youtubeFeedback.type === "success"
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : youtubeFeedback.type === "warning"
                                ? "bg-amber-50 text-amber-700 border-amber-200"
                                : youtubeFeedback.type === "info"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-red-50 text-red-700 border-red-200"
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

                        {isLoadingYouTube ? (
                          <div className="h-24 rounded-xl bg-surface-muted animate-pulse" />
                        ) : youtubeFetchError ? (
                          <div className="rounded-xl border border-red-200 bg-red-50/70 p-4 flex flex-wrap items-center justify-between gap-3">
                            <div className="flex items-center gap-2 text-xs text-red-700">
                              <AlertCircleIcon className="w-4 h-4 shrink-0" />
                              <span>{youtubeFetchError}</span>
                            </div>
                            <button
                              type="button"
                              onClick={fetchConnectedYouTubeAccount}
                              className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                            >
                              Retry
                            </button>
                          </div>
                        ) : youtubeChannels.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-border-theme p-5 text-center space-y-3">
                            <p className="text-sm text-text-secondary">
                              No YouTube channel is currently connected.
                            </p>
                            <button
                              type="button"
                              onClick={handleConnectYouTube}
                              disabled={isConnectingYouTube}
                              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
                            >
                              {isConnectingYouTube ? "Redirecting..." : "Connect YouTube"}
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-3">
                            {youtubeChannels.map((ch) => {
                              const isExpired = ch.status === "EXPIRED";
                              const isRefreshingThis = refreshingYtChannelId === ch.channelId;
                              const isDisconnectingThis = disconnectingYtChannelId === ch.channelId;

                              return (
                                <div
                                  key={ch.channelId}
                                  className="rounded-xl border border-border-theme bg-surface-muted/30 p-3.5 space-y-3"
                                >
                                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                                    <div className="flex items-start gap-3 flex-1 min-w-0">
                                      <SocialAvatar
                                        url={ch.profilePictureUrl}
                                        alt={ch.channelTitle}
                                        className="w-11 h-11 rounded-full object-cover border border-border-theme shrink-0"
                                        fallbackIcon={
                                          <div className="w-11 h-11 rounded-full bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                                            <YoutubeIcon className="w-5 h-5 text-red-600" />
                                          </div>
                                        }
                                      />
                                      <div className="min-w-0 space-y-0.5">
                                        <div className="flex items-center gap-2 shrink-0">
                                          <h4 className="text-sm font-semibold text-foreground break-words">
                                            {ch.channelTitle}
                                          </h4>
                                          {ch.customUrl && (
                                            <span className="text-xs text-text-secondary break-words">{ch.customUrl}</span>
                                          )}
                                          <span
                                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                                              isExpired
                                                ? "bg-amber-50 text-amber-700 border border-amber-200"
                                                : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                            }`}
                                          >
                                            {isExpired ? "Expired" : "Active"}
                                          </span>
                                        </div>
                                        <p className="text-xs text-text-secondary break-all">
                                          Channel ID: {ch.channelId}
                                        </p>
                                        {(ch.lastSyncedAt || ch.updatedAt) && (
                                          <p className="text-[11px] text-text-secondary flex items-center gap-1">
                                            <ClockIcon className="w-3 h-3 shrink-0" />
                                            <span>{formatSyncDateWithTime(ch.lastSyncedAt || ch.updatedAt)}</span>
                                          </p>
                                        )}
                                      </div>
                                    </div>

                                    <div className="flex items-center gap-2 shrink-0">
                                      {!isExpired && (
                                        <button
                                          type="button"
                                          onClick={() => handleRefreshYouTubeChannel(ch.channelId)}
                                          disabled={isRefreshingThis || isRefreshingYouTube || isDisconnectingThis}
                                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-900 shadow-2xs cursor-pointer disabled:opacity-50"
                                        >
                                          <SyncArrowsIcon className={`w-3.5 h-3.5 text-gray-900 ${isRefreshingThis ? "animate-spin" : ""}`} />
                                          <span>{isRefreshingThis ? "Refreshing..." : "Refresh"}</span>
                                        </button>
                                      )}
                                      <button
                                        type="button"
                                        onClick={() => handleDisconnectYouTubeChannel(ch.channelId, ch.channelTitle)}
                                        disabled={isDisconnectingThis || isDisconnectingYtConnection}
                                        className="px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-xs font-semibold text-white shadow-2xs cursor-pointer disabled:opacity-50"
                                      >
                                        {isDisconnectingThis ? "Disconnecting..." : "Disconnect"}
                                      </button>
                                    </div>
                                  </div>

                                  {/* Channel Metrics */}
                                  <div className="grid grid-cols-3 divide-x divide-gray-200 dark:divide-border-theme py-1">
                                    <div className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-2.5 pr-1 sm:pr-2">
                                      <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-surface-muted text-gray-900 dark:text-foreground flex items-center justify-center shrink-0">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                                        </svg>
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-sm font-bold text-foreground">
                                          {formatSocialMetricCount(ch.subscriberCount)}
                                        </p>
                                        <p className="text-[11px] text-text-secondary">Subscribers</p>
                                      </div>
                                    </div>
                                    <div className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-2.5 px-1 sm:px-3">
                                      <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-surface-muted text-gray-900 dark:text-foreground flex items-center justify-center shrink-0">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                                        </svg>
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-sm font-bold text-foreground">
                                          {formatSocialMetricCount(ch.videoCount)}
                                        </p>
                                        <p className="text-[11px] text-text-secondary">Videos</p>
                                      </div>
                                    </div>
                                    <div className="flex flex-col sm:flex-row items-center text-center sm:text-left gap-1.5 sm:gap-2.5 pl-1 sm:pl-3">
                                      <div className="w-9 h-9 rounded-xl bg-gray-100 dark:bg-surface-muted text-gray-900 dark:text-foreground flex items-center justify-center shrink-0">
                                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                                          <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                                        </svg>
                                      </div>
                                      <div className="min-w-0">
                                        <p className="text-sm font-bold text-foreground">
                                          {formatSocialMetricCount(ch.viewCount)}
                                        </p>
                                        <p className="text-[11px] text-text-secondary">Total Views</p>
                                      </div>
                                    </div>
                                  </div>

                                  {/* Recent Videos */}
                                  {Array.isArray(ch.recentVideos) && ch.recentVideos.length > 0 && (
                                    <details className="space-y-2 pt-0.5">
                                      <summary className="text-xs font-semibold text-foreground cursor-pointer select-none">
                                        Recent Videos ({ch.recentVideos.length})
                                      </summary>
                                      <div className="grid grid-cols-1 gap-2 pt-1">
                                        {ch.recentVideos.map((vid) => (
                                          <div
                                            key={vid.videoId}
                                            className="flex items-start gap-2.5 rounded-lg border border-border-theme bg-surface p-2"
                                          >
                                            <div className="w-20 h-12 rounded overflow-hidden shrink-0">
                                              <SocialAvatar
                                                url={vid.thumbnailUrl}
                                                alt={vid.title || "Video thumbnail"}
                                                className="w-20 h-12 rounded object-cover shrink-0 border border-border-theme"
                                                fallbackIcon={
                                                  <div className="w-20 h-12 rounded bg-red-50 border border-red-200 flex items-center justify-center shrink-0">
                                                    <YoutubeIcon className="w-5 h-5 text-red-600" />
                                                  </div>
                                                }
                                              />
                                            </div>
                                            <div className="min-w-0 flex-1">
                                              <p className="text-xs font-medium text-foreground break-words">
                                                {vid.title || "Untitled Video"}
                                              </p>
                                              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-1 text-[11px] text-text-secondary">
                                                {typeof vid.viewCount === "number" && (
                                                  <span>{formatSocialMetricCount(vid.viewCount)} views</span>
                                                )}
                                                {vid.publishedAt && (
                                                  <span>{new Date(vid.publishedAt).toLocaleDateString("en-GB")}</span>
                                                )}
                                              </div>
                                            </div>
                                          </div>
                                        ))}
                                      </div>
                                    </details>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {!isLoadingYouTube && !youtubeFetchError && youtubeChannels.length > 0 && (
                        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-border-theme">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={handleConnectYouTube}
                              disabled={isConnectingYouTube}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-gray-950 hover:bg-gray-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                            >
                              <span>+</span>
                              <span>
                                {isConnectingYouTube
                                  ? "Redirecting..."
                                  : youtubeConnection?.status === "EXPIRED"
                                  ? "Reconnect YouTube"
                                  : "Add YouTube Channel"}
                              </span>
                            </button>
                            {youtubeChannels.some((c) => c.status === "CONNECTED") &&
                              youtubeConnection?.status !== "EXPIRED" && (
                                <button
                                  type="button"
                                  onClick={handleRefreshYouTubeAll}
                                  disabled={isRefreshingYouTube || isConnectingYouTube}
                                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-xs font-semibold text-gray-900 shadow-2xs cursor-pointer disabled:opacity-50"
                                >
                                  <SyncArrowsIcon className={`w-3.5 h-3.5 text-gray-900 ${isRefreshingYouTube ? "animate-spin" : ""}`} />
                                  <span>{isRefreshingYouTube ? "Syncing..." : "Sync All"}</span>
                                </button>
                              )}
                          </div>

                          <button
                            type="button"
                            onClick={handleDisconnectYouTubeConnection}
                            disabled={isDisconnectingYtConnection}
                            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-red-600 text-xs font-semibold cursor-pointer disabled:opacity-50"
                          >
                            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                              <path fill="#4285F4" d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.585-5.17 3.585-8.97z" />
                              <path fill="#34A853" d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96h-3.98v3.14C3.515 21.3 7.565 24 12.255 24z" />
                              <path fill="#FBBC05" d="M5.535 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62h-3.98a11.74 11.74 0 000 10.76l3.98-3.14z" />
                              <path fill="#EA4335" d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0 7.565 0 3.515 2.7 1.555 6.62l3.98 3.14c.95-2.85 3.6-4.96 6.72-4.96z" />
                            </svg>
                            <span>{isDisconnectingYtConnection ? "Disconnecting..." : "Disconnect Google Account"}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </section>
              )}

            </div>
          )}

          {/* EDIT MODE: FULL CREATOR PROFILE FORM (MATCHING REFERENCE UI) */}
          {/* ========================================================= */}
          {isEditing && !((loading || !initialFetchDone) && !profile && !isRetrying && !error) && (Boolean(profile) || isNotFoundError || (initialFetchDone && !error)) && (
            <form onSubmit={handleSubmit} className="space-y-6">

              {/* Admin Verification Feedback Banner (visible while editing) */}
              {(profile?.verification?.status === "rejected" || profile?.verification?.status === "revoked") && (
                <div className="p-4 sm:p-5 bg-rose-500/10 border border-rose-500/25 rounded-2xl sm:rounded-3xl flex items-start gap-3">
                  <div className="w-8 h-8 rounded-xl bg-rose-500/20 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0 mt-0.5">
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
                    </svg>
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-xs sm:text-sm font-semibold text-rose-700 dark:text-rose-300">
                      Admin Verification Feedback — Action Required Before Re-submitting
                    </h4>
                    <p className="text-xs text-text-secondary leading-relaxed">
                      <span className="font-semibold text-foreground">Feedback / Reason: </span>
                      {profile.verification.reason || "Please update your profile details according to platform verification standards."}
                    </p>
                    <p className="text-[11px] text-text-secondary">
                      Update the relevant details below and click &ldquo;Save Profile&rdquo;. Once saved, you can re-submit your verification request for administrative review.
                    </p>
                  </div>
                </div>
              )}

              {/* CARD 1: Creator Identity & Bio */}
              <div className="bg-white dark:bg-[#131318] border border-slate-200/90 dark:border-[#22222e] rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs space-y-6">

                {/* Header */}
                <div className="flex items-center gap-3 border-b border-border-theme/60 pb-4">
                  <div className="w-8 h-8 rounded-lg bg-surface-muted dark:bg-[#1f1f28] flex items-center justify-center text-black dark:text-white shrink-0">
                    <UserIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-base sm:text-lg text-slate-900 dark:text-foreground font-sans tracking-wide">
                      Creator Identity & Bio
                    </h2>
                    <p className="text-xs text-text-secondary font-sans mt-0.5">
                      Basic information about your creator identity, category, and profile photo.
                    </p>
                  </div>
                </div>

                {/* Top Section: Avatar + Headline & Category */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start font-sans">

                  {/* Left: Avatar with Camera button + Upload & URL */}
                  <div className="lg:col-span-6 flex flex-col sm:flex-row items-start sm:items-center gap-4">
                    <div className="relative shrink-0">
                      <CreatorAvatarPreview
                        url={formData.profileImage}
                        alt={creatorName}
                        initials={displayInitial}
                        isUploading={isUploadingImage}
                        className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={isUploadingImage}
                        aria-label="Upload profile image"
                        title="Upload profile image"
                        className="absolute -bottom-1 -right-1 p-1.5 rounded-lg bg-black text-white hover:bg-neutral-800 transition-colors shadow-xs cursor-pointer disabled:opacity-50"
                      >
                        <CameraIcon className="w-3.5 h-3.5 text-white" />
                      </button>
                    </div>

                    <div className="flex-1 w-full space-y-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          disabled={isUploadingImage}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-black hover:bg-neutral-900 text-white text-xs font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                        >
                          <UploadIcon className="w-3.5 h-3.5 text-white" />
                          <span>{isUploadingImage ? "Uploading..." : "Upload Profile Photo"}</span>
                        </button>

                        <span className="text-xs text-text-secondary">or</span>

                        <div className="relative flex-1 min-w-[170px]">
                          <LinkIcon className="w-3.5 h-3.5 text-text-secondary absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="url"
                            name="profileImage"
                            value={formData.profileImage}
                            readOnly={Boolean(formData.profileImage && (formData.profileImage.includes("cloudinary.com") || formData.profileImage.includes("res.cloudinary.com")))}
                            onChange={(e) => {
                              if (formData.profileImage && (formData.profileImage.includes("cloudinary.com") || formData.profileImage.includes("res.cloudinary.com"))) return;
                              handleInputChange(e);
                            }}
                            placeholder="Paste image URL"
                            disabled={isUploadingImage}
                            className={`w-full pl-8 pr-9 py-2 rounded-xl text-xs focus:outline-none transition-colors ${
                              Boolean(formData.profileImage && (formData.profileImage.includes("cloudinary.com") || formData.profileImage.includes("res.cloudinary.com")))
                                ? "bg-slate-100 dark:bg-surface-muted/90 border border-slate-300 dark:border-border-theme font-mono text-[11px] cursor-not-allowed select-all"
                                : "bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground focus:border-secondary focus:ring-1 focus:ring-secondary/40"
                            }`}
                          />
                          {Boolean(formData.profileImage && (formData.profileImage.includes("cloudinary.com") || formData.profileImage.includes("res.cloudinary.com"))) && (
                            <div className="absolute right-3 top-1/2 -translate-y-1/2 text-secondary pointer-events-none" title="URL locked after upload">
                              <LockClosedIcon className="w-3.5 h-3.5" />
                            </div>
                          )}
                        </div>

                        {formData.profileImage ? (
                          <button
                            type="button"
                            onClick={() => setFormData((prev) => ({ ...prev, profileImage: "" }))}
                            disabled={isUploadingImage}
                            className="px-2.5 py-1.5 rounded-lg text-red-500 hover:bg-red-500/10 text-xs font-medium transition-colors cursor-pointer"
                          >
                            Remove
                          </button>
                        ) : null}
                      </div>

                      <p className="text-[11px] text-text-secondary">
                        JPEG, PNG or WebP (max 5 MB)
                      </p>
                    </div>
                  </div>

                  {/* Right: Full Name, Headline and Primary Category */}
                  <div className="lg:col-span-6 space-y-3.5">

                    {/* Full Name */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="profile-name"
                          className="block text-xs font-semibold text-foreground uppercase tracking-wider"
                        >
                          Full Name *
                        </label>
                        <span className="text-[11px] text-text-secondary">
                          {formData.name ? formData.name.length : 0}/70
                        </span>
                      </div>
                      <input
                        id="profile-name"
                        type="text"
                        name="name"
                        maxLength={70}
                        required
                        disabled={isSubmitting}
                        value={formData.name}
                        onChange={handleInputChange}
                        placeholder="e.g. Aarav Sharma"
                        className="w-full bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground placeholder:text-text-secondary/50 text-xs sm:text-sm rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors"
                      />
                    </div>

                    {/* Professional Headline */}
                    <div className="space-y-1">
                      <div className="flex items-center justify-between">
                        <label
                          htmlFor="profile-title"
                          className="block text-xs font-semibold text-foreground uppercase tracking-wider"
                        >
                          Professional Headline / Title
                        </label>
                        <span className="text-[11px] text-text-secondary">
                          {formData.title ? formData.title.length : 0}/150
                        </span>
                      </div>
                      <input
                        id="profile-title"
                        type="text"
                        name="title"
                        maxLength={150}
                        disabled={isSubmitting}
                        value={formData.title}
                        onChange={handleInputChange}
                        placeholder="e.g. Luxury Fashion & Editorial Visual Creator"
                        className="w-full bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground placeholder:text-text-secondary/50 text-xs sm:text-sm rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors"
                      />
                    </div>

                    {/* Primary Category */}
                    <div className="space-y-1">
                      <label
                        htmlFor="profile-category"
                        className="block text-xs font-semibold text-foreground uppercase tracking-wider"
                      >
                        Primary Category *
                      </label>
                      <select
                        id="profile-category"
                        name="category"
                        disabled={isSubmitting}
                        value={formData.category}
                        onChange={handleInputChange}
                        className="w-full bg-white dark:bg-surface border border-secondary/60 text-foreground text-xs sm:text-sm rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors cursor-pointer"
                      >
                        <option value="">Select Primary Category</option>
                        {CATEGORIES.map((cat) => (
                          <option key={cat.id} value={cat.name}>
                            {cat.name}
                          </option>
                        ))}
                        {formData.category &&
                          !CATEGORIES.some((c) => c.name === formData.category) && (
                            <option value={formData.category}>
                              {formData.category}
                            </option>
                          )}
                      </select>
                    </div>

                  </div>
                </div>

                {/* Location and Bio row (preserving full data and functionality) */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-border-theme/60 font-sans">
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                      Location
                    </label>
                    <input
                      type="text"
                      name="location"
                      value={formData.location}
                      onChange={handleInputChange}
                      placeholder="e.g. Mumbai, India"
                      className="w-full bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground text-xs sm:text-sm rounded-xl px-3.5 py-2 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-1">
                    <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                      Creator Bio / Story
                    </label>
                    <textarea
                      name="bio"
                      rows={2}
                      value={formData.bio}
                      onChange={handleInputChange}
                      placeholder="Brief description of your content aesthetic and category..."
                      className="w-full bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground text-xs sm:text-sm rounded-xl px-3.5 py-2 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors resize-y"
                    />
                  </div>
                </div>

                {/* Section: Content Keywords & Search Tags */}
                <div className="space-y-3 pt-3 border-t border-border-theme/60 font-sans">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                      Content Keywords & Search Tags
                    </label>
                    <span className="text-[11px] text-text-secondary">
                      {formData.keywords.length}/10 tags
                    </span>
                  </div>

                  {/* Active Tag Chips */}
                  {formData.keywords.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {formData.keywords.map((kw) => (
                        <span
                          key={kw}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ffeef3] dark:bg-secondary/20 border border-secondary/40 text-secondary text-xs font-semibold"
                        >
                          <span>#{kw}</span>
                          <button
                            type="button"
                            disabled={isSubmitting}
                            onClick={() => handleRemoveKeyword(kw)}
                            className="hover:opacity-70 cursor-pointer ml-0.5"
                            aria-label={`Remove keyword ${kw}`}
                          >
                            <XMarkIcon className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Tag Input Form */}
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <TagIcon className="w-4 h-4 text-black dark:text-white absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        disabled={isSubmitting}
                        value={keywordInput}
                        onChange={(e) => setKeywordInput(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleAddKeyword();
                          }
                        }}
                        placeholder="Type a tag (e.g. streetwear, luxury, ootd) and press Enter"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground placeholder:text-text-secondary/50 text-xs sm:text-sm focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors disabled:opacity-60"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={handleAddKeyword}
                      disabled={isSubmitting || !keywordInput.trim() || formData.keywords.length >= 10}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-black hover:bg-neutral-900 text-white text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                    >
                      <PlusIcon className="w-4 h-4 text-white" />
                      <span>Add</span>
                    </button>
                  </div>

                  {/* Suggested Keyword Chips */}
                  <div className="flex flex-wrap items-center gap-1.5 pt-1">
                    <span className="text-[11px] text-text-secondary mr-1">
                      Popular suggestions:
                    </span>
                    {SUGGESTED_KEYWORDS.map((sug) => {
                      const isAdded = formData.keywords.includes(sug);
                      return (
                        <button
                          key={sug}
                          type="button"
                          disabled={isSubmitting || isAdded || formData.keywords.length >= 10}
                          onClick={() => {
                            if (!isAdded && formData.keywords.length < 10) {
                              setFormData((prev) => ({
                                ...prev,
                                keywords: [...prev.keywords, sug],
                              }));
                            }
                          }}
                          className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all ${isAdded
                              ? "bg-[#ffeef3] dark:bg-secondary/10 border-secondary/30 text-secondary cursor-default opacity-60"
                              : "bg-white dark:bg-surface border-border-theme text-text-secondary hover:text-foreground hover:border-secondary/40 cursor-pointer"
                            }`}
                        >
                          + {sug}
                        </button>
                      );
                    })}
                  </div>
                </div>

              </div>

              {/* TWO-COLUMN GRID: Cards 2 & 3 */}
              <div className="grid grid-cols-1 xl:grid-cols-2 gap-5 sm:gap-6 items-start font-sans">

                {/* CARD 2: Identity & Demographics */}
                <div className="bg-white dark:bg-[#131318] border border-slate-200/90 dark:border-[#22222e] rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
                  <div className="flex items-center justify-between gap-3 border-b border-border-theme/60 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-surface-muted dark:bg-[#1f1f28] flex items-center justify-center text-black dark:text-white shrink-0">
                        <UserGroupIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="font-semibold text-base sm:text-lg text-slate-900 dark:text-foreground font-sans tracking-wide">
                          Identity & Demographics
                        </h2>
                        <p className="text-xs text-text-secondary font-sans mt-0.5">
                          Provide demographic background and language proficiencies for brand campaign matching.
                        </p>
                      </div>
                    </div>
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-slate-900 dark:text-foreground font-sans shrink-0">
                      <LockClosedIcon className="w-3 h-3 text-black dark:text-white shrink-0" />
                      <span>Kept Confidential</span>
                    </span>
                  </div>

                  <div className="space-y-4">
                    {/* DATE OF BIRTH */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="dob"
                        className="block text-xs font-semibold text-foreground uppercase tracking-wider"
                      >
                        Date of Birth
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-black dark:text-white pointer-events-none">
                          <CalendarIcon className="w-4 h-4" />
                        </span>
                        <input
                          id="dob"
                          name="dob"
                          type="date"
                          disabled={isSubmitting}
                          max={new Date().toISOString().split("T")[0]}
                          value={formData.dob}
                          onChange={handleInputChange}
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground text-xs sm:text-sm font-sans focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-all cursor-pointer disabled:opacity-60"
                        />
                      </div>
                    </div>

                    {/* GENDER IDENTITY */}
                    <div className="space-y-2">
                      <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                        Gender Identity
                      </label>

                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {GENDER_OPTIONS.map((g) => {
                          const isSelected = formData.gender === g.id;
                          const Icon = g.icon;
                          return (
                            <button
                              key={g.id}
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => {
                                setFormData((prev) => ({
                                  ...prev,
                                  gender: prev.gender === g.id ? "" : g.id,
                                }));
                              }}
                              className={`px-3 py-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${isSelected
                                  ? "bg-[#ffeef3] dark:bg-secondary/15 border-secondary/60 text-foreground ring-1 ring-secondary/30"
                                  : "bg-white dark:bg-surface border-border-theme hover:border-secondary/40 text-foreground"
                                } ${isSubmitting ? "opacity-60 cursor-not-allowed" : ""}`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <Icon className="w-4 h-4 text-black dark:text-white shrink-0" />
                                <span className="text-xs sm:text-sm font-semibold truncate text-foreground">
                                  {g.label}
                                </span>
                              </div>
                              {isSelected && (
                                <span className="w-4 h-4 rounded-full bg-black text-white flex items-center justify-center shrink-0">
                                  <CheckIcon className="w-2.5 h-2.5 stroke-[3]" />
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* CARD 3: Languages & Ethnicity */}
                <div className="bg-white dark:bg-[#131318] border border-slate-200/90 dark:border-[#22222e] rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
                  <div className="flex items-center justify-between gap-3 border-b border-border-theme/60 pb-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-surface-muted dark:bg-[#1f1f28] flex items-center justify-center text-black dark:text-white shrink-0">
                        <GlobeIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 className="font-semibold text-base sm:text-lg text-slate-900 dark:text-foreground font-sans tracking-wide">
                          Languages (Spoken & Content)
                        </h2>
                      </div>
                    </div>
                    <span className="text-xs text-text-secondary font-medium shrink-0">
                      {formData.languages.length}/10 selected
                    </span>
                  </div>

                  <div className="space-y-4">
                    {/* Active Language Chips */}
                    {formData.languages.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {formData.languages.map((lang) => (
                          <span
                            key={lang}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#ffeef3] dark:bg-secondary/20 border border-secondary/40 text-secondary text-xs font-semibold"
                          >
                            <span>{lang}</span>
                            <button
                              type="button"
                              disabled={isSubmitting}
                              onClick={() => handleRemoveLanguage(lang)}
                              className="hover:opacity-70 cursor-pointer ml-0.5"
                              aria-label={`Remove language ${lang}`}
                            >
                              <XMarkIcon className="w-3.5 h-3.5" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Language Input Form */}
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <SearchIcon className="w-4 h-4 text-black dark:text-white absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          disabled={isSubmitting}
                          value={languageInput}
                          onChange={(e) => setLanguageInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddLanguage();
                            }
                          }}
                          placeholder="Type a language (e.g. English, Hindi, Spanish) and press Enter"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground placeholder:text-text-secondary/50 text-xs sm:text-sm focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors disabled:opacity-60"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleAddLanguage}
                        disabled={isSubmitting || !languageInput.trim() || formData.languages.length >= 10}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-black hover:bg-neutral-900 text-white text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
                      >
                        <PlusIcon className="w-4 h-4 text-white" />
                        <span>Add</span>
                      </button>
                    </div>

                    {/* Suggested Language Chips */}
                    <div className="flex flex-wrap items-center gap-1.5 pt-1">
                      <span className="text-[11px] text-text-secondary mr-1">
                        Popular suggestions:
                      </span>
                      {POPULAR_LANGUAGES.map((lang) => {
                        const isAdded = formData.languages.includes(lang);
                        return (
                          <button
                            key={lang}
                            type="button"
                            disabled={isSubmitting || isAdded || formData.languages.length >= 10}
                            onClick={() => {
                              if (!isAdded && formData.languages.length < 10) {
                                setFormData((prev) => ({
                                  ...prev,
                                  languages: [...prev.languages, lang],
                                }));
                              }
                            }}
                            className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all ${isAdded
                                ? "bg-[#ffeef3] dark:bg-secondary/10 border-secondary/30 text-secondary cursor-default opacity-60"
                                : "bg-white dark:bg-surface border-border-theme text-text-secondary hover:text-foreground hover:border-secondary/40 cursor-pointer"
                              }`}
                          >
                            + {lang}
                          </button>
                        );
                      })}
                    </div>

                    {/* ETHNICITY / CULTURAL BACKGROUND (OPTIONAL) */}
                    <div className="space-y-1.5 pt-3 border-t border-border-theme/60">
                      <label
                        htmlFor="ethnicity"
                        className="block text-xs font-semibold text-foreground uppercase tracking-wider"
                      >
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
                              ethnicity:
                                prev.ethnicity && !ETHNICITY_OPTIONS.includes(prev.ethnicity)
                                  ? prev.ethnicity
                                  : "Other",
                            }));
                          } else {
                            setFormData((prev) => ({ ...prev, ethnicity: val }));
                          }
                        }}
                        className="w-full bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground text-xs sm:text-sm rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <option value="">Select ethnicity (optional) / Prefer not to disclose</option>
                        {ETHNICITY_OPTIONS.map((eth) => (
                          <option key={eth} value={eth}>
                            {eth}
                          </option>
                        ))}
                        <option value="Other">Other / Self-described</option>
                      </select>

                      {/* If Other or custom */}
                      {(formData.ethnicity === "Other" ||
                        (formData.ethnicity && !ETHNICITY_OPTIONS.includes(formData.ethnicity))) && (
                          <input
                            type="text"
                            disabled={isSubmitting}
                            value={formData.ethnicity === "Other" ? "" : formData.ethnicity}
                            onChange={(e) =>
                              setFormData((prev) => ({ ...prev, ethnicity: e.target.value }))
                            }
                            placeholder="Please describe your cultural background or identity"
                            className="w-full mt-2 bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground text-xs sm:text-sm rounded-xl px-3.5 py-2.5 focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors"
                          />
                        )}
                    </div>
                  </div>
                </div>

              </div>

              {/* CARD 4: Social Channels & Links */}
              <div className="bg-white dark:bg-[#131318] border border-slate-200/90 dark:border-[#22222e] rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
                <div className="flex items-center gap-3 border-b border-border-theme/60 pb-4">
                  <div className="w-8 h-8 rounded-lg bg-surface-muted dark:bg-[#1f1f28] flex items-center justify-center text-black dark:text-white shrink-0">
                    <ShareIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-base sm:text-lg text-slate-900 dark:text-foreground font-sans tracking-wide">
                      Social Channels & Links
                    </h2>
                    <p className="text-xs text-text-secondary font-sans mt-0.5">
                      Connect your social media handles and online portfolio
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 font-sans">
                  {/* Left Column */}
                  <div className="space-y-4">
                    {/* Instagram */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                          Instagram
                        </label>
                        {isInstagramLinked && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                              isInstagramExpired
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                            }`}
                          >
                            <InstagramIcon className="w-3 h-3 shrink-0" />
                            <span>{isInstagramExpired ? "Synced via Instagram (Expired)" : "Synced via Instagram"}</span>
                          </span>
                        )}
                      </div>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-black dark:text-white pointer-events-none">
                          <InstagramIcon className="w-4 h-4" />
                        </span>
                        <input
                          type="text"
                          name="instagram"
                          value={isInstagramLinked && verifiedInstagramUrl ? verifiedInstagramUrl : formData.socialLinks.instagram}
                          onChange={handleSocialChange}
                          disabled={isInstagramLinked}
                          readOnly={isInstagramLinked}
                          placeholder="https://www.instagram.com/yourhandle"
                          className={`w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border focus:outline-none transition-colors ${
                            isInstagramLinked
                              ? "bg-slate-100 dark:bg-surface-muted/60 border-slate-200 dark:border-border-theme/60 text-text-secondary cursor-not-allowed select-none"
                              : "bg-white dark:bg-surface border-slate-300 dark:border-border-theme text-foreground focus:border-secondary focus:ring-1 focus:ring-secondary/40"
                          }`}
                        />
                      </div>
                      {isInstagramLinked && (
                        <p className="text-[11px] text-text-secondary">
                          Managed via your connected Instagram account. Disconnect in Social Accounts to edit manually.
                        </p>
                      )}
                    </div>

                    {/* TikTok */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                        TikTok
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-black dark:text-white pointer-events-none">
                          <TiktokIcon className="w-4 h-4" />
                        </span>
                        <input
                          type="text"
                          name="tiktok"
                          value={formData.socialLinks.tiktok}
                          onChange={handleSocialChange}
                          placeholder="https://tiktok.com/@yourhandle"
                          className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground text-xs sm:text-sm rounded-xl focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors"
                        />
                      </div>
                    </div>

                    {/* Website / Media Kit URL */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                        Website / Media Kit URL
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-black dark:text-white pointer-events-none">
                          <LinkIcon className="w-4 h-4" />
                        </span>
                        <input
                          type="url"
                          name="website"
                          value={formData.socialLinks.website}
                          onChange={handleSocialChange}
                          placeholder="https://yourportfolio.com or linktr.ee/..."
                          className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground text-xs sm:text-sm rounded-xl focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Right Column */}
                  <div className="space-y-4">
                    {/* YouTube */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                          YouTube
                        </label>
                        {isYouTubeLinked && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                              isYouTubeExpired
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                            }`}
                          >
                            {isYouTubeExpired ? "Expired (Read-only)" : "Connected (Read-only)"}
                          </span>
                        )}
                      </div>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-black dark:text-white pointer-events-none">
                          <YoutubeIcon className="w-4 h-4" />
                        </span>
                        <input
                          type="text"
                          name="youtube"
                          value={isYouTubeLinked ? verifiedYouTubeUrl : formData.socialLinks.youtube}
                          onChange={handleSocialChange}
                          readOnly={isYouTubeLinked}
                          disabled={isYouTubeLinked}
                          placeholder="https://youtube.com/@yourchannel"
                          className={`w-full pl-10 pr-4 py-2.5 border text-xs sm:text-sm rounded-xl transition-colors ${
                            isYouTubeLinked
                              ? "bg-surface-muted/60 border-border-theme text-text-secondary cursor-not-allowed"
                              : "bg-white dark:bg-surface border-slate-300 dark:border-border-theme text-foreground focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40"
                          }`}
                        />
                      </div>
                      {isYouTubeLinked && (
                        <p className="text-[11px] text-text-secondary">
                          Synced automatically from your connected YouTube channel. Manage it in the Social tab.
                        </p>
                      )}
                    </div>

                    {/* Facebook */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                          Facebook
                        </label>
                        {isFacebookLinked && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                              isFacebookExpired
                                ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                                : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                            }`}
                          >
                            <FacebookIcon className="w-3 h-3 shrink-0" />
                            <span>{isFacebookExpired ? "Synced via Facebook (Expired)" : "Synced via Facebook"}</span>
                          </span>
                        )}
                      </div>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-black dark:text-white pointer-events-none">
                          <FacebookIcon className="w-4 h-4" />
                        </span>
                        <input
                          type="text"
                          name="facebook"
                          value={isFacebookLinked && verifiedFacebookUrl ? verifiedFacebookUrl : formData.socialLinks.facebook}
                          onChange={handleSocialChange}
                          disabled={isFacebookLinked}
                          readOnly={isFacebookLinked}
                          placeholder="https://facebook.com/yourprofile"
                          className={`w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border focus:outline-none transition-colors ${
                            isFacebookLinked
                              ? "bg-slate-100 dark:bg-surface-muted/60 border-slate-200 dark:border-border-theme/60 text-text-secondary cursor-not-allowed select-none"
                              : "bg-white dark:bg-surface border-slate-300 dark:border-border-theme text-foreground focus:border-secondary focus:ring-1 focus:ring-secondary/40"
                          }`}
                        />
                      </div>
                      {isFacebookLinked && (
                        <p className="text-[11px] text-text-secondary">
                          Managed via your connected Facebook Page. Disconnect in Social Accounts to edit manually.
                        </p>
                      )}
                    </div>

                    {/* Twitter / X */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                        Twitter / X
                      </label>
                      <div className="relative flex items-center">
                        <span className="absolute left-3.5 text-black dark:text-white pointer-events-none">
                          <XTwitterIcon className="w-4 h-4" />
                        </span>
                        <input
                          type="text"
                          name="twitter"
                          value={formData.socialLinks.twitter || ""}
                          onChange={handleSocialChange}
                          placeholder="https://x.com/yourhandle or @yourhandle"
                          className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-surface border border-slate-300 dark:border-border-theme text-foreground text-xs sm:text-sm rounded-xl focus:outline-none focus:border-secondary focus:ring-1 focus:ring-secondary/40 transition-colors"
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* CARD 4.5: Social Media Metrics */}
              <div className="bg-white dark:bg-[#131318] border border-slate-200/90 dark:border-[#22222e] rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs space-y-5">
                <div className="flex items-center gap-3 border-b border-border-theme/60 pb-4">
                  <div className="w-8 h-8 rounded-lg bg-secondary/10 flex items-center justify-center text-secondary-dark shrink-0">
                    <ChartBarIcon className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="font-semibold text-base sm:text-lg text-slate-900 dark:text-foreground font-sans tracking-wide">
                      Social Media Metrics
                    </h2>
                    <p className="text-xs text-text-secondary font-sans mt-0.5">
                      Enter your latest social media metrics. Keep this information accurate and up to date.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6 font-sans">
                  {/* Follower Count */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                        Follower Count
                      </label>
                      {isInstagramLinked && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                            isInstagramExpired
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                              : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                          }`}
                        >
                          <InstagramIcon className="w-3 h-3 shrink-0" />
                          <span>{isInstagramExpired ? "Synced via Instagram (Expired)" : "Synced via Instagram"}</span>
                        </span>
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-text-secondary pointer-events-none">
                        <UsersIcon className="w-4 h-4" />
                      </span>
                      <input
                        type="number"
                        name="followerCount"
                        min="0"
                        step="1"
                        value={formData.followerCount}
                        onChange={handleInputChange}
                        disabled={isInstagramLinked}
                        readOnly={isInstagramLinked}
                        placeholder="e.g. 125000"
                        className={`w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border focus:outline-none transition-colors ${
                          isInstagramLinked
                            ? "bg-slate-100 dark:bg-surface-muted/60 border-slate-200 dark:border-border-theme/60 text-text-secondary cursor-not-allowed select-none"
                            : "bg-white dark:bg-surface border-slate-300 dark:border-border-theme text-foreground focus:border-secondary focus:ring-1 focus:ring-secondary/40"
                        }`}
                      />
                    </div>
                    <p className="text-[11px] text-text-secondary">
                      {isInstagramLinked
                        ? "Verified and automatically synced from your connected Instagram account."
                        : "Total followers or subscribers across your channels (integer, min 0)."}
                    </p>
                  </div>

                  {/* Engagement Rate */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="block text-xs font-semibold text-foreground uppercase tracking-wider">
                        Engagement Rate (%)
                      </label>
                      {isInstagramLinked && (
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium shrink-0 ${
                            isInstagramExpired
                              ? "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20"
                              : "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                          }`}
                        >
                          <InstagramIcon className="w-3 h-3 shrink-0" />
                          <span>{isInstagramExpired ? "Synced via Instagram (Expired)" : "Synced via Instagram"}</span>
                        </span>
                      )}
                    </div>
                    <div className="relative flex items-center">
                      <span className="absolute left-3.5 text-text-secondary pointer-events-none font-bold text-xs">
                        %
                      </span>
                      <input
                        type="number"
                        name="engagementRate"
                        min="0"
                        step="0.01"
                        value={formData.engagementRate}
                        onChange={handleInputChange}
                        disabled={isInstagramLinked}
                        readOnly={isInstagramLinked}
                        placeholder="e.g. 4.8"
                        className={`w-full pl-10 pr-4 py-2.5 text-xs sm:text-sm rounded-xl border focus:outline-none transition-colors ${
                          isInstagramLinked
                            ? "bg-slate-100 dark:bg-surface-muted/60 border-slate-200 dark:border-border-theme/60 text-text-secondary cursor-not-allowed select-none"
                            : "bg-white dark:bg-surface border-slate-300 dark:border-border-theme text-foreground focus:border-secondary focus:ring-1 focus:ring-secondary/40"
                        }`}
                      />
                    </div>
                    <p className="text-[11px] text-text-secondary">
                      {isInstagramLinked
                        ? "Verified and automatically calculated from your recent Instagram posts."
                        : "Average engagement percentage based on your social channels."}
                    </p>
                  </div>
                </div>
              </div>

              {/* CARD 5: Public Profile Visibility */}
              <div className="bg-white dark:bg-[#131318] border border-slate-200/90 dark:border-[#22222e] rounded-2xl sm:rounded-3xl p-5 sm:p-7 shadow-xs">
                <div className="flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-surface-muted dark:bg-[#1f1f28] flex items-center justify-center text-black dark:text-white shrink-0">
                      <EyeIcon className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-base sm:text-lg text-slate-900 dark:text-foreground tracking-wide font-sans">
                        Public Profile Visibility
                      </h3>
                      <p className="text-xs text-text-secondary font-sans mt-0.5">
                        {formData.isPublic
                          ? "Your profile is discoverable by brands searching for creators on CreatorLink."
                          : "Your profile is hidden from public brand discovery and search results."}
                      </p>
                    </div>
                  </div>

                  {/* Toggle Switch */}
                  <button
                    type="button"
                    onClick={handleToggleVisibility}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${formData.isPublic ? "bg-black" : "bg-slate-300 dark:bg-neutral-700"
                      }`}
                    role="switch"
                    aria-checked={formData.isPublic}
                  >
                    <span
                      className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-lg ring-0 transition duration-200 ease-in-out ${formData.isPublic ? "translate-x-5" : "translate-x-0"
                        }`}
                    />
                  </button>
                </div>
              </div>

              {/* Bottom Action Buttons (Cancel & Save Changes) */}
              <div className="flex items-center justify-end gap-3 pt-2 font-sans">
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={isSubmitting || isUploadingImage}
                  className="px-6 py-2.5 rounded-xl border border-slate-300 dark:border-border-theme bg-white dark:bg-[#16161e] hover:bg-slate-50 dark:hover:bg-surface-muted text-slate-900 dark:text-white text-xs sm:text-sm font-semibold transition-all shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || isUploadingImage}
                  className="inline-flex items-center justify-center gap-1.5 px-8 py-2.5 rounded-xl bg-black hover:bg-neutral-900 text-white text-xs sm:text-sm font-semibold tracking-wide transition-all shadow-xs hover:shadow-md cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Saving...</span>
                    </span>
                  ) : (
                    <>
                      <CheckIcon className="w-4 h-4 text-white" />
                      <span>{profile ? "Save Changes" : "Save Profile"}</span>
                    </>
                  )}
                </button>
              </div>

            </form>
          )}

        </main>
      </div>

      {/* Facebook Multiple-Page Selection Modal */}
      <FacebookPageSelectionModal
        isOpen={fbSelectionModalOpen}
        onClose={handleCloseFacebookModal}
        pages={fbSelectablePages}
        selectedPageId={fbSelectedPageId}
        onSelectPage={(pageId) => {
          setFbSelectedPageId(pageId);
          setFbSelectionError(null);
        }}
        onConfirm={handleConfirmFacebookPageSelection}
        isLoading={isLoadingFbPages}
        isSubmitting={isSelectingFbPage}
        error={fbSelectionError}
      />

      {/* YouTube Multiple-Channel Selection Modal */}
      <YouTubeChannelSelectionModal
        isOpen={isYouTubeSelectionModalOpen}
        onClose={() => {
          setIsYouTubeSelectionModalOpen(false);
          setYoutubeFeedback({
            type: "warning",
            message: "YouTube channel selection was cancelled. Click 'Connect YouTube' to retry.",
          });
        }}
        onSuccess={(data) => {
          setIsYouTubeSelectionModalOpen(false);
          fetchConnectedYouTubeAccount();
          dispatch(getCreatorProfile());
          const count = Array.isArray(data?.channels) ? data.channels.length : 1;
          setYoutubeFeedback({
            type: "success",
            message: `${count} YouTube channel${count > 1 ? "s" : ""} connected successfully!`,
          });
        }}
      />

      {/* Instagram Multiple-Account Selection Modal (if Meta OAuth returns >1 IG account) */}
      {igSelectionOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
          role="dialog"
          aria-modal="true"
          aria-labelledby="instagram-account-selection-title"
          onClick={() => {
            if (!isSelectingIgAccount) {
              setIgSelectionOpen(false);
              setIgSelectionTicket(null);
              setIgSelectedAccountId("");
              setIgSelectableAccounts([]);
              setIgSelectionError(null);
            }
          }}
        >
          <div
            className="bg-surface border border-border-theme rounded-2xl sm:rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150 font-sans"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#fff0f4] dark:bg-[#2a171f] text-[#ff2d6c] flex items-center justify-center shrink-0">
                <InstagramIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 id="instagram-account-selection-title" className="text-base font-bold text-foreground">
                  Select Instagram Account
                </h3>
                <p className="text-xs text-text-secondary mt-0.5">
                  Multiple professional accounts were found. Choose which one to connect.
                </p>
              </div>
            </div>

            {igSelectionError && (
              <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-500 text-xs font-medium">
                {igSelectionError}
              </div>
            )}

            <div className="space-y-2 max-h-60 overflow-y-auto">
              {isLoadingIgAccounts ? (
                <div className="flex flex-col items-center justify-center py-8 text-text-secondary gap-2">
                  <span className="w-5 h-5 border-2 border-[#ff2d6c]/30 border-t-[#ff2d6c] rounded-full animate-spin" />
                  <p className="text-xs">Loading available Instagram accounts...</p>
                </div>
              ) : igSelectableAccounts.length === 0 ? (
                <div className="text-center py-6 text-xs text-text-secondary">
                  No accounts found. Please reconnect to try again.
                </div>
              ) : (
                igSelectableAccounts.map((acc) => {
                  const isSelected = igSelectedAccountId === acc.id;
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      disabled={isSelectingIgAccount}
                      onClick={() => {
                        setIgSelectedAccountId(acc.id);
                        setIgSelectionError(null);
                      }}
                      className={`w-full flex items-center justify-between p-3.5 rounded-2xl border text-left transition-all cursor-pointer ${
                        isSelected
                          ? "border-[#ff2d6c] bg-[#fff0f4]/60 dark:bg-[#2a171f]/50 shadow-2xs"
                          : "border-border-theme hover:border-[#ff2d6c]/40 bg-background/40"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                            isSelected ? "bg-[#ff2d6c] text-white" : "bg-surface-muted text-foreground"
                          }`}
                        >
                          @
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-foreground truncate">@{acc.username}</p>
                          <p className="text-[10px] text-text-secondary truncate">ID: {acc.id}</p>
                        </div>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? "border-[#ff2d6c] bg-[#ff2d6c] text-white" : "border-border-theme"
                        }`}
                      >
                        {isSelected && <CheckIcon className="w-3 h-3" />}
                      </div>
                    </button>
                  );
                })
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border-theme">
              <button
                type="button"
                disabled={isSelectingIgAccount}
                onClick={() => {
                  setIgSelectionOpen(false);
                  setIgSelectionTicket(null);
                  setIgSelectedAccountId("");
                  setIgSelectableAccounts([]);
                  setIgSelectionError(null);
                  setInstagramFeedback({
                    type: "warning",
                    message: "Instagram account selection was cancelled.",
                  });
                }}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-text-secondary hover:text-foreground cursor-pointer disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!igSelectedAccountId || isLoadingIgAccounts || isSelectingIgAccount}
                onClick={handleConfirmInstagramSelection}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#ff2d6c] hover:bg-[#e0144c] text-white text-xs font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isSelectingIgAccount ? "Connecting..." : "Connect Selected Account"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
