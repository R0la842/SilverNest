import { Router } from 'express'
import { authenticate } from '../middleware/auth.js'
import {
  listNotifications,
  markNotificationRead,
  acknowledgeAlert,
} from '../controllers/notificationController.js'

const router = Router()

router.get('/', authenticate, listNotifications)
router.patch('/:id/read', authenticate, markNotificationRead)
router.patch('/:id/acknowledge', authenticate, acknowledgeAlert)

export default router