import { Router } from 'express'
import { getProfile, updateProfile, changePassword } from '../controllers/userController.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()

router.use(authenticate)

router.get('/me', getProfile)
router.patch('/me', updateProfile)
router.patch('/me/password', changePassword)

export default router
