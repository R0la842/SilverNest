import { Router } from 'express'
import authRoutes from './authRoutes.js'
import serviceRoutes from './serviceRoutes.js'
const router = Router()

router.get('/health', (req, res) => {
  res.status(200).json({ message: 'SilverNest API is running' })
})

router.use('/auth', authRoutes)
router.use('/services', serviceRoutes)

export default router
