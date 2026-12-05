import { Router } from 'express'
import { authenticate, requireRole } from '../middleware/auth.js'
import { createCheckIn, listCheckIns } from '../controllers/checkInController.js'

const router = Router()

router.post('/', authenticate, requireRole('senior'), createCheckIn)
router.get('/', authenticate, requireRole('senior', 'caregiver', 'admin'), listCheckIns)

export default router