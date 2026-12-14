"use client";

import React from "react";
import Link from "next/link";

function SparklesIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
    </svg>
  );
}

function XMarkIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

function ExclamationTriangleIcon({ className = "w-4 h-4" }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.75}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z" />
    </svg>
  );
}

export default function CreditConfirmationModal({
  isOpen,
  onClose,
  onConfirm,
  title = "Confirm Credit Usage",
  actionName = "this action",
  description,
  creditCost = 1,
  availableCredits = 0,
  isSubmitting = false,
  error = null,
  upgradeHref = "/brand/subscription/plans",
}) {
  if (!isOpen) return null;

  const hasEnoughCredits = Number(availableCredits) >= Number(creditCost);
  const remainingCredits = Math.max(0, Number(availableCredits) - Number(creditCost));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="credit-confirm-title"
        className="w-full max-w-md rounded-2xl bg-white dark:bg-[#18181b] border border-gray-200 dark:border-zinc-800 shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-[#FF2D6C]/10 text-[#FF2D6C] flex items-center justify-center">
              <SparklesIcon className="w-4 h-4" />
            </div>
            <h3 id="credit-confirm-title" className="text-base font-bold text-gray-900 dark:text-white">
              {title}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="p-1.5 rounded-lg text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-50"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <p className="text-sm text-gray-600 dark:text-gray-300">
            {description || (
              <>
                You are about to perform: <span className="font-semibold text-gray-900 dark:text-white">{actionName}</span>
              </>
            )}
          </p>

          <div className="rounded-xl bg-gray-50 dark:bg-zinc-900/80 border border-gray-200/80 dark:border-zinc-800 p-3.5 space-y-2 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-gray-400">Credit required</span>
              <span className="font-bold text-[#FF2D6C]">
                {creditCost} {creditCost === 1 ? "credit" : "credits"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-gray-500 dark:text-gray-400">Available credits</span>
              <span className="font-semibold text-gray-900 dark:text-white">{availableCredits}</span>
            </div>
            <div className="pt-2 border-t border-gray-200/70 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-gray-500 dark:text-gray-400">Remaining after action</span>
              <span className={`font-bold ${hasEnoughCredits ? "text-emerald-600 dark:text-emerald-400" : "text-red-600"}`}>
                {hasEnoughCredits ? remainingCredits : 0}
              </span>
            </div>
          </div>

          {!hasEnoughCredits && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 flex items-start gap-2.5 text-xs text-red-700 dark:text-red-300">
              <ExclamationTriangleIcon className="w-4 h-4 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-semibold">Insufficient credits</p>
                <p>You do not have enough credits to complete this action. Please upgrade or renew your plan.</p>
                <Link
                  href={upgradeHref}
                  className="inline-block font-bold text-[#FF2D6C] hover:underline pt-0.5"
                >
                  View Membership Plans →
                </Link>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 bg-gray-50 dark:bg-zinc-900/60 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-gray-700 dark:text-gray-300 bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 hover:bg-gray-50 dark:hover:bg-zinc-700 transition-colors cursor-pointer disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting || !hasEnoughCredits}
            className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#FF2D6C] hover:bg-[#e6245e] transition-colors shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSubmitting ? "Processing..." : "Continue"}
          </button>
        </div>
      </div>
    </div>
  );
}
