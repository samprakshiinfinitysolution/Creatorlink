"use client";

import React from "react";
import Link from "next/link";

function formatDate(dateStr) {
  if (!dateStr) return "Recent";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Recent";
  }
}

export default function BlogsGrid({ blogs = [], loading = false } = {}) {
  return (
    <section
      data-theme="light"
      className="relative bg-transparent text-foreground py-12 sm:py-16 lg:py-20 px-4 sm:px-6 lg:px-10 xl:px-12"
    >
      <div className="mx-auto max-w-[1360px]">
        {/* Section Header */}
        <div className="flex items-center justify-between gap-4 mb-8 sm:mb-10">
          <div className="flex items-center gap-3">
            <h2 className="text-2xl sm:text-3xl font-serif font-medium text-slate-900 dark:text-foreground">
              Latest Insights
            </h2>
            <span className="px-3 py-1 rounded-full bg-secondary/10 border border-secondary/20 text-xs font-bold text-secondary">
              {blogs.length} {blogs.length === 1 ? "Article" : "Articles"}
            </span>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="rounded-3xl bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 overflow-hidden animate-pulse"
              >
                <div className="aspect-[16/10] bg-slate-200 dark:bg-white/10" />
                <div className="p-6 space-y-3">
                  <div className="h-5 bg-slate-200 dark:bg-white/10 rounded w-3/4" />
                  <div className="h-4 bg-slate-200 dark:bg-white/10 rounded w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : blogs.length === 0 ? (
          <div className="rounded-3xl bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 p-12 text-center">
            <p className="text-base font-medium text-slate-700 dark:text-foreground mb-1">
              No matching articles found
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-text-secondary">
              Try a different search keyword to explore more insights.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {blogs.map((blog) => (
              <Link
                key={blog._id || blog.slug}
                href={`/blogs/${blog.slug}`}
                className="group rounded-3xl bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 overflow-hidden shadow-2xs hover:shadow-xl hover:border-secondary/40 hover:-translate-y-1 transition-all duration-300 flex flex-col"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-white/5">
                  {blog.coverImage ? (
                    <img
                      src={blog.coverImage}
                      alt={blog.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-secondary/20 to-tertiary/20" />
                  )}
                  {blog.category && (
                    <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md text-[10px] font-bold tracking-wider uppercase text-slate-900 dark:text-white border border-black/5 shadow-xs">
                      {blog.category}
                    </span>
                  )}
                </div>

                <div className="p-6 flex-1 flex flex-col justify-between text-left">
                  <div>
                    <h3 className="font-serif text-xl font-medium text-slate-900 dark:text-foreground group-hover:text-secondary transition-colors leading-snug mb-2.5 line-clamp-2">
                      {blog.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-text-secondary leading-relaxed line-clamp-3 mb-4">
                      {blog.excerpt}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-text-muted">
                    <span>{formatDate(blog.publishedAt || blog.createdAt)}</span>
                    <span>{blog.readTime || "4 min read"}</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
