import Blog from "./blog.model.js";
import asyncHandler from "../../utils/asyncHandler.js";
import sendResponse from "../../utils/response.js";
import createApiError from "../../utils/ApiError.js";

const slugify = (text) =>
  String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

export const getPublicBlogs = asyncHandler(async (req, res) => {
  const { search = "", category = "" } = req.query;
  const filter = { status: "published" };

  if (category && category !== "All") {
    filter.category = category;
  }

  if (search && search.trim()) {
    const regex = new RegExp(search.trim(), "i");
    filter.$or = [{ title: regex }, { excerpt: regex }, { category: regex }];
  }

  const blogs = await Blog.find(filter).sort({ publishedAt: -1, createdAt: -1 }).lean();

  return sendResponse(res, 200, "Published blogs fetched", {
    blogs,
    total: blogs.length,
  });
});

export const getPublicBlogBySlug = asyncHandler(async (req, res) => {
  const slug = String(req.params.slug || "").trim().toLowerCase();
  const blog = await Blog.findOne({ slug, status: "published" }).lean();
  if (!blog) {
    throw createApiError(404, "Blog post not found");
  }
  return sendResponse(res, 200, "Blog post fetched", blog);
});

export const getAdminBlogs = asyncHandler(async (req, res) => {
  const blogs = await Blog.find({}).sort({ createdAt: -1 }).lean();
  return sendResponse(res, 200, "Admin blogs fetched", {
    blogs,
    total: blogs.length,
  });
});

export const createAdminBlog = asyncHandler(async (req, res) => {
  const { title, slug, excerpt, content, coverImage, category, authorName, readTime, status } = req.body;
  if (!title || !content) {
    throw createApiError(400, "Title and content are required");
  }

  const finalSlug = slugify(slug || title) || `blog-${Date.now()}`;
  const existing = await Blog.findOne({ slug: finalSlug }).lean();
  const uniqueSlug = existing ? `${finalSlug}-${Date.now()}` : finalSlug;
  const finalStatus = status === "published" ? "published" : "draft";

  const blog = await Blog.create({
    title: title.trim(),
    slug: uniqueSlug,
    excerpt: excerpt || "",
    content,
    coverImage: coverImage || "",
    category: category || "Creator Economy",
    authorName: authorName || "CreatorLink Editorial",
    readTime: readTime || "4 min read",
    status: finalStatus,
    publishedAt: finalStatus === "published" ? new Date() : null,
  });

  return sendResponse(res, 201, "Blog created", blog);
});

export const updateAdminBlog = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const existing = await Blog.findById(id);
  if (!existing) {
    throw createApiError(404, "Blog post not found");
  }

  const { title, slug, excerpt, content, coverImage, category, authorName, readTime, status } = req.body;
  if (title !== undefined) existing.title = title.trim();
  if (slug !== undefined && slug.trim()) existing.slug = slugify(slug);
  if (excerpt !== undefined) existing.excerpt = excerpt;
  if (content !== undefined) existing.content = content;
  if (coverImage !== undefined) existing.coverImage = coverImage;
  if (category !== undefined) existing.category = category;
  if (authorName !== undefined) existing.authorName = authorName;
  if (readTime !== undefined) existing.readTime = readTime;
  if (status !== undefined) {
    existing.status = status === "published" ? "published" : "draft";
    if (existing.status === "published" && !existing.publishedAt) {
      existing.publishedAt = new Date();
    }
  }

  await existing.save();
  return sendResponse(res, 200, "Blog updated", existing);
});

export const deleteAdminBlog = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const deleted = await Blog.findByIdAndDelete(id);
  if (!deleted) {
    throw createApiError(404, "Blog post not found");
  }
  return sendResponse(res, 200, "Blog deleted", { id });
});
