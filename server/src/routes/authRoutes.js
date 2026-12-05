import { Router } from 'express'
import { register, activate, resendActivation } from '../controllers/authController.js'
import { login, me } from '../controllers/sessionController.js'
import { confirmEmailChange } from '../controllers/emailChangeController.js'
import { authenticate, requireRole } from '../middleware/auth.js'
import { uploadVerificationDocument } from '../middleware/upload.js'

const router = Router()

router.post('/register', uploadVerificationDocument, register)
router.get('/activate/:token', activate)
router.post('/resend-activation', resendActivation)
router.post('/login', login)
router.get('/me', authenticate, me)
router.get('/confirm-email/:token', confirmEmailChange)

// Route-guard example for teammates: signed in AND admin only.
router.get('/admin-check', authenticate, requireRole('admin'), (req, res) => {
  res.status(200).json({ message: 'Admin access confirmed' })
})

export default router
