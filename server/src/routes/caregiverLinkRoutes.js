import { Router } from 'express'
import {
  consentToCaregiverLink,
  getMyCaregiverLinks,
  requestCaregiverLink,
  revokeCaregiverLink
} from '../controllers/caregiverLinkController.js'
import { authenticate, requireRole } from '../middleware/auth.js'

const router = Router()

router.use(authenticate)

router.get(
  '/mine',
  requireRole('senior', 'caregiver'),
  getMyCaregiverLinks
)

router.post(
  '/',
  requireRole('caregiver'),
  requestCaregiverLink
)

router.patch(
  '/:id/consent',
  requireRole('senior'),
  consentToCaregiverLink
)

router.patch(
  '/:id/revoke',
  requireRole('senior', 'caregiver'),
  revokeCaregiverLink
)

export default router