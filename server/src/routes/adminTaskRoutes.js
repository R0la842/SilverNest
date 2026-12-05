import { Router } from 'express'
import {
  cancelAdminTask,
  getAdminTaskById,
  getAdminTasks
} from '../controllers/adminTaskController.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

router.use(authenticate, requireRole('admin'))

router.get('/', getAdminTasks)
router.get('/:id', getAdminTaskById)
router.patch('/:id/cancel', cancelAdminTask)

export default router