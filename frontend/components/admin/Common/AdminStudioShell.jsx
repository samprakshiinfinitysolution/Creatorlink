"use client";

import React, { useEffect, useRef, useState } from "react";
import { RotateCw, ExternalLink, Columns2, Rows2, Maximize2, Minimize2 } from "lucide-react";

export default function AdminStudioShell({
  title,
  subtitle,
  status = "draft",
  isDirty = false,
  saving = false,
  loading = false,
  onSaveDraft,
  onPublish,
  publicHref,
  onReload,
  editorPanel,
  previewPanel,
  children,
}) {
  const [studioMode, setStudioMode] = useState("default"); // "default" | "split-studio" | "editor-max"
  const [leftPercent, setLeftPercent] = useState(38);
  const [topPercent, setTopPercent] = useState(50);
  const draggingRef = useRef(null); // "col" | "row" | null
  const containerRef = useRef(null);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && studioMode !== "default") {
        setStudioMode("default");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [studioMode]);

  useEffect(() => {
    const onMouseMove = (e) => {
      if (!draggingRef.current || !containerRef.current) return;
      const rect = containerRef.current.getBoundingClientRect();
      if (draggingRef.current === "col") {
        const pct = ((e.clientX - rect.left) / rect.width) * 100;
        setLeftPercent(Math.min(70, Math.max(25, pct)));
      } else if (draggingRef.current === "row") {
        const pct = ((e.clientY - rect.top) / rect.height) * 100;
        setTopPercent(Math.min(75, Math.max(25, pct)));
      }
    };
    const onMouseUp = () => {
      draggingRef.current = null;
    };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  const isFullscreen = studioMode === "editor-max" || studioMode === "split-studio";

  return (
    <div
      className={
        isFullscreen
          ? "fixed inset-x-0 bottom-0 top-16 z-40 flex flex-col overflow-y-auto bg-[#FFF8FA] dark:bg-[#09090b] p-3 sm:p-5 gap-3"
          : "flex flex-col min-h-[calc(100vh-110px)] lg:h-[calc(100vh-110px)] lg:overflow-hidden gap-3 sm:gap-4"
      }
    >
      {/* Fixed Top Studio Toolbar */}
      <div className="shrink-0 bg-white dark:bg-surface border border-gray-200 dark:border-border-theme rounded-2xl p-3.5 sm:p-4 flex flex-wrap items-center justify-between gap-3 shadow-xs">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-lg sm:text-xl font-serif font-semibold text-gray-900 dark:text-foreground">
              {title}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                status === "published"
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-amber-100 text-amber-700"
              }`}
            >
              {status}
            </span>
            {isDirty && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-amber-600">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                Unsaved
              </span>
            )}
          </div>
          {subtitle && (
            <p className="text-xs text-gray-500 dark:text-text-secondary mt-0.5">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden lg:inline-flex items-center rounded-xl border border-gray-200 dark:border-border-theme p-0.5 text-[11px] font-semibold">
            {[
              { id: "default", label: "Split", Icon: Columns2 },
              { id: "split-studio", label: "Stacked", Icon: Rows2 },
              {
                id: "editor-max",
                label: studioMode === "editor-max" ? "Exit" : "Maximize",
                Icon: studioMode === "editor-max" ? Minimize2 : Maximize2,
              },
            ].map(({ id, label, Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setStudioMode(id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg cursor-pointer transition-colors ${
                  studioMode === id
                    ? "bg-gray-900 text-white dark:bg-white dark:text-gray-900"
                    : "text-gray-600 dark:text-gray-300"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {onReload && (
            <button
              type="button"
              onClick={onReload}
              title="Reload content"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-border-theme text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reload</span>
            </button>
          )}

          {publicHref && (
            <a
              href={publicHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-border-theme text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50"
            >
              <span>View Public Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            disabled={saving || loading}
            onClick={onSaveDraft}
            className="px-3.5 py-1.5 rounded-xl border border-gray-300 dark:border-border-theme text-xs font-semibold text-gray-700 dark:text-foreground hover:bg-gray-50 disabled:opacity-50 cursor-pointer"
          >
            Save Draft
          </button>
          {onReload && (
            <button
              type="button"
              onClick={onReload}
              title="Reload content"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-border-theme text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reload</span>
            </button>
          )}

          {publicHref && (
            <a
              href={publicHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-gray-200 dark:border-border-theme text-xs font-semibold text-gray-600 dark:text-gray-300 hover:bg-gray-50"
            >
              <span>View Public Page</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}

          <button
            type="button"
            disabled={saving || loading}
            onClick={onPublish}
            className="px-4 py-1.5 rounded-xl bg-[#ff4f87] hover:bg-[#e11d48] text-white text-xs font-semibold shadow-sm disabled:opacity-50 cursor-pointer"
          >
            {saving ? "Saving..." : "Publish Live"}
          </button>
        </div>
      </div>

      {/* Section Filter Pills */}
      <div className="shrink-0">{children}</div>

      {/* Studio Panels */}
      <div ref={containerRef} className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {studioMode === "editor-max" && (
          <div className="flex-1 min-h-0 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            {editorPanel}
          </div>
        )}

        {studioMode === "split-studio" && (
          <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
            <div
              style={{ height: `${topPercent}%` }}
              className="min-h-0 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {previewPanel}
            </div>
            <div
              onMouseDown={() => {
                draggingRef.current = "row";
              }}
              className="h-2 shrink-0 cursor-row-resize flex items-center justify-center group"
              title="Drag to resize"
            >
              <div className="w-12 h-1 rounded-full bg-gray-300 group-hover:bg-[#ff4f87] transition-colors" />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {editorPanel}
            </div>
          </div>
        )}

        {studioMode === "default" && (
          <div className="flex-1 min-h-0 flex flex-col lg:flex-row lg:overflow-hidden gap-4 lg:gap-0">
            <div
              style={
                typeof window !== "undefined" && window.innerWidth >= 1024
                  ? { width: `${leftPercent}%` }
                  : undefined
              }
              className="w-full lg:shrink-0 min-h-0 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
            >
              {editorPanel}
            </div>
            <div
              onMouseDown={() => {
                draggingRef.current = "col";
              }}
              className="hidden lg:flex w-3 shrink-0 cursor-col-resize items-center justify-center group"
              title="Drag to resize"
            >
              <div className="h-12 w-1 rounded-full bg-gray-300 group-hover:bg-[#ff4f87] transition-colors" />
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto pr-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {previewPanel}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
