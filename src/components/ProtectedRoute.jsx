import { Navigate, useLocation } from 'react-router-dom'
import { getToken, getUser } from '../lib/api.js'

const HOME = { senior: '/senior', caregiver: '/caregiver', volunteer: '/volunteer', admin: '/admin' }

// Convenience only. The server still enforces every permission.
export default function ProtectedRoute({ roles, children }) {
  const user = getUser()
  const location = useLocation()

  if (!getToken() || !user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />
  }
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={HOME[user.role] || '/'} replace />
  }
  if (
    user.role === 'volunteer' &&
    roles?.includes('volunteer') &&
    user.volunteerApprovalStatus !== 'approved'
  ) {
    return <Navigate to="/volunteer-pending" replace />
  }
  return children
}