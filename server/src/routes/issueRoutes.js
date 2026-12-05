import express from "express";

import {
    createIssue,
    getIssues,
    getIssueById,
    updateIssue,
    addIssueNote
} from "../controllers/IssueController.js";


import {
    authenticate,
    requireRole
} from "../middleware/auth.js";

const router = express.Router();

// User route
router.post("/issues", authenticate, createIssue);

// Admin routes
router.use("/admin/issues", authenticate, requireRole("admin"));

router.get("/admin/issues", getIssues);

router.get("/admin/issues/:id", getIssueById);

router.patch("/admin/issues/:id", updateIssue);

router.post("/admin/issues/:id/notes", addIssueNote);

export default router;