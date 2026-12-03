import 'dotenv/config'
import readline from 'readline'
import bcrypt from 'bcryptjs'
import mongoose from 'mongoose'
import User from '../src/models/User.js'
import { connectDB } from '../src/config/db.js'

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Asks a question in the terminal. hidden = true shows nothing while typing.
function ask(question, hidden = false) {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true })
    let muted = false
    const write = rl._writeToOutput.bind(rl)
    rl._writeToOutput = (text) => {
      if (!muted) write(text)
    }
    rl.question(question, (answer) => {
      rl.close()
      if (hidden) process.stdout.write('\n')
      resolve(answer)
    })
    if (hidden) muted = true
  })
}

function passwordProblem(p) {
  if (!p || p.length < 8 || !/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/[0-9]/.test(p)) {
    return 'Password must be at least 8 characters with upper case, lower case and a number'
  }
  return null
}

async function main() {
  // Credentials come from local environment variables or a prompt. Nothing is hard-coded.
  const fullName = (process.env.ADMIN_NAME || (await ask('Admin full name: '))).trim()
  const email = (process.env.ADMIN_EMAIL || (await ask('Admin email: '))).trim().toLowerCase()
  const password = process.env.ADMIN_PASSWORD || (await ask('Admin password (hidden): ', true))

  if (fullName.length < 2) throw new Error('Full name is required')
  if (!EMAIL_PATTERN.test(email)) throw new Error('A valid email is required')
  const problem = passwordProblem(password)
  if (problem) throw new Error(problem)

  await connectDB()

  const existing = await User.findOne({ email })
  if (existing) {
    if (existing.role === 'admin') {
      console.log(`An admin with ${email} already exists. Nothing changed.`)
      return
    }
    throw new Error(`${email} already belongs to a ${existing.role} account. Use a different email.`)
  }

  await User.create({
    fullName,
    email,
    passwordHash: await bcrypt.hash(password, 12),
    role: 'admin',
    accountStatus: 'active',
    emailVerified: true,
  })
  console.log(`Admin created: ${email}`)
}

main()
  .catch((err) => {
    console.error('Seed failed:', err.message)
    process.exitCode = 1
  })
  .finally(() => mongoose.disconnect())
