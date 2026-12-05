import { Router } from 'express'
import {
  approveVolunteer,
  rejectVolunteer,
  startTask,
  submitTaskCompletion,
  approveTaskCompletion,
  rejectTaskCompletion,
  cancelTask,
  getTaskTimeline,
} from '../controllers/taskWorkflowController.js'
import { authenticate, requireRole } from '../middleware/auth.js'
import { uploadCompletionProof } from '../middleware/completionUpload.js'

const router = Router()

router.get('/:id/timeline', authenticate, getTaskTimeline)
router.post('/:id/approve-volunteer', authenticate, requireRole('senior', 'caregiver'), approveVolunteer)
router.post('/:id/reject-volunteer', authenticate, requireRole('senior', 'caregiver'), rejectVolunteer)
router.post('/:id/start', authenticate, requireRole('volunteer'), startTask)
router.post('/:id/complete', authenticate, requireRole('volunteer'), uploadCompletionProof, submitTaskCompletion)
router.post('/:id/approve-completion', authenticate, requireRole('senior', 'caregiver'), approveTaskCompletion)
router.post('/:id/reject-completion', authenticate, requireRole('senior', 'caregiver'), rejectTaskCompletion)
router.post('/:id/cancel', authenticate, requireRole('senior', 'caregiver', 'admin'), cancelTask)

export default router