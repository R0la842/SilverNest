import { Router } from 'express'
import authRoutes from './authRoutes.js'
import serviceRoutes from './serviceRoutes.js'
import userRoutes from './userRoutes.js'
import settingRoutes from './settingRoutes.js'

const router = Router()

router.get('/health', (req, res) => {
  res.status(200).json({ message: 'SilverNest API is running' })
})

router.use('/auth', authRoutes)
router.use('/services', serviceRoutes)
router.use('/users', userRoutes)
router.use('/admin/settings', settingRoutes)
export default router
