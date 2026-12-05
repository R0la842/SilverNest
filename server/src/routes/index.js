import { Router } from 'express'
import authRoutes from './authRoutes.js'
import serviceRoutes from './serviceRoutes.js'
import userRoutes from './userRoutes.js'
import settingRoutes from './settingRoutes.js'
import categoryRoutes from './categoryRoutes.js'
import adminUserRoutes from './adminUserRoutes.js'
import taskRoutes from './taskRoutes.js'
import volunteerRoutes from './volunteerRoutes.js'
import taskWorkflowRoutes from './taskWorkflowRoutes.js'
import adminVolunteerRoutes from './adminVolunteerRoutes.js'
import caregiverLinkRoutes from './caregiverLinkRoutes.js'
import adminTaskRoutes from './adminTaskRoutes.js'
import issueRoutes from './issueRoutes.js'
import checkInRoutes from './checkInRoutes.js'
import notificationRoutes from './notificationRoutes.js'
import reviewAndStatsRoutes from './reviewAndStatsRoutes.js'

const router = Router()

router.get('/health', (req, res) => {
  res.status(200).json({ message: 'SilverNest API is running' })
})

router.use('/auth', authRoutes)
router.use('/services', serviceRoutes)
router.use('/users', userRoutes)
router.use('/admin/settings', settingRoutes)
router.use('/admin/categories', categoryRoutes)
router.use('/admin/users', adminUserRoutes)
router.use('/admin/volunteers', adminVolunteerRoutes)
router.use('/tasks', volunteerRoutes)
router.use('/tasks', taskWorkflowRoutes)
router.use('/tasks', taskRoutes)
router.use('/check-ins', checkInRoutes)
router.use('/notifications', notificationRoutes)
router.use('/', reviewAndStatsRoutes)
router.use('/admin/tasks', adminTaskRoutes)
router.use('/caregiver-links', caregiverLinkRoutes)
router.use('/', issueRoutes)

export default router