import { Router } from "express";
import authenticateUser from "../../middleware/auth.middleware.js";
import authorizeRoles from "../../middleware/role.middleware.js";
import {
  getPublicBlogs,
  getPublicBlogBySlug,
  getAdminBlogs,
  createAdminBlog,
  updateAdminBlog,
  deleteAdminBlog,
} from "./blog.controller.js";

const router = Router();

router.get("/blogs", getPublicBlogs);
router.get("/blogs/:slug", getPublicBlogBySlug);

router.get("/admin/blogs", authenticateUser, authorizeRoles("admin"), getAdminBlogs);
router.post("/admin/blogs", authenticateUser, authorizeRoles("admin"), createAdminBlog);
router.put("/admin/blogs/:id", authenticateUser, authorizeRoles("admin"), updateAdminBlog);
router.delete("/admin/blogs/:id", authenticateUser, authorizeRoles("admin"), deleteAdminBlog);

export default router;
