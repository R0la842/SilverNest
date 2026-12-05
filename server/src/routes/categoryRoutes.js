import { Router } from "express";

import {
    getCategories,
    addCategory,
    updateCategory,
    deleteCategory
} from "../controllers/categoryController.js";

import {
    authenticate,
    requireRole
} from "../middleware/auth.js";

const router = Router();

router.use(authenticate, requireRole("admin"));

router.get("/", getCategories);

router.post("/", addCategory);

router.patch("/:id", updateCategory);

router.delete("/:id", deleteCategory);

export default router;