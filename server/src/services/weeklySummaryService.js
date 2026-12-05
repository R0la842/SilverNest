import Setting from '../models/Setting.js'
import User from '../models/User.js'
import Task from '../models/Task.js'
import Issue from '../models/Issue.js'
import { sendWeeklySummary } from './emailService.js'

const WEEK = 7 * 24 * 60 * 60 * 1000

let timer = null

export async function generateWeeklySummary() {
  const settings = await Setting.findOne({
    key: 'platform'
  })

  if (!settings || !settings.weeklyEmailSummary) {
    return
  }

  const now = new Date()
  const lastWeek = new Date(now.getTime() - WEEK)

  const dateRange = {
    $gte: lastWeek,
    $lt: now
  }

  const [
    newRequests,
    newVolunteers,
    reportedIssues,
    completedRequests
  ] = await Promise.all([
    Task.countDocuments({
      createdAt: dateRange
    }),

    User.countDocuments({
      role: 'volunteer',
      createdAt: dateRange
    }),

    Issue.countDocuments({
      createdAt: dateRange
    }),

    Task.countDocuments({
      status: 'Completed',
      completedAt: dateRange
    })
  ])

  const summary = {
    newRequests,
    newVolunteers,
    reportedIssues,
    completedRequests
  }

  const admins = await User.find({
    role: 'admin',
    accountStatus: 'active',
    emailVerified: true
  }).select('email fullName')

  const results = await Promise.allSettled(
    admins.map(admin =>
      sendWeeklySummary(admin, summary)
    )
  )

  results.forEach(result => {
    if (result.status === 'rejected') {
      console.error(
        'Weekly summary email failed:',
        result.reason
      )
    }
  })
}

export function startWeeklySummaryScheduler() {
  if (timer) return

  timer = setInterval(async () => {
    try {
      await generateWeeklySummary()
    } catch (error) {
      console.error('Weekly summary failed:', error)
    }
  }, WEEK)

  timer.unref()

  console.log('Weekly summary scheduler started')
}