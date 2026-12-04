import { Router } from 'express'
import {
  cancelTask,
  createTask,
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