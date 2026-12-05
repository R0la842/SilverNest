import { Router } from 'express'
import { getProfile, updateProfile, changePassword } from '../controllers/userController.js'
import { requestEmailChange } from '../controllers/emailChangeController.js'
import { authenticate } from '../middleware/auth.js'

const router = Router()

router.use(authenticate)

router.get('/me', getProfile)
router.patch('/me', updateProfile)
router.patch('/me/password', changePassword)
router.patch('/me/email', requestEmailChange)

export default router
