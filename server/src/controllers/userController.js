import bcrypt from 'bcryptjs'
import User from '../models/User.js'
import { validateProfileUpdate, validatePasswordChange } from '../validators/userValidator.js'

function profile(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    generalArea: user.generalArea,
    emergencyContact: user.emergencyContact,
    preferences: user.preferences,
    role: user.role,
    accountStatus: user.accountStatus,
    emailVerified: user.emailVerified,
    volunteerApprovalStatus: user.volunteerApprovalStatus,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  }
}

export function getProfile(req, res) {
  res.status(200).json({ user: profile(req.user) })
}

export async function updateProfile(req, res, next) {
  try {
    const { errors, data } = validateProfileUpdate(req.body)
    if (errors.length) {
      return res.status(400).json({ message: 'Invalid input', errors })
    }

    // Only whitelisted, validated fields reach the database.
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { $set: data },
      { new: true, runValidators: true }
    )

    res.status(200).json({ message: 'Profile updated', user: profile(user) })
  } catch (err) {
    next(err)
  }
}

export async function changePassword(req, res, next) {
  try {
    const errors = validatePasswordChange(req.body)
    if (errors.length) {
      return res.status(400).json({ message: 'Invalid input', errors })
    }

    const user = await User.findById(req.user._id).select('+passwordHash')
    const ok = await bcrypt.compare(req.body.currentPassword, user.passwordHash)
    if (!ok) {
      return res.status(400).json({
        message: 'Current password is incorrect',
        errors: [{ field: 'currentPassword', message: 'Current password is incorrect' }],
      })
    }

    user.passwordHash = await bcrypt.hash(req.body.newPassword, 12)
    await user.save()

    res.status(200).json({ message: 'Password changed' })
  } catch (err) {
    next(err)
  }
}

