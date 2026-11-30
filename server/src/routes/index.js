import { Router } from 'express'

const router = Router()

router.get('/health', (req, res) => {
  res.status(200).json({ message: 'SilverNest API is running' })
})

export default router