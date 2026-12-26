"use client";

import React from "react";
import Link from "next/link";
import { SAMPLE_BLOGS } from "./blogsData";

function formatDate(dateStr) {
  if (!dateStr) return "Recent";
  try {
    return new Date(dateStr).toLocaleDateString("en-IN", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return "Recent";
  }
}

export default function BlogDetail({ blog }) {
  if (!blog) return null;

  const paragraphs = String(blog.content || "")
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const relatedBlogs = SAMPLE_BLOGS.filter((b) => b.slug !== blog.slug).slice(0, 3);

  return (
    <article
      data-theme="light"
      className="min-h-screen bg-transparent text-foreground pt-28 sm:pt-32 pb-20 px-4 sm:px-6 lg:px-10"
    >
      <div className="mx-auto max-w-[1360px]">
        <div className="mb-6">
          <Link
            href="/blogs"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-secondary hover:underline"
          >
            <span>←</span>
            <span>Back to Blogs</span>
          </Link>
        </div>

        {blog.category && (
          <span className="inline-block px-3.5 py-1 rounded-full bg-secondary/10 border border-secondary/20 text-[11px] font-bold tracking-wider uppercase text-secondary mb-4">
            {blog.category}
          </span>
        )}

        <h1 className="text-3xl sm:text-5xl font-serif font-medium tracking-tight text-slate-900 dark:text-foreground leading-[1.15] mb-5">
          {blog.title}
        </h1>

        <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-500 dark:text-text-muted mb-8 pb-6 border-b border-border-theme">
          <span className="font-semibold text-slate-800 dark:text-foreground">
            {blog.authorName || "CreatorLink Editorial"}
          </span>
          <span>•</span>
          <span>{formatDate(blog.publishedAt || blog.createdAt)}</span>
          <span>•</span>
          <span>{blog.readTime || "4 min read"}</span>
        </div>

        {blog.coverImage && (
          <div className="relative aspect-[16/10] w-full rounded-3xl overflow-hidden bg-slate-100 dark:bg-white/5 mb-10 shadow-md">
            <img
              src={blog.coverImage}
              alt={blog.title}
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <div className="space-y-5 text-base sm:text-lg text-slate-700 dark:text-text-secondary leading-relaxed font-sans">
          {paragraphs.map((block, idx) => {
            if (block.startsWith("## ")) {
              return (
                <h2
                  key={idx}
                  className="text-xl sm:text-2xl font-serif font-medium text-slate-900 dark:text-foreground pt-4"
                >
                  {block.replace(/^##\s+/, "")}
                </h2>
              );
            }
            const lines = block.split("\n").map((l) => l.trim()).filter(Boolean);
            if (lines.length > 0 && lines.every((l) => l.startsWith("- "))) {
              return (
                <ul key={idx} className="space-y-2.5 pl-1">
                  {lines.map((line, lIdx) => (
                    <li key={lIdx} className="flex items-start gap-2.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-secondary mt-2.5 shrink-0" />
                      <span>{line.replace(/^-\s+/, "")}</span>
                    </li>
                  ))}
                </ul>
              );
            }
            return <p key={idx}>{block}</p>;
          })}
        </div>

        {/* Related Articles */}
        {relatedBlogs.length > 0 && (
          <div className="mt-16 pt-12 border-t border-border-theme">
            <h2 className="text-2xl font-serif font-medium text-slate-900 dark:text-foreground mb-6">
              Related Articles
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {relatedBlogs.map((item) => (
                <Link
                  key={item.slug}
                  href={`/blogs/${item.slug}`}
                  className="group rounded-3xl bg-white dark:bg-surface border border-slate-200/80 dark:border-white/10 overflow-hidden shadow-2xs hover:shadow-xl hover:border-secondary/40 hover:-translate-y-1 transition-all duration-300 flex flex-col"
                >
                  <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-100 dark:bg-white/5">
                    {item.coverImage ? (
                      <img
                        src={item.coverImage}
                        alt={item.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-secondary/20 to-tertiary/20" />
                    )}
                    {item.category && (
                      <span className="absolute top-3.5 left-3.5 px-3 py-1 rounded-full bg-white/90 dark:bg-slate-900/90 backdrop-blur-md text-[10px] font-bold tracking-wider uppercase text-slate-900 dark:text-white border border-black/5 shadow-xs">
                        {item.category}
                      </span>
                    )}
                  </div>

                  <div className="p-6 flex-1 flex flex-col justify-between text-left">
                    <div>
                      <h3 className="font-serif text-xl font-medium text-slate-900 dark:text-foreground group-hover:text-secondary transition-colors leading-snug mb-2.5 line-clamp-2">
                        {item.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-text-secondary leading-relaxed line-clamp-3 mb-4">
                        {item.excerpt}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-slate-100 dark:border-white/10 flex items-center justify-between text-[11px] font-medium text-slate-500 dark:text-text-muted">
                      <span>{formatDate(item.publishedAt || item.createdAt)}</span>
                      <span>{item.readTime || "4 min read"}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
}
