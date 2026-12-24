import { Router } from "express";
import authenticateUser from "../../middleware/auth.middleware.js";
import authorizeRoles from "../../middleware/role.middleware.js";
import { uploadSingleImage, uploadSingleVideo } from "../../middleware/upload.middleware.js";
import { uploadSingleImageHandler, uploadSingleVideoHandler } from "../upload/upload.controller.js";
import {
    getPublicPageContent,
    getAdminPageContent,
    updateAdminPageContent,
} from "./content.controller.js";

const router = Router();

router.get("/content/:pageSlug", getPublicPageContent);
router.get("/admin/content/:pageSlug", authenticateUser, authorizeRoles("admin"), getAdminPageContent);
router.put("/admin/content/:pageSlug", authenticateUser, authorizeRoles("admin"), updateAdminPageContent);
router.post("/admin/upload/image", authenticateUser, authorizeRoles("admin"), uploadSingleImage, uploadSingleImageHandler);
router.post("/admin/upload/video", authenticateUser, authorizeRoles("admin"), uploadSingleVideo, uploadSingleVideoHandler);

export default router;
