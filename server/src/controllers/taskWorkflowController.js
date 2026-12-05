import mongoose from 'mongoose'
import Task from '../models/Task.js'
import User from '../models/User.js'
import CaregiverLink from '../models/CaregiverLink.js'
import { notify, notifyAdmins } from '../services/notificationService.js'

async function notifyAdminTaskStatus(task, sender) {
  await notifyAdmins(
    'requestStatusUpdates',
    'Request Status Updated',
    `An assistance request status changed to ${task.status}.`,
    sender
  ).catch(error => {
    console.error('Notification failed:', error)
  })
}

async function canDecideVolunteerRequest(user, task) {
  if (user.role === 'caregiver') {
    const link = await CaregiverLink.findOne({
      senior: task.senior,
      caregiver: user._id,
      status: 'active',
    })
    return Boolean(link)
  }

  if (user.role === 'senior' && String(task.senior) === String(user._id)) {
    const hasActiveCaregiver = await CaregiverLink.exists({
      senior: task.senior,
      status: 'active',
    })
    return !hasActiveCaregiver
  }

  return false
}

async function canReviewCompletion(user, task) {
  if (user.role === 'senior' && String(task.senior) === String(user._id)) {
    return true
  }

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

async function canCancelTask(user, task) {
  if (user.role === 'admin') return true
  return canReviewCompletion(user, task)
}

export async function approveVolunteer(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: [],
      })
    }

    const existing = await Task.findById(req.params.id)

    if (!existing) {
      return res.status(404).json({
        message: 'Task not found',
        errors: [],
      })
    }

    if (!(await canDecideVolunteerRequest(req.user, existing))) {
      return res.status(403).json({
        message: 'You do not have permission to approve volunteers for this task',
        errors: [],
      })
    }

    if (existing.status !== 'Volunteer Requested' || !existing.requestedVolunteer) {
      return res.status(409).json({
        message: 'No pending volunteer request to approve on this task',
        errors: [],
      })
    }

    const volunteerId = existing.requestedVolunteer

    const volunteer = await User.findById(volunteerId)

    if (
      !volunteer ||
      volunteer.role !== 'volunteer' ||
      volunteer.accountStatus !== 'active' ||
      volunteer.volunteerApprovalStatus !== 'approved'
    ) {
      return res.status(409).json({
        message: 'Requested volunteer is no longer active or approved',
        errors: [],
      })
    }

    const conflict = await Task.findOne({
      _id: { $ne: existing._id },
      assignedVolunteer: volunteerId,
      status: { $in: ['Assigned', 'In Progress'] },
      startTime: { $lt: existing.endTime },
      endTime: { $gt: existing.startTime },
    })

    if (conflict) {
      return res.status(409).json({
        message: 'Volunteer now has a schedule conflict with another assigned task',
        errors: [],
      })
    }

    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        status: 'Volunteer Requested',
        requestedVolunteer: volunteerId,
      },
      {
        $set: {
          assignedVolunteer: volunteerId,
          requestedVolunteer: null,
          status: 'Assigned',
        },
        $push: {
          history: {
            action: 'volunteer_approved',
            previousStatus: 'Volunteer Requested',
            newStatus: 'Assigned',
            performedBy: req.user._id,
            timestamp: new Date(),
            note: 'Volunteer approved and assigned to task',
          },
        },
      },
      { new: true }
    ).select('+location')

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task status changed while processing approval',
        errors: [],
      })
    }

    await notifyAdminTaskStatus(updatedTask, req.user._id)

    await notify({
      recipient: volunteerId,
      sender: req.user._id,
      type: 'task_update',
      title: 'Your volunteer request was approved',
      message: `You have been assigned to the task in ${updatedTask.generalArea}. Exact address details are now unlocked.`,
      relatedTask: updatedTask._id,
    })

    res.json({ task: updatedTask })
  } catch (err) {
    next(err)
  }
}

export async function rejectVolunteer(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: [],
      })
    }

    const existing = await Task.findById(req.params.id)

    if (!existing) {
      return res.status(404).json({
        message: 'Task not found',
        errors: [],
      })
    }

    if (!(await canDecideVolunteerRequest(req.user, existing))) {
      return res.status(403).json({
        message: 'You do not have permission to reject volunteers for this task',
        errors: [],
      })
    }

    if (existing.status !== 'Volunteer Requested' || !existing.requestedVolunteer) {
      return res.status(409).json({
        message: 'No pending volunteer request to reject on this task',
        errors: [],
      })
    }

    const rejectedVolunteerId = existing.requestedVolunteer
    const reason = req.body?.reason?.trim() || 'Volunteer request was declined'

    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        status: 'Volunteer Requested',
        requestedVolunteer: rejectedVolunteerId,
      },
      {
        $set: {
          requestedVolunteer: null,
          assignedVolunteer: null,
          status: 'Open',
        },
        $push: {
          history: {
            action: 'volunteer_rejected',
            previousStatus: 'Volunteer Requested',
            newStatus: 'Open',
            performedBy: req.user._id,
            timestamp: new Date(),
            note: reason,
          },
        },
      },
      { new: true }
    )

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task status changed while processing rejection',
        errors: [],
      })
    }

    await notifyAdminTaskStatus(updatedTask, req.user._id)

    await notify({
      recipient: rejectedVolunteerId,
      sender: req.user._id,
      type: 'task_update',
      title: 'Volunteer request declined',
      message: `Your request for the task in ${updatedTask.generalArea} was not selected.`,
      relatedTask: updatedTask._id,
    })

    res.json({ task: updatedTask })
  } catch (err) {
    next(err)
  }
}

