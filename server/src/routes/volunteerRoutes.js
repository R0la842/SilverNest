
import { Router } from 'express'

import {
  getAvailableTasks,
  getVolunteerTasks,
  getVolunteerHours
} from '../controllers/volunteerController.js'

import {
  authenticate,
  requireRole
} from '../middleware/auth.js'

const router = Router()

// All routes require an authenticated volunteer
router.use(authenticate)
router.use(requireRole('volunteer'))

// Browse available tasks
router.get('/tasks/available', getAvailableTasks)

// Get the volunteer's own tasks
router.get('/tasks', getVolunteerTasks)

// Get approved service hours
router.get('/hours', getVolunteerHours)

export default router
