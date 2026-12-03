import { Resend } from 'resend'

export async function sendEmailChangeEmail(user, newEmail, token) {
  const baseUrl = process.env.APP_BASE_URL || 'http://localhost:5173'
  const link = `${baseUrl}/confirm-email/${token}`

  // No API key: print the link for local testing instead of sending.
  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY is not set')
    }
    console.log(`[DEV ONLY] Email change link for ${newEmail}: ${link}`)
    return
  }

  const resend = new Resend(process.env.RESEND_API_KEY)
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: newEmail,
    subject: 'Confirm your new SilverNest email',
    html: `<p>Hello ${user.fullName},</p><p>Confirm your new email address: <a href="${link}">${link}</a></p><p>This link expires in 24 hours. If you did not ask for this, ignore this email.</p>`,
  })
  if (error) {
    throw new Error(error.message || 'Email could not be sent')
  }
}
