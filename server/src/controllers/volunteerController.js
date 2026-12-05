import mongoose from 'mongoose'
import Task from '../models/Task.js'
import CaregiverLink from '../models/CaregiverLink.js'
import { notify } from '../services/notificationService.js'

function ensureApprovedVolunteer(user, res) {
  if (user.role !== 'volunteer' || user.volunteerApprovalStatus !== 'approved') {
    res.status(403).json({
      message: 'Only approved volunteers can perform this action',
      errors: [],
    })
    return false
  }
  return true
}

export async function listAvailableTasks(req, res, next) {
  try {
    if (!ensureApprovedVolunteer(req.user, res)) return

    const filter = { status: 'Open', safetyReviewFlag: false }
    if (req.query.category) filter.category = req.query.category
    if (req.query.generalArea) {
      filter.generalArea = { $regex: req.query.generalArea.trim(), $options: 'i' }
    }

    // Never select private location for Open tasks
    const tasks = await Task.find(filter)
      .populate('category', 'name slug')
      .populate('senior', 'fullName generalArea')
      .sort({ startTime: 1 })
      .limit(100)

    res.json({ tasks })
  } catch (err) {
    next(err)
  }
}

export async function listVolunteerTasks(req, res, next) {
  try {
    const filter = {
      $or: [
        { requestedVolunteer: req.user._id },
        { assignedVolunteer: req.user._id },
      ],
    }

    if (req.query.status) {
      filter.status = req.query.status
    }

    const tasks = await Task.find(filter)
      .select('+location')
      .populate('category', 'name slug')
      .populate('senior', 'fullName phone generalArea')
      .sort({ startTime: -1 })

    // Hide exact address if volunteer is still pending approval on that task
    const sanitized = tasks.map((t) => {
      const obj = t.toObject()
      const isApprovedForTask =
        obj.assignedVolunteer &&
        String(obj.assignedVolunteer) === String(req.user._id) &&
        ['Assigned', 'In Progress', 'Awaiting Review', 'Completed'].includes(obj.status)

      if (!isApprovedForTask) {
        delete obj.location
      }
      return obj
    })

    res.json({ tasks: sanitized })
  } catch (err) {
    next(err)
  }
}

export async function claimTask(req, res, next) {
  try {
    if (!ensureApprovedVolunteer(req.user, res)) return

    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (task.status !== 'Open' || task.safetyReviewFlag) {
      return res.status(409).json({
        message: 'This task is no longer available to claim',
        errors: [],
      })
    }

    // Check overlapping active tasks for this volunteer
    const conflict = await Task.findOne({
      _id: { $ne: task._id },
      $or: [
        { requestedVolunteer: req.user._id },
        { assignedVolunteer: req.user._id },
      ],
      status: { $in: ['Volunteer Requested', 'Assigned', 'In Progress'] },
      startTime: { $lt: task.endTime },
      endTime: { $gt: task.startTime },
    })

    if (conflict) {
      return res.status(409).json({
        message: 'You already have another task scheduled during this time window',
        errors: [],
      })
    }

    task.requestedVolunteer = req.user._id
    task.status = 'Volunteer Requested'
    task.history.push({
      action: 'volunteer_claimed',
      previousStatus: 'Open',
      newStatus: 'Volunteer Requested',
      performedBy: req.user._id,
      note: `${req.user.fullName} requested to volunteer for this task`,
    })
    await task.save()

    // Notify senior and linked active caregivers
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
          title: 'Volunteer requested your task',
          message: `${req.user.fullName} offered to help with your task in ${task.generalArea}. Please review and approve.`,
          relatedTask: task._id,
        })
      )
    )

    res.json({ task })
  } catch (err) {
    next(err)
  }
}

export async function unclaimTask(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)
    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    const isRequested =
      task.requestedVolunteer && String(task.requestedVolunteer) === String(req.user._id)
    const isAssigned =
      task.assignedVolunteer && String(task.assignedVolunteer) === String(req.user._id)

    if (!isRequested && !isAssigned) {
      return res.status(403).json({
        message: 'You are not assigned to this task',
        errors: [],
      })
    }

    if (!['Volunteer Requested', 'Assigned'].includes(task.status)) {
      return res.status(409).json({
        message: 'Cannot cancel claim once the task is already in progress or completed',
        errors: [],
      })
    }

    const previousStatus = task.status
    task.requestedVolunteer = null
    task.assignedVolunteer = null
    task.status = 'Open'
    task.history.push({
      action: 'volunteer_unclaimed',
      previousStatus,
      newStatus: 'Open',
      performedBy: req.user._id,
      note: req.body?.reason?.trim() || 'Volunteer withdrew before task started',
    })
    await task.save()

    res.json({ task })
  } catch (err) {
    next(err)
  }
}