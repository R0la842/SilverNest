
import mongoose from 'mongoose'
import Task from '../models/Task.js'
import CaregiverLink from '../models/CaregiverLink.js'
import notify from '../services/notify.js'


// Helper: Check whether the user can review a task
const canReviewTask = async (user, task) => {
  if (user.role === 'senior') {
    return String(task.senior) === String(user._id)
  }

  if (user.role === 'caregiver') {
    const link = await CaregiverLink.exists({
      senior: task.senior,
      caregiver: user._id,
      status: 'active'
    })

    return Boolean(link)
  }

  return false
}


// Helper: Notify senior and linked caregivers
const notifyTaskParticipants = async (
  task,
  sender,
  title,
  message
) => {
  const links = await CaregiverLink.find({
    senior: task.senior,
    status: 'active'
  })

  const recipients = new Set([
    String(task.senior),
    ...links.map(link => String(link.caregiver))
  ])

  for (const recipient of recipients) {
    await notify({
      recipient,
      sender,
      title,
      message,
      type: 'task',
      task: task._id
    })
  }
}


// PATCH /api/tasks/:id/start
export const startTask = async (req, res, next) => {
  try {
    const { id } = req.params
    const volunteerId = req.user._id

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: []
      })
    }

    if (req.user.role !== 'volunteer') {
      return res.status(403).json({
        message: 'Only volunteers can start tasks',
        errors: []
      })
    }

    const task = await Task.findById(id)

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: []
      })
    }

    if (
      String(task.assignedVolunteer) !==
      String(volunteerId)
    ) {
      return res.status(403).json({
        message: 'You are not assigned to this task',
        errors: []
      })
    }

    // Atomically change Assigned to In Progress
    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: id,
        assignedVolunteer: volunteerId,
        status: 'Assigned'
      },
      {
        $set: {
          status: 'In Progress',
          startedAt: new Date()
        },
        $push: {
          history: {
            action: 'Task Started',
            previousStatus: 'Assigned',
            newStatus: 'In Progress',
            performedBy: volunteerId,
            timestamp: new Date()
          }
        }
      },
      {
        new: true,
        runValidators: true
      }
    )

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task cannot be started in its current status',
        errors: []
      })
    }

    await notifyTaskParticipants(
      updatedTask,
      volunteerId,
      'Task Started',
      'The assigned volunteer has started the task.'
    )

    return res.status(200).json({
      message: 'Task started successfully',
      task: updatedTask
    })

  } catch (error) {
    next(error)
  }
}


// POST /api/tasks/:id/complete
export const completeTask = async (req, res, next) => {
  try {
    const { id } = req.params
    const { completionNotes } = req.body
    const volunteerId = req.user._id

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: []
      })
    }

    if (req.user.role !== 'volunteer') {
      return res.status(403).json({
        message: 'Only volunteers can submit completion',
        errors: []
      })
    }

    // Validate required completion notes
    if (
      typeof completionNotes !== 'string' ||
      !completionNotes.trim() ||
      completionNotes.length > 1000
    ) {
      return res.status(400).json({
        message: 'Valid completion notes are required',
        errors: []
      })
    }

    const task = await Task.findById(id)

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: []
      })
    }

    if (
      String(task.assignedVolunteer) !==
      String(volunteerId)
    ) {
      return res.status(403).json({
        message: 'You are not assigned to this task',
        errors: []
      })
    }

    // Optional photo must come from trusted upload middleware
    let completionPhoto = null

    if (req.file) {
      const allowedTypes = [
        'image/jpeg',
        'image/png'
      ]

      if (
        !allowedTypes.includes(req.file.mimetype) ||
        req.file.size > 5 * 1024 * 1024
      ) {
        return res.status(400).json({
          message: 'Invalid completion photo',
          errors: []
        })
      }

      // Store a private server-generated reference
      completionPhoto = req.file.filename

      if (!completionPhoto) {
        return res.status(400).json({
          message: 'Invalid photo storage reference',
          errors: []
        })
      }
    }

    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: id,
        assignedVolunteer: volunteerId,
        status: 'In Progress'
      },
      {
        $set: {
          status: 'Awaiting Review',
          completionNotes: completionNotes.trim(),
          completionPhoto,
          submittedAt: new Date()
        },
        $unset: {
          rejectionReason: '',
          reviewedBy: '',
          reviewedAt: ''
        },
        $push: {
          history: {
            action: 'Completion Submitted',
            previousStatus: 'In Progress',
            newStatus: 'Awaiting Review',
            performedBy: volunteerId,
            timestamp: new Date()
          }
        }
      },
      {
        new: true,
        runValidators: true
      }
    )

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task cannot be completed in its current status',
        errors: []
      })
    }

    await notifyTaskParticipants(
      updatedTask,
      volunteerId,
      'Completion Submitted',
      'A volunteer has submitted a task for review.'
    )

    return res.status(200).json({
      message: 'Completion submitted successfully',
      task: updatedTask
    })

  } catch (error) {
    next(error)
  }
}


