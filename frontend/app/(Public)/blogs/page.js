"use client";

import React, { useState } from "react";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import BlogsHero from "@/components/Public/Blogs/BlogsHero";
import BlogsGrid from "@/components/Public/Blogs/BlogsGrid";
import { mapBlogsSections } from "@/components/Public/Blogs/blogsData";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function BlogsPage() {
  const { sections } = usePageContent("blogs");
  const mapped = mapBlogsSections(sections || {});
  const [searchQuery, setSearchQuery] = useState("");

  const activeArticles = (mapped.posts?.articles || [])
    .filter((a) => a.status !== "draft" && a.isActive !== false)
    .sort((a, b) => new Date(b.publishedAt || b.createdAt || 0) - new Date(a.publishedAt || a.createdAt || 0));

  const q = searchQuery.trim().toLowerCase();
  const filteredArticles = q
    ? activeArticles.filter(
        (b) =>
          b.title?.toLowerCase().includes(q) ||
          b.excerpt?.toLowerCase().includes(q) ||
          b.category?.toLowerCase().includes(q)
      )
    : activeArticles;

  return (
    <main className="min-h-screen bg-transparent text-foreground">
      <Navbar />
      <BlogsHero
        data={mapped.hero}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        onSearchSubmit={setSearchQuery}
      />
      <BlogsGrid blogs={filteredArticles} />
      <Footer />
    </main>
  );
}