export async function startTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: [],
      })
    }

    const existing = await Task.findById(req.params.id)

    if (!existing) {
      return res.status(404).json({
        message: 'Task not found',
        errors: [],
      })
    }

    if (
      !existing.assignedVolunteer ||
      String(existing.assignedVolunteer) !== String(req.user._id)
    ) {
      return res.status(403).json({
        message: 'Only the assigned volunteer can start this task',
        errors: [],
      })
    }

    const now = new Date()

    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        assignedVolunteer: req.user._id,
        status: 'Assigned',
      },
      {
        $set: {
          status: 'In Progress',
          startedAt: now,
        },
        $push: {
          history: {
            action: 'task_started',
            previousStatus: 'Assigned',
            newStatus: 'In Progress',
            performedBy: req.user._id,
            timestamp: now,
            note: 'Volunteer started working on the task',
          },
        },
      },
      { new: true }
    ).select('+location')

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task must be in Assigned status before starting',
        errors: [],
      })
    }

    await notifyAdminTaskStatus(updatedTask, req.user._id)

    await notify({
      recipient: updatedTask.senior,
      sender: req.user._id,
      type: 'task_update',
      title: 'Your task is now in progress',
      message: `${req.user.fullName} has started your scheduled task.`,
      relatedTask: updatedTask._id,
    })

    res.json({ task: updatedTask })
  } catch (err) {
    next(err)
  }
}

export async function submitTaskCompletion(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: [],
      })
    }

    const completionNotes = req.body?.completionNotes?.trim()

    if (!completionNotes) {
      return res.status(400).json({
        message: 'Completion notes are required',
        errors: [{
          field: 'completionNotes',
          message: 'Please provide completion notes',
        }],
      })
    }

    const existing = await Task.findById(req.params.id)

    if (!existing) {
      return res.status(404).json({
        message: 'Task not found',
        errors: [],
      })
    }

    if (
      !existing.assignedVolunteer ||
      String(existing.assignedVolunteer) !== String(req.user._id)
    ) {
      return res.status(403).json({
        message: 'Only the assigned volunteer can submit completion',
        errors: [],
      })
    }

    const now = new Date()

    const setFields = {
      completionNotes,
      submittedAt: now,
      status: 'Awaiting Review',
    }

    if (req.file) {
      setFields.completionPhoto = req.file.filename
    }

    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        assignedVolunteer: req.user._id,
        status: 'In Progress',
      },
      {
        $set: setFields,
        $unset: { rejectionReason: 1 },
        $push: {
          history: {
            action: 'completion_submitted',
            previousStatus: 'In Progress',
            newStatus: 'Awaiting Review',
            performedBy: req.user._id,
            timestamp: now,
            note: completionNotes,
          },
        },
      },
      { new: true }
    )

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task must be In Progress before submitting completion',
        errors: [],
      })
    }

    await notifyAdminTaskStatus(updatedTask, req.user._id)

    const links = await CaregiverLink.find({
      senior: updatedTask.senior,
      status: 'active',
    }).select('caregiver')

    const recipientIds = new Set([
      String(updatedTask.senior),
      String(updatedTask.creator),
      ...links.map(l => String(l.caregiver)),
    ])

    await Promise.all(
      [...recipientIds].map(recipientId =>
        notify({
          recipient: recipientId,
          sender: req.user._id,
          type: 'task_update',
          title: 'Task completed — awaiting your review',
          message: `${req.user.fullName} submitted completion for your task. Please review and approve.`,
          relatedTask: updatedTask._id,
        })
      )
    )

    res.json({ task: updatedTask })
  } catch (err) {
    next(err)
  }
}

export async function approveTaskCompletion(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: [],
      })
    }

    const existing = await Task.findById(req.params.id)

    if (!existing) {
      return res.status(404).json({
        message: 'Task not found',
        errors: [],
      })
    }

    if (!(await canReviewCompletion(req.user, existing))) {
      return res.status(403).json({
        message: 'You do not have permission to approve completion for this task',
        errors: [],
      })
    }

    if (!existing.assignedVolunteer) {
      return res.status(409).json({
        message: 'Cannot approve completion on a task with no assigned volunteer',
        errors: [],
      })
    }

    const durationMs =
      existing.endTime.getTime() - existing.startTime.getTime()

    if (durationMs <= 0) {
      return res.status(400).json({
        message: 'Invalid task schedule: end time must be after start time',
        errors: [],
      })
    }

    const calculatedHours =
      Math.round((durationMs / (1000 * 60 * 60)) * 100) / 100

    const now = new Date()

    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        status: 'Awaiting Review',
        hoursCredited: false,
        assignedVolunteer: { $ne: null },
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
        message: 'Task is not awaiting review or completion was already approved',
        errors: [],
      })
    }

    await notifyAdminTaskStatus(updatedTask, req.user._id)

    await notify({
      recipient: updatedTask.assignedVolunteer,
      sender: req.user._id,
      type: 'task_update',
      title: 'Task completion approved',
      message: `Your task completion was approved and ${calculatedHours} service hours were credited.`,
      relatedTask: updatedTask._id,
    })

    res.json({ task: updatedTask })
  } catch (err) {
    next(err)
  }
}

