import { Router } from 'express'
import {
  listAvailableTasks,
  listVolunteerTasks,
  claimTask,
  unclaimTask,
} from '../controllers/volunteerController.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

router.get('/available', authenticate, requireRole('volunteer'), listAvailableTasks)
router.get('/volunteer/mine', authenticate, requireRole('volunteer'), listVolunteerTasks)
router.post('/:id/claim', authenticate, requireRole('volunteer'), claimTask)
router.post('/:id/unclaim', authenticate, requireRole('volunteer'), unclaimTask)

export default router