import mongoose from 'mongoose'
import Task from '../models/Task.js'
import User from '../models/User.js'
import Review from '../models/Review.js'
import CheckIn from '../models/CheckIn.js'
import CaregiverLink from '../models/CaregiverLink.js'
import { notify } from '../services/notificationService.js'

async function canReviewTask(user, task) {
  if (user.role === 'senior' && String(task.senior) === String(user._id)) return true
  if (user.role === 'caregiver') {
    const link = await CaregiverLink.findOne({
      senior: task.senior,
      caregiver: user._id,
      status: 'active',
    })
    return Boolean(link)
  }
  return false
}

// 1. POST /api/tasks/:id/review
export async function createTaskReview(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const rating = Number(req.body?.rating)
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({
        message: 'Rating must be an integer between 1 and 5',
        errors: [{ field: 'rating', message: 'Provide a rating from 1 to 5' }],
      })
    }

    const task = await Task.findById(req.params.id)
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canReviewTask(req.user, task))) {
      return res.status(403).json({
        message: 'You do not have permission to review this task',
        errors: [],
      })
    }

    if (task.status !== 'Completed' || !task.assignedVolunteer) {
      return res.status(409).json({
        message: 'You can only review a completed task with an assigned volunteer',
        errors: [],
      })
    }

    const existing = await Review.findOne({ task: task._id })
    if (existing) {
      return res.status(409).json({
        message: 'This task has already been reviewed',
        errors: [],
      })
    }

    const review = await Review.create({
      task: task._id,
      volunteer: task.assignedVolunteer,
      reviewer: req.user._id,
      rating,
      comment: req.body?.comment ? String(req.body.comment).trim() : undefined,
    })

    await notify({
      recipient: task.assignedVolunteer,
      sender: req.user._id,
      type: 'task_update',
      title: 'You received a new task review',
      message: `${req.user.fullName} rated your help ${rating}/5 stars.`,
      relatedTask: task._id,
    })

    res.status(201).json({ review })
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'This task has already been reviewed',
        errors: [],
      })
    }
    next(err)
  }
}

// 2. GET /api/volunteers/:id/reviews
export async function getVolunteerReviews(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid volunteer ID', errors: [] })
    }

    const volunteerId = new mongoose.Types.ObjectId(req.params.id)

    const [reviews, summaryAgg] = await Promise.all([
      Review.find({ volunteer: volunteerId })
        .populate('reviewer', 'fullName role')
        .populate('task', 'description generalArea completedAt')
        .sort({ createdAt: -1 }),
      Review.aggregate([
        { $match: { volunteer: volunteerId } },
        {
          $group: {
            _id: '$volunteer',
            averageRating: { $avg: '$rating' },
            totalReviews: { $sum: 1 },
          },
        },
      ]),
    ])

    const summary = summaryAgg[0]
      ? {
          averageRating: Math.round(summaryAgg[0].averageRating * 10) / 10,
          totalReviews: summaryAgg[0].totalReviews,
        }
      : { averageRating: 0, totalReviews: 0 }

    res.json({ summary, reviews })
  } catch (err) {
    next(err)
  }
}

// 3. GET /api/volunteers/me/hours
export async function getMyServiceHours(req, res, next) {
  try {
    const completedTasks = await Task.find({
      assignedVolunteer: req.user._id,
      status: 'Completed',
      hoursCredited: true,
    })
      .populate('category', 'name slug')
      .populate('senior', 'fullName generalArea')
      .sort({ completedAt: -1 })

    const totalHours =
      Math.round(
        completedTasks.reduce((sum, t) => sum + (Number(t.creditedHours) || 0), 0) * 100
      ) / 100

    res.json({
      totalHours,
      completedCount: completedTasks.length,
      records: completedTasks,
    })
  } catch (err) {
    next(err)
  }
}

// 4. GET /api/admin/stats
export async function getAdminStatistics(req, res, next) {
  try {
    const [
      usersByRole,
      approvedVolunteers,
      pendingVolunteers,
      tasksByStatus,
      hoursAgg,
      urgentCheckInsCount,
      reviewsAgg,
    ] = await Promise.all([
      User.aggregate([{ $group: { _id: '$role', count: { $sum: 1 } } }]),
      User.countDocuments({ role: 'volunteer', volunteerApprovalStatus: 'approved' }),
      User.countDocuments({ role: 'volunteer', volunteerApprovalStatus: 'pending' }),
      Task.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
      Task.aggregate([
        { $match: { status: 'Completed', hoursCredited: true } },
        { $group: { _id: null, totalHours: { $sum: '$creditedHours' } } },
      ]),
      CheckIn.countDocuments({ status: 'Urgent Help' }),
      Review.aggregate([
        {
          $group: {
            _id: null,
            averageRating: { $avg: '$rating' },
            totalReviews: { $sum: 1 },
          },
        },
      ]),
    ])

    const roleCounts = Object.fromEntries(usersByRole.map((r) => [r._id, r.count]))
    const statusCounts = Object.fromEntries(tasksByStatus.map((s) => [s._id, s.count]))
    const totalCreditedHours = Math.round((hoursAgg[0]?.totalHours || 0) * 100) / 100

    res.json({
      users: {
        total: Object.values(roleCounts).reduce((a, b) => a + b, 0),
        byRole: roleCounts,
        approvedVolunteers,
        pendingVolunteers,
      },
      tasks: {
        total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
        byStatus: statusCounts,
        totalCreditedHours,
      },
      wellness: {
        urgentHelpCount: urgentCheckInsCount,
      },
      reviews: {
        totalReviews: reviewsAgg[0]?.totalReviews || 0,
        averageRating: reviewsAgg[0]
          ? Math.round(reviewsAgg[0].averageRating * 10) / 10
          : 0,
      },
    })
  } catch (err) {
    next(err)
  }
}

// 5. GET /api/admin/stats/export (CSV)
export async function exportAdminStatisticsCsv(req, res, next) {
  try {
    const tasks = await Task.find()
      .populate('category', 'name')
      .populate('senior', 'fullName')
      .populate('assignedVolunteer', 'fullName')
      .sort({ createdAt: -1 })

    const escapeCsv = (val) => {
      const str = val == null ? '' : String(val)
      return `"${str.replace(/"/g, '""')}"`
    }

    const headers = [
      'Task ID',
      'Status',
      'Category',
      'General Area',
      'Senior',
      'Assigned Volunteer',
      'Start Time',
      'End Time',
      'Credited Hours',
      'Completed At',
    ]

    const rows = tasks.map((t) => [
      t._id,
      t.status,
      t.category?.name || '',
      t.generalArea,
      t.senior?.fullName || '',
      t.assignedVolunteer?.fullName || '',
      t.startTime ? t.startTime.toISOString() : '',
      t.endTime ? t.endTime.toISOString() : '',
      t.creditedHours || 0,
      t.completedAt ? t.completedAt.toISOString() : '',
    ])

    const csvContent = [
      headers.map(escapeCsv).join(','),
      ...rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\n')

    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', 'attachment; filename="silvernest-report.csv"')
    res.status(200).send(csvContent)
  } catch (err) {
    next(err)
  }
}