export async function rejectTaskCompletion(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: [],
      })
    }

    const rejectionReason = req.body?.rejectionReason?.trim()

    if (!rejectionReason) {
      return res.status(400).json({
        message: 'Rejection reason is required',
        errors: [{
          field: 'rejectionReason',
          message: 'Please explain why completion was rejected',
        }],
      })
    }

    const existing = await Task.findById(req.params.id)

    if (!existing) {
      return res.status(404).json({
        message: 'Task not found',
        errors: [],
      })
    }

    if (!(await canReviewCompletion(req.user, existing))) {
      return res.status(403).json({
        message: 'You do not have permission to reject completion for this task',
        errors: [],
      })
    }

    const now = new Date()

    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        status: 'Awaiting Review',
      },
      {
        $set: {
          status: 'In Progress',
          rejectionReason,
          reviewedBy: req.user._id,
          reviewedAt: now,
        },
        $push: {
          history: {
            action: 'completion_rejected',
            previousStatus: 'Awaiting Review',
            newStatus: 'In Progress',
            performedBy: req.user._id,
            timestamp: now,
            note: rejectionReason,
          },
        },
      },
      { new: true }
    )

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task is not awaiting completion review',
        errors: [],
      })
    }

    await notifyAdminTaskStatus(updatedTask, req.user._id)

    if (updatedTask.assignedVolunteer) {
      await notify({
        recipient: updatedTask.assignedVolunteer,
        sender: req.user._id,
        type: 'task_update',
        title: 'Task completion needs follow-up',
        message: `Completion was not approved: ${rejectionReason}`,
        relatedTask: updatedTask._id,
      })
    }

    res.json({ task: updatedTask })
  } catch (err) {
    next(err)
  }
}

export async function cancelTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: [],
      })
    }

    const existing = await Task.findById(req.params.id)

    if (!existing) {
      return res.status(404).json({
        message: 'Task not found',
        errors: [],
      })
    }

    if (!(await canCancelTask(req.user, existing))) {
      return res.status(403).json({
        message: 'You do not have permission to cancel this task',
        errors: [],
      })
    }

    if (['Completed', 'Cancelled'].includes(existing.status)) {
      return res.status(409).json({
        message: `Cannot cancel a task that is already ${existing.status}`,
        errors: [],
      })
    }

    const previousStatus = existing.status
    const reason = req.body?.reason?.trim() || 'Task cancelled'

    const volunteerToNotify =
      existing.assignedVolunteer || existing.requestedVolunteer

    const now = new Date()

    const updatedTask = await Task.findOneAndUpdate(
      {
        _id: existing._id,
        status: { $nin: ['Completed', 'Cancelled'] },
      },
      {
        $set: {
          status: 'Cancelled',
        },
        $push: {
          history: {
            action: 'task_cancelled',
            previousStatus,
            newStatus: 'Cancelled',
            performedBy: req.user._id,
            timestamp: now,
            note: reason,
          },
        },
      },
      { new: true }
    )

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task could not be cancelled because its status changed',
        errors: [],
      })
    }

    await notifyAdminTaskStatus(updatedTask, req.user._id)

    if (volunteerToNotify) {
      await notify({
        recipient: volunteerToNotify,
        sender: req.user._id,
        type: 'task_update',
        title: 'Assigned task was cancelled',
        message: `The task in ${updatedTask.generalArea} was cancelled. Reason: ${reason}`,
        relatedTask: updatedTask._id,
      })
    }

    res.json({ task: updatedTask })
  } catch (err) {
    next(err)
  }
}

export async function getTaskTimeline(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: [],
      })
    }

    const task = await Task.findById(req.params.id)
      .select('senior creator requestedVolunteer assignedVolunteer status history')
      .populate('history.performedBy', 'fullName role')

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: [],
      })
    }

    const isVolunteer =
      (task.requestedVolunteer &&
        String(task.requestedVolunteer) === String(req.user._id)) ||
      (task.assignedVolunteer &&
        String(task.assignedVolunteer) === String(req.user._id))

    const allowed =
      isVolunteer || (await canCancelTask(req.user, task))

    if (!allowed) {
      return res.status(403).json({
        message: 'You do not have permission to view this task timeline',
        errors: [],
      })
    }

    res.json({
      taskId: task._id,
      status: task.status,
      timeline: task.history,
    })
  } catch (err) {
    next(err)
  }
}