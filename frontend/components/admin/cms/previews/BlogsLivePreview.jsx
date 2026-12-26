"use client";

import React from "react";
import BlogsHero from "@/components/Public/Blogs/BlogsHero";
import BlogsGrid from "@/components/Public/Blogs/BlogsGrid";
import { SAMPLE_BLOGS } from "@/components/Public/Blogs/blogsData";

export default function BlogsLivePreview({
  formData = {},
  activeSection = "hero",
  previewFilter = "active",
}) {
  const showAll = previewFilter === "full" || activeSection === "all";
  const rawArticles =
    Array.isArray(formData.posts?.articles) && formData.posts.articles.length > 0
      ? formData.posts.articles
      : SAMPLE_BLOGS;
  const visibleArticles = rawArticles
    .filter((a) => a.status !== "draft" && a.isActive !== false)
    .sort((a, b) => new Date(b.publishedAt || b.createdAt || 0) - new Date(a.publishedAt || a.createdAt || 0));

  return (
    <div className="space-y-2">
      {(showAll || activeSection === "hero") && <BlogsHero data={formData.hero} />}
      {(showAll || activeSection === "posts") && <BlogsGrid blogs={visibleArticles} />}
    </div>
  );
}
