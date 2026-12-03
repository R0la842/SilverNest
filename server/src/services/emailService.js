import { Resend } from 'resend'

export async function sendActivationEmail(user, token) {
  const baseUrl = process.env.APP_BASE_URL || 'http://localhost:5000'
  const link = `${baseUrl}/api/auth/activate/${token}`

  // No API key: print the link for local testing instead of sending.
  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error('RESEND_API_KEY is not set')
    }
    console.log(`[DEV ONLY] Activation link for ${user.email}: ${link}`)
    return
  }

  const resend = new Resend(process.env.RESEND_API_KEY)
  const { error } = await resend.emails.send({
    from: process.env.EMAIL_FROM,
    to: user.email,
    subject: 'Activate your SilverNest account',
    html: `<p>Hello ${user.fullName},</p><p>Activate your account: <a href="${link}">${link}</a></p><p>This link expires in 24 hours.</p>`,
  })
  if (error) {
    throw new Error(error.message || 'Email could not be sent')
  }
}