// PATCH /api/tasks/:id/review-completion
export const reviewCompletion = async (req, res, next) => {
  try {
    const { id } = req.params
    const { decision, rejectionReason } = req.body
    const reviewerId = req.user._id

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: []
      })
    }

    if (!['approve', 'reject'].includes(decision)) {
      return res.status(400).json({
        message: 'Decision must be approve or reject',
        errors: []
      })
    }

    if (
      decision === 'reject' &&
      (
        typeof rejectionReason !== 'string' ||
        !rejectionReason.trim() ||
        rejectionReason.length > 500
      )
    ) {
      return res.status(400).json({
        message: 'A valid rejection reason is required',
        errors: []
      })
    }

    const task = await Task.findById(id)

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: []
      })
    }

    // Only the senior or an active linked caregiver
    const authorized = await canReviewTask(
      req.user,
      task
    )

    if (!authorized) {
      return res.status(403).json({
        message: 'You cannot review this task',
        errors: []
      })
    }

    if (
      task.status !== 'Awaiting Review' ||
      task.hoursCredited ||
      !task.assignedVolunteer
    ) {
      return res.status(409).json({
        message: 'Task is not awaiting a valid review',
        errors: []
      })
    }

    const approved = decision === 'approve'
    const now = new Date()

    let creditedHours = 0

    if (approved) {
      creditedHours =
        (
          task.endTime.getTime() -
          task.startTime.getTime()
        ) / (1000 * 60 * 60)

      if (
        !Number.isFinite(creditedHours) ||
        creditedHours <= 0
      ) {
        return res.status(400).json({
          message: 'Invalid task duration',
          errors: []
        })
      }
    }

    const newStatus = approved
      ? 'Completed'
      : 'In Progress'

    const updateFields = {
      status: newStatus,
      reviewedBy: reviewerId,
      reviewedAt: now
    }

    if (approved) {
      updateFields.completedAt = now
      updateFields.creditedHours = creditedHours
      updateFields.hoursCredited = true
      updateFields.rejectionReason = ''
    } else {
      updateFields.rejectionReason =
        rejectionReason.trim()
    }

    // Atomic review and service-hour credit
    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: id,
        status: 'Awaiting Review',
        hoursCredited: false,
        assignedVolunteer: task.assignedVolunteer,
        submittedAt: task.submittedAt,
        startTime: task.startTime,
        endTime: task.endTime
      },
      {
        $set: updateFields,
        $push: {
          history: {
            action: approved
              ? 'Completion Approved'
              : 'Completion Rejected',
            previousStatus: 'Awaiting Review',
            newStatus,
            performedBy: reviewerId,
            timestamp: now,
            note: approved
              ? 'Service hours credited'
              : rejectionReason.trim()
          }
        }
      },
      {
        new: true,
        runValidators: true
      }
    )

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task has already been reviewed or changed',
        errors: []
      })
    }

    await notify({
      recipient: updatedTask.assignedVolunteer,
      sender: reviewerId,
      title: approved
        ? 'Completion Approved'
        : 'Completion Rejected',
      message: approved
        ? `Your task was approved. ${creditedHours.toFixed(2)} hours credited.`
        : 'Your completion was rejected. Please review the feedback.',
      type: 'task',
      task: updatedTask._id
    })

    return res.status(200).json({
      message: approved
        ? 'Completion approved successfully'
        : 'Completion rejected successfully',
      task: updatedTask
    })

  } catch (error) {
    next(error)
  }
}


// GET /api/tasks/:id/timeline
export const getTaskTimeline = async (req, res, next) => {
  try {
    const { id } = req.params
    const userId = req.user._id

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: []
      })
    }

    const task = await Task.findById(id)

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: []
      })
    }

    let authorized = false

    if (req.user.role === 'admin') {
      authorized = true
    }

    else if (req.user.role === 'senior') {
      authorized =
        String(task.senior) === String(userId)
    }

    else if (req.user.role === 'volunteer') {
      authorized =
        String(task.assignedVolunteer) === String(userId)
    }

    else if (req.user.role === 'caregiver') {
      authorized = Boolean(
        await CaregiverLink.exists({
          senior: task.senior,
          caregiver: userId,
          status: 'active'
        })
      )
    }

    if (!authorized) {
      return res.status(403).json({
        message: 'You cannot access this task timeline',
        errors: []
      })
    }

    const timeline = [...task.history].sort(
      (a, b) => a.timestamp - b.timestamp
    )

    return res.status(200).json({
      taskId: task._id,
      status: task.status,
      timeline
    })

  } catch (error) {
    next(error)
  }
}
