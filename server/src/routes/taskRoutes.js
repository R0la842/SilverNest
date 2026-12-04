import { Router } from 'express'
import {
  createTask,
  getMyTasks,
  getTaskById
} from '../controllers/taskController.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

router.get(
  '/mine',
  authenticate,
  requireRole('senior', 'caregiver'),
  getMyTasks
)

router.get(
  '/:id',
  authenticate,
  requireRole('senior', 'caregiver'),
  getTaskById
)

router.post(
  '/',
  authenticate,
  requireRole('senior', 'caregiver'),
  createTask
)

export default router