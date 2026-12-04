
import { Router } from 'express'
import authRoutes from './authRoutes.js'
import serviceRoutes from './serviceRoutes.js'
import userRoutes from './userRoutes.js'
import settingRoutes from './settingRoutes.js'
import categoryRoutes from './categoryRoutes.js'
import adminUserRoutes from './adminUserRoutes.js'
import taskRoutes from './taskRoutes.js'
import adminVolunteerRoutes from './adminVolunteerRoutes.js'
import issueRoutes from './issueRoutes.js'
import checkInRoutes from './checkInRoutes.js'
import notificationRoutes from './notificationRoutes.js'
import taskWorkflowRoutes from './taskWorkflowRoutes.js'
import volunteerRoutes from './volunteerRoutes.js'

const router = Router()

router.get('/health', (req, res) => {
  res.status(200).json({ message: 'SilverNest API is running' })
})

// Existing team routes
router.use('/auth', authRoutes)
router.use('/services', serviceRoutes)
router.use('/users', userRoutes)
router.use('/admin/settings', settingRoutes)
router.use('/admin/categories', categoryRoutes)
router.use('/admin/users', adminUserRoutes)
router.use('/tasks', taskRoutes)
router.use('/admin/volunteers', adminVolunteerRoutes)

// Wellness and notification routes
router.use('/check-ins', checkInRoutes)
router.use('/notifications', notificationRoutes)

// Volunteer and task workflow routes
router.use('/tasks', taskWorkflowRoutes)
router.use('/volunteer', volunteerRoutes)

// Issue routes
router.use('/', issueRoutes)

export default router
