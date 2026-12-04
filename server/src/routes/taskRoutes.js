import { Router } from 'express'
import {
  createTask,
  getMyTasks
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

export default router