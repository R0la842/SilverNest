import { Router } from 'express'

import {
getUsers,
getUserById,
updateUser,
updateUserStatus
} from '../controllers/userController.js'

import {
authenticate,
requireRole
} from '../middleware/auth.js'

const router = Router()

router.use(authenticate, requireRole('admin'))

router.get('/', getUsers)

router.get('/:id', getUserById)

router.patch('/:id', updateUser)

router.patch('/:id/status', updateUserStatus)

export default router