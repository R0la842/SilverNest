import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { validateRegister } from '../validators/authValidator.js'

export async function register(req, res, next) {
  try {
    const errors = validateRegister(req.body || {})
    if (errors.length) {
      return res.status(400).json({ message: 'Invalid input', errors })
    }

    const { fullName, email, phone, password, role } = req.body
    const normalizedEmail = email.trim().toLowerCase()

    const existing = await User.findOne({ email: normalizedEmail })
    if (existing) {
      return res.status(409).json({
        message: 'Email is already registered',
        errors: [{ field: 'email', message: 'Email is already registered' }],
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone,
      passwordHash,
      role,
    })

    res.status(201).json({
      message: 'Account created. Please verify your email.',
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
        emailVerified: user.emailVerified,
        volunteerApprovalStatus: user.volunteerApprovalStatus,
      },
    })
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'Email is already registered',
        errors: [{ field: 'email', message: 'Email is already registered' }],
      })
    }
    next(err)
  }
}
