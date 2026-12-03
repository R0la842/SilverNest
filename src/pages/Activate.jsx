import { useEffect, useRef } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { apiFetch } from '../lib/api.js'

export default function Activate() {
  const { token } = useParams()
  const navigate = useNavigate()
  const started = useRef(false)

  useEffect(() => {
    // The link works once, so send the request only once.
    if (started.current) return
    started.current = true
    apiFetch(`/auth/activate/${token}`)
      .then((data) => {
        navigate(data.role === 'volunteer' ? '/volunteer-pending' : '/account-activated', { replace: true })
      })
      .catch(() => navigate('/activation-expired', { replace: true }))
  }, [token, navigate])

  return <p style={{ padding: '3rem', textAlign: 'center' }}>Activating your account...</p>
}
