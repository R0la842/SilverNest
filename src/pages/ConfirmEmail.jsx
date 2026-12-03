import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch, getToken, getUser, saveSession } from '../lib/api.js'

export default function ConfirmEmail() {
  const token = window.location.pathname.split('/').pop()
  const started = useRef(false)
  const [message, setMessage] = useState('Confirming your new email...')

  useEffect(() => {
    // The link works once, so send the request only once.
    if (started.current) return
    started.current = true
    apiFetch(`/auth/confirm-email/${token}`)
      .then((data) => {
        const user = getUser()
        if (user && getToken()) saveSession(getToken(), { ...user, email: data.email })
        setMessage('Your email address has been updated.')
      })
      .catch((err) => setMessage(err.message))
  }, [token])

  return (
    <div className="footer-page">
      <h1>Email change</h1>
      <p>{message}</p>
      <Link to="/login" className="primary-btn">Log In</Link>
    </div>
  )
}
