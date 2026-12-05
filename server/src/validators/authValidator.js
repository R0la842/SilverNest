const PUBLIC_ROLES = ['senior', 'caregiver', 'volunteer']
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateRegister(body) {
  const errors = []
  const { fullName, email, phone, password, confirmPassword, role, acceptedTerms } = body

  if (!fullName || !String(fullName).trim()) {
    errors.push({ field: 'fullName', message: 'Full name is required' })
  }
  if (!email || !EMAIL_PATTERN.test(String(email).trim())) {
    errors.push({ field: 'email', message: 'A valid email is required' })
  }
  if (phone && !/^[0-9+\-\s]{7,20}$/.test(String(phone))) {
    errors.push({ field: 'phone', message: 'Phone number is not valid' })
  }
  if (
    !password ||
    String(password).length < 8 ||
    !/[a-z]/.test(password) ||
    !/[A-Z]/.test(password) ||
    !/[0-9]/.test(password)
  ) {
    errors.push({
      field: 'password',
      message: 'Password must be at least 8 characters with upper case, lower case and a number',
    })
  }
  if (password !== confirmPassword) {
    errors.push({ field: 'confirmPassword', message: 'Passwords do not match' })
  }
  if (!PUBLIC_ROLES.includes(role)) {
    errors.push({ field: 'role', message: 'Role must be senior, caregiver or volunteer' })
  }
  if (acceptedTerms !== true && acceptedTerms !== 'true') {
    errors.push({ field: 'acceptedTerms', message: 'You must accept the terms' })
  }

  return errors
}
