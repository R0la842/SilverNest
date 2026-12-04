import { Router } from 'express'
import {
  createTaskReview,
  getVolunteerReviews,
  getMyServiceHours,
  getAdminStatistics,
  exportAdminStatisticsCsv,
} from '../controllers/reviewAndStatsController.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

// Task review
router.post('/tasks/:id/review', authenticate, requireRole('senior', 'caregiver'), createTaskReview)

// Volunteer service hours & reviews
router.get('/volunteers/me/hours', authenticate, requireRole('volunteer'), getMyServiceHours)
router.get('/volunteers/:id/reviews', authenticate, getVolunteerReviews)

// Admin statistics & CSV report
router.get('/admin/stats', authenticate, requireRole('admin'), getAdminStatistics)
router.get('/admin/stats/export', authenticate, requireRole('admin'), exportAdminStatisticsCsv)

export default router