const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api'
const TOKEN_KEY = 'silvernestToken'
const USER_KEY = 'silvernestUser'

export function getToken() {
  return localStorage.getItem(TOKEN_KEY)
}

export function getUser() {
  try {
    return JSON.parse(localStorage.getItem(USER_KEY))
  } catch {
    return null
  }
}

export function saveSession(token, user) {
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USER_KEY, JSON.stringify(user))
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USER_KEY)
}

// Sends a request to the API. Pass a FormData body for file uploads.
export async function apiFetch(path, { method = 'GET', body, headers = {} } = {}) {
  const isForm = body instanceof FormData
  const token = getToken()

  const res = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      ...(body && !isForm ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined,
  })

  let data = {}
  try {
    data = await res.json()
  } catch {
    // empty or non-JSON response
  }

  if (!res.ok) {
    if (res.status === 401 && token) clearSession()
    const err = new Error(data.message || 'Something went wrong')
    err.status = res.status
    err.errors = data.errors || []
    throw err
  }
  return data
}
