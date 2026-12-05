import { Router } from 'express'
import {
  approveVolunteerRequest,
  cancelTask,
  createTask,
  declineVolunteerRequest,
  getMyTasks,
  getTaskById,
  updateTask
} from '../controllers/taskController.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

router.get(
  '/mine',
  authenticate,
  requireRole('senior', 'caregiver'),
  getMyTasks
)

router.post(
  '/',
  authenticate,
  requireRole('senior', 'caregiver'),
  createTask
)

router.patch(
  '/:id/approve-volunteer',
  authenticate,
  requireRole('senior', 'caregiver'),
  approveVolunteerRequest
)

router.patch(
  '/:id/decline-volunteer',
  authenticate,
  requireRole('senior', 'caregiver'),
  declineVolunteerRequest
)

router.patch(
  '/:id/cancel',
  authenticate,
  requireRole('senior', 'caregiver'),
  cancelTask
)

router.patch(
  '/:id',
  authenticate,
  requireRole('senior', 'caregiver'),
  updateTask
)

router.get(
  '/:id',
  authenticate,
  requireRole('senior', 'caregiver'),
  getTaskById
)

export default router