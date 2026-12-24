"use client";

import React, { useEffect, useRef, useState } from "react";
import { Info, X } from "lucide-react";

export default function ImageSizeGuide({
  resolution = "1200 × 800 px",
  aspectRatio = "3:2 Landscape",
  formats = "WebP / PNG / JPG",
  maxSize = "5 MB",
  tip = "Use a high-resolution image for crisp rendering.",
}) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  return (
    <div ref={wrapRef} className="relative inline-flex items-center shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        title="Image Size Guide"
        className="w-6 h-6 rounded-full border border-gray-300 dark:border-white/20 bg-white dark:bg-surface text-gray-500 hover:text-[#ff4f87] hover:border-[#ff4f87] flex items-center justify-center transition-colors cursor-pointer"
      >
        <Info className="w-3.5 h-3.5" />
      </button>

      {open && (
        <div className="absolute right-0 bottom-8 z-50 w-64 max-w-[calc(100vw-2rem)] rounded-xl border border-gray-200 dark:border-border-theme bg-white dark:bg-[#14141c] p-3.5 shadow-xl text-left">
          <div className="flex items-center justify-between border-b border-gray-100 dark:border-white/10 pb-2 mb-2.5">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#ff4f87]">
              <Info className="w-3 h-3" />
              IMAGE SIZE GUIDE
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-gray-400 hover:text-gray-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5 text-[11px]">
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Resolution</span>
              <span className="font-semibold text-gray-900 dark:text-foreground">{resolution}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Aspect Ratio</span>
              <span className="font-semibold text-gray-900 dark:text-foreground">{aspectRatio}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Formats</span>
              <span className="font-semibold text-gray-900 dark:text-foreground">{formats}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-gray-500">Max File Size</span>
              <span className="font-semibold text-gray-900 dark:text-foreground">{maxSize}</span>
            </div>
          </div>

          <p className="mt-2.5 pt-2 border-t border-gray-100 dark:border-white/10 text-[10px] text-gray-500 leading-relaxed">
            {tip}
          </p>
        </div>
      )}
    </div>
  );
}
