import jwt from 'jsonwebtoken'
import User from '../models/User.js'

// Use on any route that needs a signed-in user: router.get('/x', authenticate, handler)
export async function authenticate(req, res, next) {
  try {
    const [scheme, token] = (req.headers.authorization || '').split(' ')
    if (scheme !== 'Bearer' || !token) {
      return res.status(401).json({ message: 'Authentication required', errors: [] })
    }

    let payload
    try {
      payload = jwt.verify(token, process.env.JWT_SECRET)
    } catch {
      return res.status(401).json({ message: 'Invalid or expired token', errors: [] })
    }

    const user = await User.findById(payload.sub)
    if (!user) {
      return res.status(401).json({ message: 'Account no longer exists', errors: [] })
    }
    if (!user.emailVerified) {
      return res.status(403).json({ message: 'Please verify your email first', errors: [] })
    }
    if (user.accountStatus !== 'active') {
      return res.status(403).json({ message: `Account is ${user.accountStatus}`, errors: [] })
    }

    req.user = user
    next()
  } catch (err) {
    next(err)
  }
}

// Use after authenticate: router.get('/x', authenticate, requireRole('admin'), handler)
export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ message: 'You do not have permission to do this', errors: [] })
    }
    next()
  }
}
