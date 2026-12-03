import { Navigate } from 'react-router-dom'
import { getToken, getUser } from '../lib/api.js'

// Convenience only. The server still enforces every permission.
export default function ProtectedRoute({ roles, children }) {
  const user = getUser()
  if (!getToken() || !user) return <Navigate to="/login" replace />
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />
  if (user.role === 'volunteer' && roles?.includes('volunteer') && user.volunteerApprovalStatus !== 'approved') {
    return <Navigate to="/volunteer-pending" replace />
  }
  return children
}
