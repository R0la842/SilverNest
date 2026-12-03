import 'dotenv/config'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import User from '../src/models/User.js'
import { connectDB } from '../src/config/db.js'

// TEST-ONLY password for synthetic demo accounts. Never reuse a real password.
// Override locally with DEMO_PASSWORD if you prefer.
const DEMO_PASSWORD = process.env.DEMO_PASSWORD || 'DemoPass123'

const DEMO_USERS = [
  { fullName: 'Demo Senior', email: 'senior.demo@silvernest.test', role: 'senior', generalArea: 'North District' },
  { fullName: 'Demo Caregiver', email: 'caregiver.demo@silvernest.test', role: 'caregiver', generalArea: 'North District' },
  {
    fullName: 'Demo Volunteer Approved',
    email: 'volunteer.approved.demo@silvernest.test',
    role: 'volunteer',
    generalArea: 'North District',
    volunteerApprovalStatus: 'approved',
  },
  {
    fullName: 'Demo Volunteer Pending',
    email: 'volunteer.pending.demo@silvernest.test',
    role: 'volunteer',
    generalArea: 'South District',
    volunteerApprovalStatus: 'pending',
  },
]

async function main() {
  await connectDB()
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 12)

  for (const demo of DEMO_USERS) {
    const existing = await User.findOne({ email: demo.email })

    // Never overwrite a real account that happens to use a demo email.
    if (existing && !existing.isDemo) {
      console.log(`Skipped ${demo.email}: it exists and is not a demo account`)
      continue
    }

    const user = existing || new User({ email: demo.email })
    user.fullName = demo.fullName
    user.role = demo.role
    user.generalArea = demo.generalArea
    user.passwordHash = passwordHash
    user.accountStatus = 'active'
    user.emailVerified = true
    user.isDemo = true
    user.volunteerApprovalStatus = demo.volunteerApprovalStatus
    await user.save()

    console.log(`${existing ? 'Updated' : 'Created'} ${demo.role}: ${demo.email}`)
  }

  console.log('Demo users ready. Caregiver link fixture: coordinate with Rimas.')
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
