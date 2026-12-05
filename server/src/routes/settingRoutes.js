import {Router} from 'express'
import {getSettings, updateSettings} from '../controllers/SettingController.js'
import {authenticate, requireRole} from '../middleware/auth.js'

const router = Router()

router.get("/", authenticate, requireRole("admin"), getSettings);
router.put("/", authenticate, requireRole("admin"), updateSettings);
export default router