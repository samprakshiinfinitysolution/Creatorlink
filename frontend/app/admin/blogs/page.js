"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import axiosInstance from "@/lib/axios";
import ImageSizeGuide from "@/components/admin/cms/ImageSizeGuide";

const EMPTY_FORM = {
  title: "",
  slug: "",
  excerpt: "",
  content: "",
  coverImage: "",
  category: "Creator Economy",
  authorName: "CreatorLink Editorial",
  readTime: "4 min read",
  status: "draft",
};

export default function AdminBlogsPage() {
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [message, setMessage] = useState(null);

  const loadBlogs = async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/admin/blogs");
      setBlogs(res?.data?.data?.blogs || []);
    } catch {
      setMessage({ type: "error", text: "Failed to load blogs." });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadBlogs();
  }, []);

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await axiosInstance.post("/admin/upload/image", fd);
      const url =
        res?.data?.data?.secureUrl ||
        res?.data?.data?.url ||
        res?.data?.secureUrl ||
        res?.data?.url;
      if (url) setForm((prev) => ({ ...prev, coverImage: url }));
    } catch {
      setMessage({ type: "error", text: "Cover image upload failed." });
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      if (editingId) {
        await axiosInstance.put(`/admin/blogs/${editingId}`, form);
        setMessage({ type: "success", text: "Blog updated successfully." });
      } else {
        await axiosInstance.post("/admin/blogs", form);
        setMessage({ type: "success", text: "Blog created successfully." });
      }
      setEditingId(null);
      setForm(EMPTY_FORM);
      await loadBlogs();
    } catch (err) {
      setMessage({
        type: "error",
        text: err?.response?.data?.message || "Failed to save blog.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (blog) => {
    setEditingId(blog._id);
    setForm({
      title: blog.title || "",
      slug: blog.slug || "",
      excerpt: blog.excerpt || "",
      content: blog.content || "",
      coverImage: blog.coverImage || "",
      category: blog.category || "Creator Economy",
      authorName: blog.authorName || "CreatorLink Editorial",
      readTime: blog.readTime || "4 min read",
      status: blog.status || "draft",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleDelete = async (id) => {
    if (!confirm("Delete this blog post?")) return;
    try {
      await axiosInstance.delete(`/admin/blogs/${id}`);
      await loadBlogs();
    } catch {
      setMessage({ type: "error", text: "Failed to delete blog." });
    }
  };

  return (
    <div className="p-4 sm:p-6 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-serif font-medium text-foreground">
            Blogs Manager
          </h1>
          <p className="text-xs text-text-secondary">
            Create, edit, publish, or delete blog articles.
          </p>
        </div>
        <Link
          href="/admin/website-content/blogs"
          className="px-4 py-2 rounded-full bg-secondary/10 text-secondary text-xs font-semibold hover:bg-secondary/20 transition-colors"
        >
          Edit Blogs Hero Copy →
        </Link>
      </div>

      {message && (
        <div
          className={`px-4 py-2.5 rounded-xl text-xs font-semibold ${
            message.type === "error"
              ? "bg-rose-50 text-rose-700 border border-rose-200"
              : "bg-emerald-50 text-emerald-700 border border-emerald-200"
          }`}
        >
          {message.text}
        </div>
      )}

      {/* Create / Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-surface border border-border-theme rounded-2xl p-5 sm:p-6 space-y-4 shadow-xs"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-foreground">
            {editingId ? "Edit Blog Post" : "Create New Blog Post"}
          </h2>
          {editingId && (
            <button
              type="button"
              onClick={() => {
                setEditingId(null);
                setForm(EMPTY_FORM);
              }}
              className="text-xs font-semibold text-text-secondary hover:text-foreground cursor-pointer"
            >
              Cancel Edit
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
              Title *
            </label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-border-theme rounded-lg bg-transparent"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
              Slug (optional)
            </label>
            <input
              type="text"
              value={form.slug}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="auto-generated-from-title"
              className="w-full px-3 py-2 text-xs border border-border-theme rounded-lg bg-transparent"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
              Category
            </label>
            <input
              type="text"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-border-theme rounded-lg bg-transparent"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
              Author Name
            </label>
            <input
              type="text"
              value={form.authorName}
              onChange={(e) => setForm({ ...form, authorName: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-border-theme rounded-lg bg-transparent"
            />
          </div>
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
              Read Time
            </label>
            <input
              type="text"
              value={form.readTime}
              onChange={(e) => setForm({ ...form, readTime: e.target.value })}
              className="w-full px-3 py-2 text-xs border border-border-theme rounded-lg bg-transparent"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
            Cover Image
          </label>
          <div className="flex items-center gap-2">
            <input
              type="text"
              value={form.coverImage}
              onChange={(e) => setForm({ ...form, coverImage: e.target.value })}
              placeholder="https://..."
              className="flex-1 px-3 py-2 text-xs border border-border-theme rounded-lg bg-transparent"
            />
            <label className="px-3 py-2 text-xs font-semibold bg-surface-muted hover:bg-surface-muted/80 rounded-lg cursor-pointer shrink-0">
              {uploading ? "Uploading..." : "Upload"}
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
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
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
            Excerpt
          </label>
          <textarea
            rows={2}
            value={form.excerpt}
            onChange={(e) => setForm({ ...form, excerpt: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-border-theme rounded-lg bg-transparent"
          />
        </div>

        <div>
          <label className="block text-[11px] font-semibold uppercase tracking-wider text-text-secondary mb-1">
            Content *
          </label>
          <textarea
            rows={6}
            required
            value={form.content}
            onChange={(e) => setForm({ ...form, content: e.target.value })}
            className="w-full px-3 py-2 text-xs border border-border-theme rounded-lg bg-transparent"
          />
        </div>

        <div className="flex items-center justify-between pt-2">
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="px-3 py-2 text-xs border border-border-theme rounded-lg bg-surface"
          >
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </select>

          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-full bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
          >
            {saving ? "Saving..." : editingId ? "Update Blog" : "Create Blog"}
          </button>
        </div>
      </form>

      {/* Blogs List */}
      <div className="bg-surface border border-border-theme rounded-2xl p-5 sm:p-6 shadow-xs">
        <h2 className="text-sm font-bold uppercase tracking-wider text-foreground mb-4">
          All Blog Posts ({blogs.length})
        </h2>
        {loading ? (
          <p className="text-xs text-text-secondary">Loading...</p>
        ) : blogs.length === 0 ? (
          <p className="text-xs text-text-secondary">No blog posts yet. Create your first one above.</p>
        ) : (
          <div className="divide-y divide-border-theme">
            {blogs.map((blog) => (
              <div key={blog._id} className="py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground truncate">{blog.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        blog.status === "published"
                          ? "bg-emerald-500/15 text-emerald-600"
                          : "bg-amber-500/15 text-amber-600"
                      }`}
                    >
                      {blog.status}
                    </span>
                  </div>
                  <p className="text-xs text-text-secondary truncate">
                    /blogs/{blog.slug} · {blog.category}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(blog)}
                    className="px-3 py-1.5 rounded-lg border border-border-theme text-xs font-semibold hover:border-secondary cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(blog._id)}
                    className="px-3 py-1.5 rounded-lg border border-rose-200 text-rose-600 text-xs font-semibold hover:bg-rose-50 cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
