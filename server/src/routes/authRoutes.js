import { Router } from 'express'
import { register, activate, resendActivation } from '../controllers/authController.js'

const router = Router()

router.post('/register', register)
router.get('/activate/:token', activate)
router.post('/resend-activation', resendActivation)

export default router
