import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import User from '../models/User.js'

function publicUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    email: user.email,
    phone: user.phone,
    role: user.role,
    accountStatus: user.accountStatus,
    emailVerified: user.emailVerified,
    volunteerApprovalStatus: user.volunteerApprovalStatus,
  }
}

export async function login(req, res, next) {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase()
    const password = String(req.body?.password || '')

    const errors = []
    if (!email) errors.push({ field: 'email', message: 'Email is required' })
    if (!password) errors.push({ field: 'password', message: 'Password is required' })
    if (errors.length) {
      return res.status(400).json({ message: 'Invalid input', errors })
    }

    const user = await User.findOne({ email }).select('+passwordHash')
    const passwordOk = user ? await bcrypt.compare(password, user.passwordHash) : false
    if (!passwordOk) {
      return res.status(401).json({ message: 'Invalid email or password', errors: [] })
    }

    if (!user.emailVerified) {
      return res.status(403).json({
        message: 'Please verify your email first. You can request a new activation link.',
        errors: [],
      })
    }
    if (user.accountStatus !== 'active') {
      return res.status(403).json({ message: `Account is ${user.accountStatus}`, errors: [] })
    }

    if (!process.env.JWT_SECRET) {
      throw new Error('JWT_SECRET is missing from server/.env')
    }
    const token = jwt.sign({ sub: user._id.toString(), role: user.role }, process.env.JWT_SECRET, {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    })

    // Pending volunteers can log in; the front end shows the waiting-for-approval page.
    res.status(200).json({ message: 'Login successful', token, user: publicUser(user) })
  } catch (err) {
    next(err)
  }
}

export function me(req, res) {
  res.status(200).json({ user: publicUser(req.user) })
}
