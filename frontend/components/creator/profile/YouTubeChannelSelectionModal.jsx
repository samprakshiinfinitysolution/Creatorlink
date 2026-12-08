/* eslint-disable @next/next/no-img-element */
"use client";

import React, { useEffect, useState } from "react";
import axiosInstance from "@/lib/axios";

function YouTubeIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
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

function getChannelInitials(name) {
  if (!name || typeof name !== "string") return "YT";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "YT";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatCount(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return null;
  return value.toLocaleString();
}

/**
 * Modal for selecting one or more YouTube channels when Google OAuth discovers multiple channels.
 * Relies on the HttpOnly yt_selection_ticket cookie sent automatically via axiosInstance (withCredentials: true).
 */
export default function YouTubeChannelSelectionModal({
  isOpen,
  onClose,
  onSuccess,
}) {
  const [channels, setChannels] = useState([]);
  const [selectedChannelIds, setSelectedChannelIds] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [failedImages, setFailedImages] = useState({});

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const loadPendingChannels = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const res = await axiosInstance.post("/creator/youtube/pending-channels");
        if (cancelled) return;
        const list = Array.isArray(res?.data?.data?.channels) ? res.data.data.channels : [];
        setFailedImages({});
        setChannels(list);
        setSelectedChannelIds(list.map((c) => c.channelId).filter(Boolean));
      } catch (err) {
        if (cancelled) return;
        setFailedImages({});
        setError(
          err?.response?.data?.message ||
            "Unable to load pending YouTube channels. Please reconnect your YouTube account."
        );
        setChannels([]);
        setSelectedChannelIds([]);
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    };

    loadPendingChannels();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === "Escape" && !isSubmitting) {
        onClose?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const toggleChannel = (channelId) => {
    if (isSubmitting) return;
    setSelectedChannelIds((prev) =>
      prev.includes(channelId) ? prev.filter((id) => id !== channelId) : [...prev, channelId]
    );
  };

  const allSelected = channels.length > 0 && selectedChannelIds.length === channels.length;

  const handleToggleSelectAll = () => {
    if (isSubmitting || channels.length === 0) return;
    if (allSelected) {
      setSelectedChannelIds([]);
    } else {
      setSelectedChannelIds(channels.map((c) => c.channelId).filter(Boolean));
    }
  };

  const handleConfirm = async () => {
    if (selectedChannelIds.length === 0 || isSubmitting) return;
    setIsSubmitting(true);
    setError(null);
    try {
      const res = await axiosInstance.post("/creator/youtube/select-channels", {
        selectedChannelIds,
      });
      onSuccess?.(res?.data?.data);
    } catch (err) {
      setError(
        err?.response?.data?.message ||
          "Failed to connect selected YouTube channels. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="youtube-channel-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) {
          onClose?.();
        }
      }}
    >
      <div className="w-full max-w-lg rounded-2xl bg-white shadow-2xl border border-gray-100 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
              <YouTubeIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 id="youtube-channel-modal-title" className="text-base font-semibold text-gray-900">
                Select YouTube Channels
              </h2>
              <p className="text-xs text-gray-500">
                Choose the YouTube channels you want to connect to CreatorLink
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => !isSubmitting && onClose?.()}
            disabled={isSubmitting}
            className="rounded-lg p-1.5 text-gray-400 hover:bg-gray-100 hover:text-gray-600 disabled:opacity-50"
            aria-label="Close modal"
          >
            <CloseIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-4 max-h-[60vh] overflow-y-auto space-y-3">
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-700">
              <AlertCircleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-10 text-gray-500 gap-2">
              <SpinnerIcon className="w-6 h-6 text-red-600" />
              <span className="text-sm">Loading your YouTube channels...</span>
            </div>
          ) : channels.length === 0 ? (
            <div className="py-8 text-center text-sm text-gray-500">
              No pending YouTube channels were found. Please close and try connecting again.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between pb-1">
                <span className="text-xs font-medium text-gray-500">
                  {selectedChannelIds.length} of {channels.length} selected
                </span>
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  disabled={isSubmitting}
                  className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50"
                >
                  {allSelected ? "Deselect All" : "Select All"}
                </button>
              </div>

              <div className="space-y-2.5">
                {channels.map((ch) => {
                  const isSelected = selectedChannelIds.includes(ch.channelId);
                  const subscribers = formatCount(ch.subscriberCount);
                  const videos = formatCount(ch.videoCount);
                  const views = formatCount(ch.viewCount);
                  const showImg = ch.profilePictureUrl && !failedImages[ch.channelId];

                  return (
                    <button
                      key={ch.channelId}
                      type="button"
                      onClick={() => toggleChannel(ch.channelId)}
                      disabled={isSubmitting}
                      className={`w-full text-left flex items-center gap-3.5 rounded-xl border p-3.5 transition-all ${
                        isSelected
                          ? "border-red-500 bg-red-50/40 ring-1 ring-red-500/20"
                          : "border-gray-200 hover:border-gray-300 bg-white"
                      } disabled:opacity-60`}
                    >
                      {showImg ? (
                        <img
                          src={ch.profilePictureUrl}
                          alt={ch.channelTitle || "YouTube Channel"}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [ch.channelId]: true }))
                          }
                          className="h-11 w-11 rounded-full object-cover border border-gray-200 shrink-0"
                        />
                      ) : (
                        <div className="h-11 w-11 rounded-full bg-red-100 text-red-700 font-semibold text-xs flex items-center justify-center shrink-0">
                          {getChannelInitials(ch.channelTitle)}
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-gray-900 break-words">
                            {ch.channelTitle}
                          </span>
                          {ch.customUrl && (
                            <span className="text-xs text-gray-500">{ch.customUrl}</span>
                          )}
                        </div>
                        <p className="text-xs text-gray-500 break-all mt-0.5">
                          ID: {ch.channelId}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mt-1.5 text-xs text-gray-600">
                          {subscribers !== null && <span>{subscribers} subscribers</span>}
                          {videos !== null && <span>{videos} videos</span>}
                          {views !== null && <span>{views} views</span>}
                        </div>
                      </div>

                      <div
                        className={`h-5 w-5 rounded-md border flex items-center justify-center shrink-0 ${
                          isSelected
                            ? "border-red-600 bg-red-600 text-white"
                            : "border-gray-300 bg-white"
                        }`}
                      >
                        {isSelected && <CheckIcon className="w-3.5 h-3.5" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-gray-100 bg-gray-50/60">
          <button
            type="button"
            onClick={() => !isSubmitting && onClose?.()}
            disabled={isSubmitting}
            className="rounded-xl border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={isLoading || isSubmitting || selectedChannelIds.length === 0}
            className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting && <SpinnerIcon className="w-4 h-4" />}
            <span>
              {isSubmitting
                ? "Connecting..."
                : `Connect ${selectedChannelIds.length > 0 ? `(${selectedChannelIds.length})` : "Selected"}`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
