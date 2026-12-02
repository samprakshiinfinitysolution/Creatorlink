/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";

function FacebookIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
    </svg>
  );
}

function CloseIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function CheckIcon({ className = "w-3 h-3" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
    </svg>
  );
}

function AlertCircleIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2} aria-hidden="true">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" />
    </svg>
  );
}

function SpinnerIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={`${className} animate-spin`} fill="none" viewBox="0 0 24 24" aria-hidden="true">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path
        className="opacity-75"
        fill="currentColor"
        d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
      />
    </svg>
  );
}

function getPageInitials(name) {
  if (!name || typeof name !== "string") return "FB";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "FB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatCount(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return value.toLocaleString();
}

/**
 * Modal for selecting a Facebook Page when Meta OAuth discovers multiple managed Pages.
 */
export default function FacebookPageSelectionModal({
  isOpen,
  onClose,
  pages = [],
  selectedPageId = "",
  onSelectPage,
  onConfirm,
  isLoading = false,
  isSubmitting = false,
  error = null,
}) {
  const [failedImages, setFailedImages] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleBackdropClick = () => {
    if (!isSubmitting) {
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby="facebook-page-selection-title"
      onClick={handleBackdropClick}
    >
      <div
        className="relative w-full max-w-lg bg-surface border border-border-theme rounded-2xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150 font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 px-5 sm:px-6 py-4 sm:py-5 border-b border-border-theme shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/40 text-[#1877F2] flex items-center justify-center shrink-0 border border-blue-200/70 dark:border-blue-800/40">
              <FacebookIcon className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3
                id="facebook-page-selection-title"
                className="text-base sm:text-lg font-bold text-foreground tracking-tight"
              >
                Select Facebook Page
              </h3>
              <p className="text-xs text-text-secondary mt-0.5">
                Multiple managed Pages were found. Choose which Page to connect.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-text-secondary hover:text-foreground hover:bg-surface-muted transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-5 sm:px-6 py-4 space-y-3 overflow-y-auto flex-1 min-h-0">
          {error && (
            <div className="flex items-start gap-2.5 p-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-600 dark:text-red-400 text-xs">
              <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="leading-relaxed font-medium">{error}</span>
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-10 text-text-secondary gap-2.5">
              <SpinnerIcon className="w-6 h-6 text-[#1877F2]" />
              <p className="text-xs font-medium">Loading eligible Facebook Pages...</p>
            </div>
          ) : !Array.isArray(pages) || pages.length === 0 ? (
            <div className="text-center py-8 text-xs text-text-secondary">
              No eligible Facebook Pages were found in this session. Please try connecting again.
            </div>
          ) : (
            <div className="space-y-2.5">
              {pages.map((page) => {
                const isSelected = selectedPageId === page.id;
                const imgUrl = !failedImages[page.id] ? page.profilePictureUrl : "";
                const followersLabel = formatCount(page.followersCount);
                const likesLabel = formatCount(page.fanCount);

                return (
                  <button
                    key={page.id}
                    type="button"
                    disabled={isSubmitting}
                    onClick={() => onSelectPage(page.id)}
                    className={`w-full flex items-center justify-between gap-3 p-3.5 rounded-2xl border text-left transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                      isSelected
                        ? "border-[#1877F2] bg-blue-50/60 dark:bg-blue-950/20 shadow-xs ring-1 ring-[#1877F2]/20"
                        : "border-border-theme hover:border-blue-300 dark:hover:border-blue-800/60 bg-background/40 hover:bg-surface-muted/50"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      {imgUrl ? (
                        <img
                          src={imgUrl}
                          alt={page.name || "Facebook Page"}
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [page.id]: true }))
                          }
                          className="w-11 h-11 rounded-xl object-cover shrink-0 border border-border-theme bg-surface-muted"
                        />
                      ) : (
                        <div
                          className={`w-11 h-11 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 border ${
                            isSelected
                              ? "bg-[#1877F2] text-white border-[#1877F2]"
                              : "bg-surface-muted text-foreground border-border-theme"
                          }`}
                        >
                          {getPageInitials(page.name)}
                        </div>
                      )}

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs sm:text-sm font-bold text-foreground truncate">
                            {page.name || "Unnamed Facebook Page"}
                          </p>
                          {page.category && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-surface-muted text-text-secondary border border-border-theme truncate max-w-[160px]">
                              {page.category}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-text-secondary">
                          {page.username && <span>@{page.username}</span>}
                          {followersLabel !== null && (
                            <span>
                              <strong className="text-foreground font-semibold">{followersLabel}</strong> Followers
                            </span>
                          )}
                          {likesLabel !== null && (
                            <span>
                              <strong className="text-foreground font-semibold">{likesLabel}</strong> Page Likes
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? "border-[#1877F2] bg-[#1877F2] text-white"
                          : "border-neutral-300 dark:border-neutral-700"
                      }`}
                    >
                      {isSelected && <CheckIcon />}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-5 sm:px-6 py-4 border-t border-border-theme bg-surface-muted/30 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl border border-border-theme bg-surface hover:bg-surface-muted text-xs font-semibold text-text-secondary hover:text-foreground transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={!selectedPageId || isLoading || isSubmitting}
            className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl bg-[#1877F2] hover:bg-[#1465d1] text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? (
              <>
                <SpinnerIcon className="w-3.5 h-3.5 text-white" />
                <span>Connecting...</span>
              </>
            ) : (
              <span>Connect Selected Page</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
