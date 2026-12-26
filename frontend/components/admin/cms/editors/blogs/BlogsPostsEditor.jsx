"use client";

import React, { useState } from "react";
import { ArrowUp, ArrowDown, Trash2, ChevronDown, ChevronUp } from "lucide-react";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";
import { SAMPLE_BLOGS } from "@/components/Public/Blogs/blogsData";

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export default function BlogsPostsEditor({ data = {}, onChange }) {
  const articles =
    Array.isArray(data.articles) && data.articles.length > 0
      ? data.articles
      : SAMPLE_BLOGS;

  const [openIdx, setOpenIdx] = useState(0);
  const [uploadingIdx, setUploadingIdx] = useState(null);

  const updateArticles = (next) => {
    onChange({ ...data, articles: next });
  };

  const handleAddArticle = () => {
    const newArticle = {
      _id: `article-${Date.now()}`,
      slug: `new-article-${Date.now()}`,
      title: "New Blog Article",
      category: "Creator Economy",
      authorName: "CreatorLink Editorial",
      readTime: "4 min read",
      publishedAt: new Date().toISOString(),
      coverImage: "",
      excerpt: "Short summary of this article.",
      content: "Write your full article content here.\n\n## Key Takeaways\n\n- Point 1\n- Point 2",
      status: "published",
      isActive: true,
    };
    const next = [newArticle, ...articles];
    updateArticles(next);
    setOpenIdx(0);
  };

  const handleUpdateArticle = (idx, field, value) => {
    const next = articles.map((art, i) => {
      if (i !== idx) return art;
      const updated = { ...art, [field]: value };
      if (field === "title" && !art._manualSlug) {
        updated.slug = slugify(value) || art.slug;
      }
      if (field === "slug") {
        updated._manualSlug = true;
        updated.slug = slugify(value);
      }
      return updated;
    });
    updateArticles(next);
  };

  const handleDeleteArticle = (idx) => {
    const next = articles.filter((_, i) => i !== idx);
    updateArticles(next);
    if (openIdx === idx) setOpenIdx(null);
  };

  const handleMove = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= articles.length) return;
    const next = [...articles];
    [next[idx], next[target]] = [next[target], next[idx]];
    updateArticles(next);
    setOpenIdx(target);
  };

  const handleImageUpload = async (idx, e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingIdx(idx);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axiosInstance.post("/admin/upload/image", fd);
      const url =
        res?.data?.data?.secureUrl ||
        res?.data?.data?.url ||
        res?.data?.secureUrl ||
        res?.data?.url;
      if (url) handleUpdateArticle(idx, "coverImage", url);
    } catch (err) {
      console.error("Image upload failed:", err);
    } finally {
      setUploadingIdx(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold text-gray-600 uppercase tracking-wider">
          Blog Articles ({articles.length})
        </span>
        <button
          type="button"
          onClick={handleAddArticle}
          className="px-3 py-1.5 text-[11px] font-semibold bg-pink-50 text-pink-600 rounded-lg hover:bg-pink-100 cursor-pointer"
        >
          + Add Article
        </button>
      </div>

      <div className="space-y-3">
        {articles.map((art, idx) => {
          const isOpen = openIdx === idx;
          const isActive = art.isActive !== false;
          return (
            <div
              key={art._id || idx}
              className="border border-gray-200 rounded-xl bg-gray-50/40 overflow-hidden"
            >
              {/* Accordion Header */}
              <div className="px-3 py-2.5 flex items-center justify-between gap-2 bg-white border-b border-gray-100">
                <button
                  type="button"
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className="flex items-center gap-2 flex-1 min-w-0 text-left cursor-pointer"
                >
                  {isOpen ? (
                    <ChevronUp className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  )}
                  <span className="text-xs font-semibold text-gray-800 truncate">
                    {art.title || "Untitled Article"}
                  </span>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleUpdateArticle(idx, "isActive", !isActive)}
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold cursor-pointer ${
                      isActive
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-gray-100 text-gray-500 border border-gray-200"
                    }`}
                  >
                    {isActive ? "Active" : "Hidden"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, -1)}
                    disabled={idx === 0}
                    className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30 cursor-pointer"
                    title="Move Up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMove(idx, 1)}
                    disabled={idx === articles.length - 1}
                    className="p-1 text-gray-400 hover:text-gray-700 disabled:opacity-30 cursor-pointer"
                    title="Move Down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteArticle(idx)}
                    className="p-1 text-rose-500 hover:bg-rose-50 rounded cursor-pointer"
                    title="Delete Article"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Accordion Body */}
              {isOpen && (
                <div className="p-3 space-y-2.5">
                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                      Title
                    </label>
                    <input
                      type="text"
                      value={art.title ?? ""}
                      onChange={(e) => handleUpdateArticle(idx, "title", e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white font-medium"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                        Slug
                      </label>
                      <input
                        type="text"
                        value={art.slug ?? ""}
                        onChange={(e) => handleUpdateArticle(idx, "slug", e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                        Category
                      </label>
                      <input
                        type="text"
                        value={art.category ?? ""}
                        onChange={(e) => handleUpdateArticle(idx, "category", e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                        Author
                      </label>
                      <input
                        type="text"
                        value={art.authorName ?? ""}
                        onChange={(e) => handleUpdateArticle(idx, "authorName", e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                        Read Time
                      </label>
                      <input
                        type="text"
                        value={art.readTime ?? ""}
                        onChange={(e) => handleUpdateArticle(idx, "readTime", e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                        Publish Date
                      </label>
                      <input
                        type="date"
                        value={art.publishedAt ? String(art.publishedAt).slice(0, 10) : ""}
                        onChange={(e) => handleUpdateArticle(idx, "publishedAt", e.target.value)}
                        className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                      Cover Image
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={art.coverImage ?? ""}
                        onChange={(e) => handleUpdateArticle(idx, "coverImage", e.target.value)}
                        placeholder="https://..."
                        className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                      />
                      <label className="px-2.5 py-1.5 text-[11px] font-semibold bg-gray-100 hover:bg-gray-200 text-gray-700 rounded cursor-pointer shrink-0">
                        {uploadingIdx === idx ? "..." : "Upload"}
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImageUpload(idx, e)}
                          className="hidden"
                        />
                      </label>
                      <ImageSizeGuide
                        resolution="1200 × 750 px"
                        aspectRatio="16:10 Landscape"
                        formats="PNG / JPG / WebP"
                        tip="Cover image for the blog card and article header."
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                      Excerpt
                    </label>
                    <textarea
                      rows={2}
                      value={art.excerpt ?? ""}
                      onChange={(e) => handleUpdateArticle(idx, "excerpt", e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-semibold text-gray-500 uppercase mb-1">
                      Content (use ## for headings, - for bullets)
                    </label>
                    <textarea
                      rows={5}
                      value={art.content ?? ""}
                      onChange={(e) => handleUpdateArticle(idx, "content", e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs border border-gray-200 rounded bg-white"
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
