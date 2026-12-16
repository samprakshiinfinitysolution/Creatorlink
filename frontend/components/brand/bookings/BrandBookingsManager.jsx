"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useDispatch, useSelector } from "react-redux";
import BrandSidebar from "@/components/brand/dashboard/BrandSidebar";
import BrandHeader from "@/components/brand/dashboard/BrandHeader";
import BrandBookingDetailModal from "@/components/brand/bookings/BrandBookingDetailModal";
import { fetchBrandBookings, updateBookingFromSocket } from "@/redux/brand/bookings/bookings_slice";
import { socket, registerSocketConsumer, unregisterSocketConsumer } from "@/lib/socket";
import { formatCampaignPlatforms } from "@/lib/campaignPlatforms";

// =========================================================
// HELPER FORMATTERS & BADGES
// =========================================================
function formatCurrency(amount, currency = "INR") {
  if (amount === undefined || amount === null || isNaN(Number(amount))) return "₹0";
  const currCode = (currency || "INR").toUpperCase();
  if (currCode === "INR") {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 0,
    }).format(Number(amount));
  }
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currCode,
    maximumFractionDigits: 0,
  }).format(Number(amount));
}

function formatDate(dateStr) {
  if (!dateStr) return "N/A";
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getCreatorInitials(name) {
  if (!name || typeof name !== "string") return "C";
  const trimmed = name.trim();
  if (!trimmed) return "C";
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  return trimmed[0].toUpperCase();
}

function getCampaignInitials(title) {
  if (!title || typeof title !== "string") return "CP";
  const clean = title.trim();
  if (!clean) return "CP";
  const words = clean
    .split(/[\s\-_/]+/)
    .map((w) => w.replace(/^[^\p{L}\p{N}]+/u, ""))
    .filter(Boolean);
  if (words.length >= 2) {
    const first = words[0][0] || "";
    const second = words[1][0] || "";
    return (first + second).toUpperCase();
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2).toUpperCase();
  }
  if (words.length === 1 && words[0].length === 1) {
    return words[0].toUpperCase();
  }
  return "CP";
}

function getStatusBadge(status) {
  switch (status?.toLowerCase()) {
    case "pending":
      return {
        label: "Pending",
        color: "bg-amber-500/10 text-amber-500 border-amber-500/20",
      };
    case "accepted":
      return {
        label: "Accepted",
        color: "bg-emerald-500/10 text-emerald-500 border-emerald-500/20",
      };
    case "rejected":
      return {
        label: "Rejected",
        color: "bg-red-500/10 text-red-500 border-red-500/20",
      };
    case "cancelled":
      return {
        label: "Cancelled",
        color: "bg-gray-500/10 text-gray-500 border-gray-500/20",
      };
    case "in_progress":
      return {
        label: "In Progress",
        color: "bg-blue-500/10 text-blue-500 border-blue-500/20",
      };
    case "completed":
      return {
        label: "Completed",
        color: "bg-secondary/10 text-secondary border-secondary/20",
      };
    default:
      return {
        label: status ? status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()) : "Unknown",
        color: "bg-surface-muted text-text-secondary border-border-theme",
      };
  }
}

