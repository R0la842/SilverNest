import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import VerificationDocument from '../models/VerificationDocument.js'
import { validateRegister } from '../validators/authValidator.js'
import { sendActivationEmail } from '../services/emailService.js'
import { notifyAdmins } from '../services/notificationService.js'
const ACTIVATION_HOURS = 24

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex')
}

// Creates a new token, stores only its hash, and emails the plain token.
async function issueActivation(user) {
  const token = crypto.randomBytes(32).toString('hex')
  user.activationTokenHash = hashToken(token)
  user.activationTokenExpires = new Date(Date.now() + ACTIVATION_HOURS * 60 * 60 * 1000)
  await user.save()
  await sendActivationEmail(user, token)
}

export async function register(req, res, next) {
  let storedDoc = null
  try {
    const errors = validateRegister(req.body || {})
    if (req.body?.role === 'volunteer' && !req.file) {
      errors.push({ field: 'document', message: 'Volunteers must upload a verification document' })
    }
    if (req.body?.role && req.body.role !== 'volunteer' && req.file) {
      errors.push({ field: 'document', message: 'Only volunteers upload a verification document' })
    }
    if (errors.length) {
      return res.status(400).json({ message: 'Invalid input', errors })
    }

    const { fullName, email, phone, password, role } = req.body
    const normalizedEmail = email.trim().toLowerCase()

    if (await User.findOne({ email: normalizedEmail })) {
      return res.status(409).json({
        message: 'Email is already registered',
        errors: [{ field: 'email', message: 'Email is already registered' }],
      })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    if (req.file) {
      storedDoc = await VerificationDocument.create({
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        data: req.file.buffer,
      })
    }

    const user = await User.create({
      fullName: fullName.trim(),
      email: normalizedEmail,
      phone,
      passwordHash,
      role,
      verificationDocument: storedDoc
        ? {
          storageKey: storedDoc._id.toString(),
          originalName: storedDoc.originalName,
          mimeType: storedDoc.mimeType,
          size: storedDoc.size,
          uploadedAt: new Date(),
        }
        : undefined,
    })

    if (storedDoc) await VerificationDocument.updateOne({ _id: storedDoc._id }, { owner: user._id })
    if (user.role === 'volunteer') {
      await notifyAdmins(
        'volunteerApplications',
        'New Volunteer Application',
        'A new volunteer has registered and requires verification.',
        user._id
      ).catch(error => {
        console.error('Notification failed:', error)
      })
    }

    // A failed send must not block signup or verify the account.
    let emailSent = true
    try {
      await issueActivation(user)
    } catch (err) {
      emailSent = false
      console.error('Activation email failed:', err.message)
    }

    res.status(201).json({
      message: emailSent
        ? 'Account created. Please check your email to activate it.'
        : 'Account created, but the activation email could not be sent. Please use resend.',
      emailSent,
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
    // Don't leave an orphaned document if signup failed.
    if (storedDoc) await VerificationDocument.deleteOne({ _id: storedDoc._id }).catch(() => { })
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'Email is already registered',
        errors: [{ field: 'email', message: 'Email is already registered' }],
      })
    }
    next(err)
  }
}

export async function activate(req, res, next) {
  try {
    const user = await User.findOne({
      activationTokenHash: hashToken(req.params.token),
      activationTokenExpires: { $gt: new Date() },
    })

    if (!user) {
      return res.status(400).json({
        message: 'Activation link is invalid or expired. Please request a new one.',
        errors: [],
      })
    }

    // Only email verification changes. Volunteer approval stays as it is.
    user.emailVerified = true
    user.activationTokenHash = undefined
    user.activationTokenExpires = undefined
    await user.save()

    res.status(200).json({
      message: 'Email verified. You can now log in.',
      role: user.role,
      volunteerApprovalStatus: user.volunteerApprovalStatus,
    })
  } catch (err) {
    next(err)
  }
}

export async function resendActivation(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({
        message: 'Invalid input',
        errors: [{ field: 'email', message: 'A valid email is required' }],
      })
    }

    const user = await User.findOne({ email })
    if (user && !user.emailVerified) {
      try {
        await issueActivation(user)
      } catch (err) {
        console.error('Activation email failed:', err.message)
        return res.status(500).json({
          message: 'Could not send the email. Please try again later.',
          errors: [],
        })
      }
    }

    // Same answer whether or not the account exists.
    res.status(200).json({
      message: 'If that account needs activation, a new link has been sent.',
    })
  } catch (err) {
    next(err)
  }
}
