import bcrypt from 'bcryptjs'
import User,{ROLES,ACCOUNT_STATUSES} from '../models/User.js'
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
//  AR1 - Manage User Accounts 

// Get all users with search and filters
export async function getUsers(req, res, next) {
  try {
    const { search, role, status } = req.query
    const filter = {}

    if (search !== undefined) {
      if (
        typeof search !== 'string' ||
        search.trim().length > 50
      ) {
        return res.status(400).json({
          message: 'Invalid search',
          errors: [],
        })
      }

      const escaped = search.trim()
        .replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

      filter.$or = [
        { fullName: { $regex: escaped, $options: 'i' } },
        { email: { $regex: escaped, $options: 'i' } },
      ]
    }

    if (role !== undefined) {
      if (!ROLES.includes(role)) {
        return res.status(400).json({
          message: 'Invalid role',
          errors: [],
        })
      }

      filter.role = role
    }

    if (status !== undefined) {
      if (!ACCOUNT_STATUSES.includes(status)) {
        return res.status(400).json({
          message: 'Invalid account status',
          errors: [],
        })
      }

      filter.accountStatus = status
    }

    const users = await User.find(filter)
      .sort({ createdAt: -1 })

    res.status(200).json(users.map(profile))
  } catch (err) {
    next(err)
  }
}


// Get user details
export async function getUserById(req, res, next) {
  try {
    const { id } = req.params

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({
        message: 'Invalid user ID',
        errors: [],
      })
    }

    const user = await User.findById(id)

    if (!user) {
      return res.status(404).json({
        message: 'User not found',
        errors: [],
      })
    }

    res.status(200).json(profile(user))
  } catch (err) {
    next(err)
  }
}


// Update user information
export async function updateUser(req, res, next) {
  try {
    const { id } = req.params

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({
        message: 'Invalid user ID',
        errors: [],
      })
    }

    const allowedFields = [
      'fullName',
      'phone',
      'generalArea',
    ]

    const updates = {}

    for (const field of Object.keys(req.body ?? {})) {
      if (!allowedFields.includes(field)) {
        return res.status(400).json({
          message: 'Invalid update field',
          errors: [],
        })
      }

      const value = req.body[field]

      if (
        typeof value !== 'string' ||
        (field === 'fullName' && !value.trim())
      ) {
        return res.status(400).json({
          message: 'Invalid field value',
          errors: [],
        })
      }

      updates[field] = value.trim()
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: 'No updates provided',
        errors: [],
      })
    }

    const user = await User.findByIdAndUpdate(
      id,
      { $set: updates },
      { new: true, runValidators: true }
    )

    if (!user) {
      return res.status(404).json({
        message: 'User not found',
        errors: [],
      })
    }

    res.status(200).json(profile(user))
  } catch (err) {
    next(err)
  }
}


// Update account status
export async function updateUserStatus(req, res, next) {
  try {
    const { id } = req.params
    const { accountStatus } = req.body ?? {}

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
      return res.status(400).json({
        message: 'Invalid user ID',
        errors: [],
      })
    }

    if (!ACCOUNT_STATUSES.includes(accountStatus)) {
      return res.status(400).json({
        message: 'Invalid account status',
        errors: [],
      })
    }

    const existing = await User.findById(id)

    if (!existing) {
      return res.status(404).json({
        message: 'User not found',
        errors: [],
      })
    }

    if (existing.role === 'admin') {
      return res.status(403).json({
        message: 'Admin account status cannot be changed here',
        errors: [],
      })
    }

    const user = await User.findOneAndUpdate(
      { _id: id, role: { $ne: 'admin' } },
      { $set: { accountStatus } },
      { new: true, runValidators: true }
    )

    if (!user) {
      return res.status(409).json({
        message: 'User could not be updated',
        errors: [],
      })
    }

    res.status(200).json(profile(user))
  } catch (err) {
    next(err)
  }
}