// =========================================================
// REUSABLE CAMPAIGN THUMBNAIL COMPONENT
// =========================================================
function CampaignThumbnail({ campaign, title, className = "w-8 h-8 rounded-lg text-[11px]" }) {
  const [imageError, setImageError] = useState(false);
  const imageUrl = !imageError
    ? campaign?.coverImage || campaign?.image || campaign?.thumbnail || ""
    : "";
  const displayTitle = campaign?.title || title || "Campaign";
  const initials = getCampaignInitials(displayTitle);

  useEffect(() => {
    setImageError(false);
  }, [campaign?.coverImage, campaign?.image, campaign?.thumbnail]);

  if (imageUrl) {
    return (
      <div className={`relative overflow-hidden shrink-0 border border-border-theme bg-neutral-100 dark:bg-surface-muted ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imageUrl}
          alt={displayTitle}
          className="w-full h-full object-cover object-center"
          loading="lazy"
          onError={() => setImageError(true)}
        />
      </div>
    );
  }

  return (
    <div
      className={`border border-border-theme bg-neutral-100 text-neutral-800 dark:bg-surface-muted dark:text-neutral-200 flex items-center justify-center font-sans font-bold shrink-0 select-none shadow-2xs ${className}`}
      title={displayTitle}
    >
      {initials}
    </div>
  );
}

// =========================================================
// SVG ICONS
// =========================================================
function WorkspaceIcon({ className = "w-5 h-5" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
    </svg>
  );
}

function BookingsIcon({ className = "w-6 h-6" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
    </svg>
  );
}

function EyeIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.573 16.49 16.638 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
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

// Status filter options config
const STATUS_OPTIONS = [
  { value: "", label: "All Statuses" },
  { value: "pending", label: "Pending" },
  { value: "accepted", label: "Accepted" },
  { value: "rejected", label: "Rejected" },
  { value: "cancelled", label: "Cancelled" },
  { value: "in_progress", label: "In Progress" },
  { value: "completed", label: "Completed" },
];

// =========================================================
// MAIN COMPONENT
// =========================================================
export default function BrandBookingsManager() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);

  // Detail Modal State
  const [selectedBookingId, setSelectedBookingId] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [failedCreatorAvatars, setFailedCreatorAvatars] = useState({});

  const dispatch = useDispatch();

  const { bookings: rawBookings, pagination, loading, error } = useSelector(
    (state) => state.brandBookings || {}
  );
  const { user } = useSelector(
    (state) => state.auth || {}
  );
  const bookings = Array.isArray(rawBookings) ? rawBookings : [];

  // Helper to fetch bookings with current or overridden params
  const fetchBookingsList = useCallback(
    (overrides = {}) => {
      const targetPage = overrides.page !== undefined ? overrides.page : page;
      const targetStatus = overrides.status !== undefined ? overrides.status : statusFilter;

      const params = {
        page: targetPage,
        limit: 10,
      };

      if (targetStatus) {
        params.status = targetStatus;
      }

      dispatch(fetchBrandBookings(params));
    },
    [dispatch, page, statusFilter]
  );

  // Real-time synchronization for creator applications, proposal acceptances, and booking status updates
  useEffect(() => {
    const brandId = user?._id || user?.id;
    if (!brandId) return;

    const consumerId = "brand_bookings_manager_consumer";
    registerSocketConsumer(consumerId, brandId);

    const handleRealtimeBookingNotification = (notification) => {
      if (!notification) return;
      if (
        notification.entityType === "booking" ||
        (typeof notification.type === "string" && notification.type.startsWith("booking:"))
      ) {
        // Self-echo guard: If this action was triggered by the current user, ignore it.
        const senderId = notification.sender?._id || notification.sender;
        if (senderId && String(senderId) === String(brandId)) {
          return;
        }

        const bookingId = notification.entityId || notification.bookingId || notification.metadata?.bookingId;

        // If it's a status transition on an existing booking, update it in-place in Redux
        if (notification.type === "booking:accepted" && bookingId) {
          dispatch(updateBookingFromSocket({ _id: bookingId, status: "accepted" }));
        } else if (notification.type === "booking:rejected" && bookingId) {
          dispatch(updateBookingFromSocket({ _id: bookingId, status: "rejected" }));
        } else if (notification.type === "booking:cancelled" && bookingId) {
          dispatch(updateBookingFromSocket({ _id: bookingId, status: "cancelled" }));
        } else {
          // If a new booking application came in (e.g. booking:application_received or unknown type), fetch list
          fetchBookingsList();
        }
      }
    };

    socket.on("notification:new", handleRealtimeBookingNotification);

    return () => {
      unregisterSocketConsumer(consumerId);
      socket.off("notification:new", handleRealtimeBookingNotification);
    };
  }, [user, fetchBookingsList]);

  // Initial fetch on mount
  useEffect(() => {
    dispatch(fetchBrandBookings({ page: 1, limit: 10 }));
  }, [dispatch]);

  // Handlers
  const handleStatusFilterChange = (e) => {
    const val = e.target.value;
    setStatusFilter(val);
    setPage(1);
    fetchBookingsList({ status: val, page: 1 });
  };

  const handleRetry = () => {
    fetchBookingsList();
  };

  const handlePageChange = (newPage) => {
    const totalPagesCount = pagination?.pages || pagination?.totalPages || 1;
    if (newPage < 1 || newPage > totalPagesCount) return;
    setPage(newPage);
    fetchBookingsList({ page: newPage });
  };

  const currentPage = pagination?.page || page;
  const totalPages = pagination?.pages || pagination?.totalPages || 1;
  const totalItems = pagination?.total ?? pagination?.totalItems ?? bookings.length;
  const hasPrevPage = currentPage > 1;
  const hasNextPage = currentPage < totalPages;

  // Dynamic empty state message based on selected filter
  const getEmptyStateMessage = () => {
    switch (statusFilter) {
      case "pending":
        return "No pending booking requests.";
      case "accepted":
        return "No accepted bookings.";
      case "rejected":
        return "No rejected bookings.";
      case "cancelled":
        return "No cancelled bookings.";
      case "in_progress":
        return "No in-progress bookings.";
      case "completed":
        return "No completed bookings.";
      default:
        return "No booking requests found.";
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col font-sans">
      {/* Sidebar Component */}
      <BrandSidebar mobileOpen={mobileOpen} setMobileOpen={setMobileOpen} />

      {/* Main Content Area Offset by Desktop Sidebar */}
      <div className="flex-1 lg:ml-64 flex flex-col min-w-0">
        {/* Header Bar Component */}
        <BrandHeader setMobileOpen={setMobileOpen} />

        {/* Bookings Main Container */}
        <main className="flex-1 px-3 sm:px-5 lg:px-6 py-5 sm:py-6 space-y-5 sm:space-y-6 max-w-[1536px] w-full mx-auto min-w-0">

          {/* Page Header */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <div className="mb-2">
                <span className="font-bold text-[11px] tracking-wider uppercase text-[#ff2d6c] dark:text-[#ff4f87] font-sans">
                  BRAND WORKSPACE
                </span>
              </div>
              <h1 className="font-serif font-medium text-2xl sm:text-3xl text-foreground tracking-tight">
                Bookings And Applications
              </h1>
              <p className="text-xs sm:text-sm text-text-secondary mt-1">
                View and manage creator applications and booking requests for your campaigns.
              </p>
            </div>
          </div>

          {/* Filter Toolbar */}
          <div className="bg-surface border border-border-theme rounded-2xl p-4 shadow-xs flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 min-w-0 w-full">
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-text-secondary uppercase tracking-wider shrink-0">
                Filter by Status:
              </span>
              <select
                value={statusFilter}
                onChange={handleStatusFilterChange}
                className="bg-surface-muted/60 border border-border-theme text-foreground text-xs sm:text-sm rounded-xl px-3.5 py-2 focus:outline-none focus:border-secondary transition-colors cursor-pointer shrink-0"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Quick Status Pill Bar for Desktop */}
            <div className="hidden md:flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
              {STATUS_OPTIONS.map((opt) => {
                const isActive = statusFilter === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setStatusFilter(opt.value);
                      setPage(1);
                      fetchBookingsList({ status: opt.value, page: 1 });
                    }}
                    className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer shrink-0 ${isActive
                      ? "bg-[#252525] text-white font-semibold shadow-xs"
                      : "bg-surface-muted/60 text-text-secondary hover:text-foreground hover:bg-surface-muted"
                      }`}
                  >

                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Error Banner */}
          {error && (
            <div className="bg-red-500/10 border border-red-500/20 text-red-500 rounded-2xl p-4 text-xs font-sans flex items-center justify-between gap-4">
              <span>{typeof error === "string" ? error : "Failed to load bookings. Please try again."}</span>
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

          {/* Main Booking List Container */}
          <div className="bg-surface border border-border-theme rounded-2xl shadow-xs overflow-hidden min-w-0">

            {/* Loading Skeleton State */}
            {loading && rawBookings.length === 0 && (
              <div className="p-6 space-y-4">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="h-16 bg-surface-muted rounded-xl animate-pulse w-full" />
                ))}
              </div>
            )}

            {/* Empty State */}
            {(!loading || rawBookings.length > 0) && !error && bookings.length === 0 && (
              <div className="text-center py-16 px-4 border-dashed border-border-theme space-y-3">
                <div className="w-12 h-12 mx-auto rounded-full bg-secondary/8 text-[#252525] dark:text-white flex items-center justify-center">
                  <BookingsIcon />
                </div>
                <h3 className="font-serif font-medium text-lg text-foreground">
                  {getEmptyStateMessage()}
                </h3>
                <p className="text-xs text-text-secondary max-w-sm mx-auto">
                  {statusFilter
                    ? "Try switching to another status filter or clearing filters to see all booking requests."
                    : "When creators apply to your campaigns or bookings are initiated, they will appear here."}
                </p>
              </div>
            )}

            {/* Booking List Table (Desktop / Tablet / Mobile Responsive) */}
            {(!loading || rawBookings.length > 0) && !error && bookings.length > 0 && (
              <div className="overflow-x-auto custom-scrollbar">
                <table className="w-full text-left text-xs border-collapse min-w-[950px]">
                  <thead>
                    <tr className="border-b border-border-theme bg-surface-muted/40 text-text-secondary uppercase tracking-wider text-[10px] font-semibold">
                      <th className="py-3.5 px-5">Creator</th>
                      <th className="py-3.5 px-4">Campaign Title</th>
                      <th className="py-3.5 px-4">Category & Platform</th>
                      <th className="py-3.5 px-4">Service</th>
                      <th className="py-3.5 px-4">Agreed Price</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Created Date</th>
                      <th className="py-3.5 px-5 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-theme">
                    {bookings.map((booking, index) => {
                      const creatorName =
                        booking.creator?.name ||
                        booking.creator?.displayName ||
                        booking.creator?.user?.name ||
                        booking.creator?.email ||
                        "Creator";

                      const creatorEmail =
                        booking.creator?.email ||
                        booking.creator?.user?.email ||
                        "N/A";

                      const bookingId = String(booking._id || booking.id || index);
                      const rawPhoto =
                        booking.creator?.profileImage ||
                        booking.creator?.avatar ||
                        booking.creator?.image ||
                        null;
                      const creatorPhoto =
                        typeof rawPhoto === "string" && rawPhoto.trim() ? rawPhoto.trim() : null;
                      const showCreatorPhoto = Boolean(creatorPhoto) && !failedCreatorAvatars[bookingId];
                      const creatorInitials = getCreatorInitials(creatorName);

                      const campaignTitle = booking.campaign?.title || "Campaign";
                      const campaignCategory = booking.campaign?.category || "N/A";
                      const platform = formatCampaignPlatforms(
                        booking.campaign?.platform ||
                          booking.service?.platform ||
                          booking.platform,
                        "N/A"
                      );

                      const serviceTitle =
                        booking.service?.title || booking.serviceTitle || "Selected Service";

                      const agreedPrice = booking.agreedPrice;
                      const currency = booking.currency || "INR";
                      const badge = getStatusBadge(booking.status);

                      return (
                        <tr
                          key={booking._id || booking.id}
                          className="hover:bg-surface-muted/30 transition-colors"
                        >
                          {/* Creator Column */}
                          <td className="py-4 px-5">
                            <div className="flex items-center gap-3 min-w-0">
                              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-neutral-900 text-white dark:bg-neutral-100 dark:text-neutral-900 flex items-center justify-center font-sans font-semibold text-xs sm:text-sm shrink-0 shadow-2xs overflow-hidden">
                                {showCreatorPhoto ? (
                                  <img
                                    src={creatorPhoto}
                                    alt={creatorName}
                                    className="w-full h-full object-cover object-center"
                                    onError={() =>
                                      setFailedCreatorAvatars((prev) => ({
                                        ...prev,
                                        [bookingId]: true,
                                      }))
                                    }
                                  />
                                ) : (
                                  creatorInitials
                                )}
                              </div>
                              <div className="min-w-0 flex-1">
                                <div className="font-semibold text-foreground text-sm font-sans break-words leading-tight">
                                  {creatorName}
                                </div>
                                <div className="text-[11px] text-text-secondary mt-0.5 break-all leading-normal">
                                  {creatorEmail}
                                </div>
                              </div>
                            </div>
                          </td>

                          {/* Campaign Title Column */}
                          <td className="py-4 px-4 min-w-[220px]">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CampaignThumbnail
                                campaign={booking.campaign}
                                title={campaignTitle}
                                className="w-8 h-8 rounded-lg text-[11px]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="font-medium text-foreground text-xs sm:text-sm font-sans break-words leading-snug">
                                  {campaignTitle}
                                </div>
                                {booking.campaign?.deadline && (
                                  <div className="text-[10px] text-text-secondary mt-0.5 whitespace-nowrap">
                                    Deadline: {formatDate(booking.campaign.deadline)}
                                  </div>
                                )}
                              </div>
                            </div>
                          </td>

                          {/* Category & Platform Column */}
                          <td className="py-4 px-4 text-text-secondary font-medium">
                            <div className="text-foreground font-medium">{campaignCategory}</div>
                            <div className="text-[11px] text-text-secondary capitalize mt-0.5">
                              {platform}
                            </div>
                          </td>

                          {/* Service Title Column */}
                          <td className="py-4 px-4 text-text-secondary font-medium">
                            {serviceTitle}
                          </td>

                          {/* Agreed Price Column */}
                          <td className="py-4 px-4 font-semibold text-foreground">
                            {formatCurrency(agreedPrice, currency)}
                          </td>

                          {/* Status Badge Column */}
                          <td className="py-4 px-4">
                            <span
                              className={`inline-block px-2.5 py-1 rounded-full text-[10px] font-bold border ${badge.color}`}
                            >
                              {badge.label}
                            </span>
                          </td>

                          {/* Created Date Column */}
                          <td className="py-4 px-4 text-text-secondary font-medium">
                            {formatDate(booking.createdAt)}
                          </td>

                          {/* View Details Action Button */}
                          <td className="py-4 px-5 text-right">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedBookingId(booking._id || booking.id);
                                setIsModalOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-border-theme bg-surface hover:bg-surface-muted text-text-secondary hover:text-foreground text-xs font-semibold transition-colors cursor-pointer"
                              title="View Booking Details"
                            >
                              <EyeIcon />
                              <span>View Details</span>
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination Controls */}
            {(!loading || rawBookings.length > 0) && !error && bookings.length > 0 && (
              <div className="border-t border-border-theme px-5 py-4 flex flex-col sm:flex-row items-center justify-between gap-4">
                <span className="text-xs text-text-secondary">
                  Showing page <span className="font-semibold text-foreground">{currentPage}</span> of{" "}
                  <span className="font-semibold text-foreground">{totalPages}</span> ({totalItems} total bookings)
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage - 1)}
                    disabled={!hasPrevPage}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border-theme bg-surface text-xs font-medium text-foreground hover:bg-surface-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ChevronLeftIcon />
                    <span>Previous</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePageChange(currentPage + 1)}
                    disabled={!hasNextPage}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-border-theme bg-surface text-xs font-medium text-foreground hover:bg-surface-muted transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <span>Next</span>
                    <ChevronRightIcon />
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Brand Booking Detail Modal */}
      <BrandBookingDetailModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        bookingId={selectedBookingId}
        booking={bookings.find((b) => (b._id || b.id) === selectedBookingId)}
      />
    </div>
  );
}
