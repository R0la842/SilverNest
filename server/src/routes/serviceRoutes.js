import express from 'express'
import { getService,getServiceBySlug } from '../controllers/serviceController.js'
const router = express.Router()

// Route to get all services with optional search and filtering
router.get('/', getService)
// Route to get a specific service by its slug
router.get('/:slug', getServiceBySlug)
export default router