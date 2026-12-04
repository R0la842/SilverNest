import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { sendEmailChangeEmail } from '../services/emailChangeService.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const EXPIRY_HOURS = 24

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

// PATCH /api/users/me/email  (signed in)
export async function requestEmailChange(req, res, next) {
  try {
    const newEmail = String(req.body?.newEmail || '').trim().toLowerCase()
    const currentPassword = String(req.body?.currentPassword || '')

    const errors = []
    if (!EMAIL_PATTERN.test(newEmail)) {
      errors.push({ field: 'newEmail', message: 'A valid email is required' })
    }
    if (!currentPassword) {
      errors.push({ field: 'currentPassword', message: 'Current password is required' })
    }
    if (newEmail && newEmail === req.user.email) {
      errors.push({ field: 'newEmail', message: 'This is already your email' })
    }
    if (errors.length) {
      return res.status(400).json({ message: 'Invalid input', errors })
    }

    const user = await User.findById(req.user._id).select('+passwordHash')
    if (!(await bcrypt.compare(currentPassword, user.passwordHash))) {
      return res.status(400).json({
        message: 'Current password is incorrect',
        errors: [{ field: 'currentPassword', message: 'Current password is incorrect' }],
      })
    }

    if (await User.exists({ email: newEmail })) {
      return res.status(409).json({
        message: 'Email is already registered',
        errors: [{ field: 'newEmail', message: 'Email is already registered' }],
      })
    }

    const token = crypto.randomBytes(32).toString('hex')
    user.pendingEmail = newEmail
    user.pendingEmailTokenHash = hashToken(token)
    user.pendingEmailExpires = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000)
    await user.save()

    try {
      await sendEmailChangeEmail(user, newEmail, token)
    } catch (err) {
      console.error('Email change message failed:', err.message)
      return res.status(500).json({
        message: 'Could not send the confirmation email. Please try again later.',
        errors: [],
      })
    }

    // The account email does not change until the link is opened.
    res.status(200).json({ message: 'Check your new email address to confirm the change.' })
  } catch (err) {
    next(err)
  }
}

// GET /api/auth/confirm-email/:token  (public, opened from the email)
export async function confirmEmailChange(req, res, next) {
  try {
    const user = await User.findOne({
      pendingEmailTokenHash: hashToken(req.params.token),
      pendingEmailExpires: { $gt: new Date() },
    }).select('+pendingEmail +pendingEmailTokenHash +pendingEmailExpires')

    if (!user || !user.pendingEmail) {
      return res.status(400).json({
        message: 'Confirmation link is invalid or expired. Please request the change again.',
        errors: [],
      })
    }

    if (await User.exists({ email: user.pendingEmail, _id: { $ne: user._id } })) {
      return res.status(409).json({
        message: 'Email is already registered',
        errors: [{ field: 'email', message: 'Email is already registered' }],
      })
    }

    user.email = user.pendingEmail
    user.emailVerified = true
    user.pendingEmail = undefined
    user.pendingEmailTokenHash = undefined
    user.pendingEmailExpires = undefined
    await user.save()

    res.status(200).json({ message: 'Email updated.', email: user.email })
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
