"use client";

import React from "react";
import { Search } from "lucide-react";
import { blogsHeroData } from "./blogsData";

export default function BlogsHero({
  data = blogsHeroData,
  searchQuery = "",
  onSearchChange,
  onSearchSubmit,
} = {}) {
  const current = { ...blogsHeroData, ...(data || {}) };

  const handleSubmit = (e) => {
    e.preventDefault();
    onSearchSubmit?.(searchQuery);
  };

  return (
    <section
      data-theme="light"
      className="relative overflow-hidden bg-transparent text-foreground pt-28 sm:pt-32 lg:pt-36 pb-12 sm:pb-16 px-4 sm:px-6 lg:px-10 border-b border-border-theme/60"
    >
      <div className="pointer-events-none absolute left-1/2 top-1/3 -translate-x-1/2 -translate-y-1/2 h-[420px] w-[520px] rounded-full bg-secondary/[0.06] blur-[140px]" />

      <div className="mx-auto max-w-6xl text-center relative z-10">
        {/* Eyebrow with thin side-lines */}
        <div className="flex items-center justify-center gap-4 mb-6">
          <span className="h-px w-10 sm:w-16 bg-secondary/30" />
          <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-secondary/10 border border-secondary/20 text-[11px] font-bold tracking-[0.18em] uppercase text-secondary font-sans">
            {current.eyebrow}
          </span>
          <span className="h-px w-10 sm:w-16 bg-secondary/30" />
        </div>

        {/* Bold Headline with Highlighted Word */}
        <h1 className="text-3xl sm:text-5xl lg:text-[52px] xl:text-[56px] font-serif font-medium tracking-tight text-slate-900 dark:text-foreground leading-[1.12] mb-5 xl:whitespace-nowrap">
          {current.titlePrefix}{" "}
          <span className="bg-gradient-to-r from-[#ff4f87] to-[#8b5cf6] bg-clip-text text-transparent">
            {current.titleHighlight}
          </span>{" "}
          {current.titleSuffix}
        </h1>

        {/* Subtitle */}
        <p className="text-sm sm:text-base lg:text-lg text-slate-600 dark:text-text-secondary font-sans leading-relaxed max-w-2xl mx-auto mb-8">
          {current.subtitle}
        </p>

        {/* Rounded Search Bar */}
        <form
          onSubmit={handleSubmit}
          className="max-w-xl mx-auto flex items-center gap-2 p-1.5 rounded-full bg-white dark:bg-surface border border-slate-200 dark:border-white/15 shadow-sm focus-within:border-secondary transition-colors"
        >
          <Search className="w-4 h-4 text-slate-400 ml-3.5 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={current.searchPlaceholder || "Search articles, guides, or topics..."}
            className="flex-1 bg-transparent px-2 py-2 text-xs sm:text-sm text-slate-900 dark:text-foreground focus:outline-none"
          />
          <button
            type="submit"
            className="px-5 py-2.5 rounded-full bg-secondary hover:bg-secondary-dark text-white text-xs sm:text-sm font-semibold transition-colors cursor-pointer shrink-0"
          >
            Search
          </button>
        </form>
      </div>
    </section>
  );
}
