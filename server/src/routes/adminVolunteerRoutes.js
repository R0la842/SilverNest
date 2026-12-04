import { Router } from "express";

import {
    getVolunteers,
    getVolunteerById,
    updateVerification,
    getVolunteerDocument
} from "../controllers/adminVolunteerController.js";

import {
    authenticate,
    requireRole
} from "../middleware/auth.js";

const router = Router();

router.use(authenticate, requireRole("admin"));

router.get("/", getVolunteers);

router.get("/:id", getVolunteerById);

router.patch("/:id/verification", updateVerification);

router.get("/:id/document", getVolunteerDocument);

export default router;