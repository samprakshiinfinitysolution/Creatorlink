"use client";

import React from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import Navbar from "@/components/Public/Navbar/Navbar";
import Footer from "@/components/Public/Footer/Footer";
import BlogDetail from "@/components/Public/Blogs/BlogDetail";
import { mapBlogsSections } from "@/components/Public/Blogs/blogsData";
import { usePageContent } from "@/lib/cms/usePageContent";

export default function BlogDetailPage() {
  const params = useParams();
  const slug = String(params?.slug || "");
  const { sections } = usePageContent("blogs");
  const mapped = mapBlogsSections(sections || {});

  const activeArticles = (mapped.posts?.articles || []).filter(
    (a) => a.status !== "draft" && a.isActive !== false
  );
  const blog = activeArticles.find((b) => b.slug === slug) || null;

  return (
    <main className="min-h-screen bg-transparent text-foreground">
      <Navbar />
      {blog ? (
        <BlogDetail blog={blog} />
      ) : (
        <div className="min-h-[60vh] flex flex-col items-center justify-center pt-28 px-4 text-center">
          <h1 className="text-2xl font-serif font-medium mb-3">Article Not Found</h1>
          <Link href="/blogs" className="text-sm font-semibold text-secondary hover:underline">
            ← Back to Blogs
          </Link>
        </div>
      )}
      <Footer />
    </main>
  );
}
