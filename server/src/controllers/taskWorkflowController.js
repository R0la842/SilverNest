import mongoose from 'mongoose'
import Task from '../models/Task.js'
import CaregiverLink from '../models/CaregiverLink.js'
import { notify } from '../services/notificationService.js'

async function canManageSeniorTask(user, task) {
  if (user.role === 'admin') return true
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

export async function approveVolunteer(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id).select('+location')
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageSeniorTask(req.user, task))) {
      return res.status(403).json({
        message: 'You do not have permission to approve volunteers for this task',
        errors: [],
      })
    }

    if (task.status !== 'Volunteer Requested' || !task.requestedVolunteer) {
      return res.status(409).json({
        message: 'No pending volunteer request to approve on this task',
        errors: [],
      })
    }

    const volunteerId = task.requestedVolunteer
    task.assignedVolunteer = volunteerId
    task.status = 'Assigned'
    task.history.push({
      action: 'volunteer_approved',
      previousStatus: 'Volunteer Requested',
      newStatus: 'Assigned',
      performedBy: req.user._id,
      note: 'Volunteer approved and assigned to task',
    })
    await task.save()

    await notify({
      recipient: volunteerId,
      sender: req.user._id,
      type: 'task_update',
      title: 'Your volunteer request was approved',
      message: `You have been assigned to the task in ${task.generalArea}. Exact address details are now unlocked.`,
      relatedTask: task._id,
    })

    res.json({ task })
  } catch (err) {
    next(err)
  }
}

export async function rejectVolunteer(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageSeniorTask(req.user, task))) {
      return res.status(403).json({
        message: 'You do not have permission to reject volunteers for this task',
        errors: [],
      })
    }

    if (task.status !== 'Volunteer Requested' || !task.requestedVolunteer) {
      return res.status(409).json({
        message: 'No pending volunteer request to reject on this task',
        errors: [],
      })
    }

    const rejectedVolunteerId = task.requestedVolunteer
    const reason = req.body?.reason?.trim() || 'Volunteer request was declined'

    task.requestedVolunteer = null
    task.assignedVolunteer = null
    task.status = 'Open'
    task.history.push({
      action: 'volunteer_rejected',
      previousStatus: 'Volunteer Requested',
      newStatus: 'Open',
      performedBy: req.user._id,
      note: reason,
    })
    await task.save()

    await notify({
      recipient: rejectedVolunteerId,
      sender: req.user._id,
      type: 'task_update',
      title: 'Volunteer request declined',
      message: `Your request for the task in ${task.generalArea} was not selected.`,
      relatedTask: task._id,
    })

    res.json({ task })
  } catch (err) {
    next(err)
  }
}

export async function startTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id).select('+location')
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!task.assignedVolunteer || String(task.assignedVolunteer) !== String(req.user._id)) {
      return res.status(403).json({
        message: 'Only the assigned volunteer can start this task',
        errors: [],
      })
    }

    if (task.status !== 'Assigned') {
      return res.status(409).json({
        message: 'Task must be in Assigned status before starting',
        errors: [],
      })
    }

    task.status = 'In Progress'
    task.startedAt = new Date()
    task.history.push({
      action: 'task_started',
      previousStatus: 'Assigned',
      newStatus: 'In Progress',
      performedBy: req.user._id,
      note: 'Volunteer started working on the task',
    })
    await task.save()

    await notify({
      recipient: task.senior,
      sender: req.user._id,
      type: 'task_update',
      title: 'Your task is now in progress',
      message: `${req.user.fullName} has started your scheduled task.`,
      relatedTask: task._id,
    })

    res.json({ task })
  } catch (err) {
    next(err)
  }
}

export async function submitTaskCompletion(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!task.assignedVolunteer || String(task.assignedVolunteer) !== String(req.user._id)) {
      return res.status(403).json({
        message: 'Only the assigned volunteer can submit completion',
        errors: [],
      })
    }

    if (task.status !== 'In Progress') {
      return res.status(409).json({
        message: 'Task must be In Progress before submitting completion',
        errors: [],
      })
    }

    const completionNotes = req.body?.completionNotes?.trim()
    if (!completionNotes) {
      return res.status(400).json({
        message: 'Completion notes are required',
        errors: [{ field: 'completionNotes', message: 'Please provide completion notes' }],
      })
    }

    task.completionNotes = completionNotes
    if (req.file) {
      task.completionPhoto = req.file.filename
    }
    task.submittedAt = new Date()
    task.status = 'Awaiting Review'
    task.rejectionReason = undefined
    task.history.push({
      action: 'completion_submitted',
      previousStatus: 'In Progress',
      newStatus: 'Awaiting Review',
      performedBy: req.user._id,
      note: completionNotes,
    })
    await task.save()

    const links = await CaregiverLink.find({
      senior: task.senior,
      status: 'active',
    }).select('caregiver')

    const recipientIds = new Set([
      String(task.senior),
      String(task.creator),
      ...links.map((l) => String(l.caregiver)),
    ])

    await Promise.all(
      [...recipientIds].map((recipientId) =>
        notify({
          recipient: recipientId,
          sender: req.user._id,
          type: 'task_update',
          title: 'Task completed — awaiting your review',
          message: `${req.user.fullName} submitted completion for your task. Please review and approve.`,
          relatedTask: task._id,
        })
      )
    )

    res.json({ task })
  } catch (err) {
    next(err)
  }
}

