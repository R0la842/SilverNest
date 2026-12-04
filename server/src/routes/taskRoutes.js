import { Router } from 'express'
import { createTask } from '../controllers/taskController.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

router.post('/', authenticate, requireRole('senior', 'caregiver'), createTask)

export default router