const EDITABLE_FIELDS = ['fullName', 'phone', 'generalArea', 'emergencyContact', 'preferences']
const PREFERENCE_FIELDS = ['language', 'notifyByEmail']
const LANGUAGES = ['en', 'ar']

export function validateProfileUpdate(body) {
  const errors = []
  const data = {}

  if (!body || typeof body !== 'object' || Array.isArray(body) || Object.keys(body).length === 0) {
    return { errors: [{ field: 'body', message: 'Send at least one field to update' }], data }
  }

  for (const key of Object.keys(body)) {
    if (!EDITABLE_FIELDS.includes(key)) {
      errors.push({ field: key, message: 'This field cannot be changed here' })
    }
  }

  if ('fullName' in body) {
    const value = String(body.fullName).trim()
    if (value.length < 2 || value.length > 80) {
      errors.push({ field: 'fullName', message: 'Full name must be 2 to 80 characters' })
    } else {
      data.fullName = value
    }
  }

  if ('phone' in body) {
    const value = String(body.phone).trim()
    if (value !== '' && !/^[0-9+\-\s]{7,20}$/.test(value)) {
      errors.push({ field: 'phone', message: 'Phone number is not valid' })
    } else {
      data.phone = value
    }
  }

  if ('generalArea' in body) {
    const value = String(body.generalArea).trim()
    if (value.length > 80) {
      errors.push({ field: 'generalArea', message: 'General area must be 80 characters or fewer' })
    } else {
      data.generalArea = value
    }
  }

  if ('emergencyContact' in body) {
    const value = String(body.emergencyContact).trim()
    if (value.length > 120) {
      errors.push({ field: 'emergencyContact', message: 'Emergency contact must be 120 characters or fewer' })
    } else {
      data.emergencyContact = value
    }
  }

  if ('preferences' in body) {
    const prefs = body.preferences
    if (!prefs || typeof prefs !== 'object' || Array.isArray(prefs)) {
      errors.push({ field: 'preferences', message: 'Preferences must be an object' })
    } else {
      for (const key of Object.keys(prefs)) {
        if (!PREFERENCE_FIELDS.includes(key)) {
          errors.push({ field: `preferences.${key}`, message: 'Unknown preference' })
        }
      }
      if ('language' in prefs) {
        if (!LANGUAGES.includes(prefs.language)) {
          errors.push({ field: 'preferences.language', message: 'Language must be en or ar' })
        } else {
          data['preferences.language'] = prefs.language
        }
      }
      if ('notifyByEmail' in prefs) {
        if (typeof prefs.notifyByEmail !== 'boolean') {
          errors.push({ field: 'preferences.notifyByEmail', message: 'Must be true or false' })
        } else {
          data['preferences.notifyByEmail'] = prefs.notifyByEmail
        }
      }
    }
  }

  return { errors, data }
}

export function validatePasswordChange(body) {
  const errors = []
  const { currentPassword, newPassword, confirmPassword } = body || {}

  if (!currentPassword) {
    errors.push({ field: 'currentPassword', message: 'Current password is required' })
  }
  if (
    !newPassword ||
    String(newPassword).length < 8 ||
    !/[a-z]/.test(newPassword) ||
    !/[A-Z]/.test(newPassword) ||
    !/[0-9]/.test(newPassword)
  ) {
    errors.push({
      field: 'newPassword',
      message: 'Password must be at least 8 characters with upper case, lower case and a number',
    })
  }
  if (newPassword !== confirmPassword) {
    errors.push({ field: 'confirmPassword', message: 'Passwords do not match' })
  }
  if (currentPassword && newPassword && currentPassword === newPassword) {
    errors.push({ field: 'newPassword', message: 'New password must be different from the current one' })
  }

  return errors
}