export async function approveTaskCompletion(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const existing = await Task.findById(req.params.id)
    if (!existing) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageSeniorTask(req.user, existing))) {
      return res.status(403).json({
        message: 'You do not have permission to approve completion for this task',
        errors: [],
      })
    }

    if (existing.status !== 'Awaiting Review') {
      return res.status(409).json({
        message: 'Task is not awaiting completion review',
        errors: [],
      })
    }

    const durationMs = existing.endTime.getTime() - existing.startTime.getTime()
    const calculatedHours = Math.max(0, Math.round((durationMs / (1000 * 60 * 60)) * 100) / 100)
    const now = new Date()

    // Atomic update ensures hours are credited only once
    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        status: 'Awaiting Review',
        hoursCredited: false,
      },
      {
        $set: {
          status: 'Completed',
          hoursCredited: true,
          creditedHours: calculatedHours,
          completedAt: now,
          reviewedBy: req.user._id,
          reviewedAt: now,
        },
        $push: {
          history: {
            action: 'completion_approved',
            previousStatus: 'Awaiting Review',
            newStatus: 'Completed',
            performedBy: req.user._id,
            timestamp: now,
            note: `Completion approved (${calculatedHours} service hours credited)`,
          },
        },
      },
      { new: true }
    )

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Completion has already been reviewed or hours already credited',
        errors: [],
      })
    }

    if (updatedTask.assignedVolunteer) {
      await notify({
        recipient: updatedTask.assignedVolunteer,
        sender: req.user._id,
        type: 'task_update',
        title: 'Task completion approved',
        message: `Your task completion was approved and ${calculatedHours} service hours were credited.`,
        relatedTask: updatedTask._id,
      })
    }

    res.json({ task: updatedTask })
  } catch (err) {
    next(err)
  }
}

export async function rejectTaskCompletion(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageSeniorTask(req.user, task))) {
      return res.status(403).json({
        message: 'You do not have permission to reject completion for this task',
        errors: [],
      })
    }

    if (task.status !== 'Awaiting Review') {
      return res.status(409).json({
        message: 'Task is not awaiting completion review',
        errors: [],
      })
    }

    const rejectionReason = req.body?.rejectionReason?.trim()
    if (!rejectionReason) {
      return res.status(400).json({
        message: 'Rejection reason is required',
        errors: [
          { field: 'rejectionReason', message: 'Please explain why completion was rejected' },
        ],
      })
    }

    task.status = 'In Progress'
    task.rejectionReason = rejectionReason
    task.reviewedBy = req.user._id
    task.reviewedAt = new Date()
    task.history.push({
      action: 'completion_rejected',
      previousStatus: 'Awaiting Review',
      newStatus: 'In Progress',
      performedBy: req.user._id,
      note: rejectionReason,
    })
    await task.save()

    if (task.assignedVolunteer) {
      await notify({
        recipient: task.assignedVolunteer,
        sender: req.user._id,
        type: 'task_update',
        title: 'Task completion needs follow-up',
        message: `Completion was not approved: ${rejectionReason}`,
        relatedTask: task._id,
      })
    }

    res.json({ task })
  } catch (err) {
    next(err)
  }
}

export async function cancelTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageSeniorTask(req.user, task))) {
      return res.status(403).json({
        message: 'You do not have permission to cancel this task',
        errors: [],
      })
    }

    if (['Completed', 'Cancelled'].includes(task.status)) {
      return res.status(409).json({
        message: `Cannot cancel a task that is already ${task.status}`,
        errors: [],
      })
    }

    const previousStatus = task.status
    const reason = req.body?.reason?.trim() || 'Task cancelled'
    const volunteerToNotify = task.assignedVolunteer || task.requestedVolunteer

    task.status = 'Cancelled'
    task.history.push({
      action: 'task_cancelled',
      previousStatus,
      newStatus: 'Cancelled',
      performedBy: req.user._id,
      note: reason,
    })
    await task.save()

    if (volunteerToNotify) {
      await notify({
        recipient: volunteerToNotify,
        sender: req.user._id,
        type: 'task_update',
        title: 'Assigned task was cancelled',
        message: `The task in ${task.generalArea} was cancelled. Reason: ${reason}`,
        relatedTask: task._id,
      })
    }

    res.json({ task })
  } catch (err) {
    next(err)
  }
}

export async function getTaskTimeline(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)
      .select('senior creator requestedVolunteer assignedVolunteer status history')
      .populate('history.performedBy', 'fullName role')

    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    const isVolunteer =
      (task.requestedVolunteer && String(task.requestedVolunteer) === String(req.user._id)) ||
      (task.assignedVolunteer && String(task.assignedVolunteer) === String(req.user._id))

    const allowed = isVolunteer || (await canManageSeniorTask(req.user, task))
    if (!allowed) {
      return res.status(403).json({
        message: 'You do not have permission to view this task timeline',
        errors: [],
      })
    }

    res.json({ taskId: task._id, status: task.status, timeline: task.history })
  } catch (err) {
    next(err)
  }
}