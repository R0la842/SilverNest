import mongoose from 'mongoose'
import Task from '../models/Task.js'
import User from '../models/User.js'
import CaregiverLink from '../models/CaregiverLink.js'
import notify from '../services/notify.js'


// GET /api/volunteer/tasks/available
// Browse and filter available tasks

export const getAvailableTasks = async (req, res, next) => {
  try {
    const { category, generalArea, search } = req.query

    const filter = {
      status: 'Open',
      requestedVolunteer: null,
      assignedVolunteer: null,
      startTime: { $gt: new Date() }
    }

    // Filter by category
    if (category) {
      if (!mongoose.isValidObjectId(category)) {
        return res.status(400).json({
          message: 'Invalid category ID',
          errors: []
        })
      }

      filter.category = category
    }

    // Filter by general area
    if (generalArea) {
      if (
        typeof generalArea !== 'string' ||
        generalArea.length > 50
      ) {
        return res.status(400).json({
          message: 'Invalid general area',
          errors: []
        })
      }

      filter.generalArea = generalArea.trim()
    }

    // Search by description
    if (search) {
      if (
        typeof search !== 'string' ||
        search.length > 50
      ) {
        return res.status(400).json({
          message: 'Invalid search input',
          errors: []
        })
      }

      const escapedSearch = search.trim().replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&'
      )

      filter.description = {
        $regex: escapedSearch,
        $options: 'i'
      }
    }

    const tasks = await Task.find(filter)
      .select(
        'category description generalArea ' +
        'startTime endTime recurrence status'
      )
      .populate('category', 'name')
      .sort({ startTime: 1 })

    return res.status(200).json({
      tasks
    })

  } catch (error) {
    next(error)
  }
}


// GET /api/volunteer/tasks
// Retrieve the logged-in volunteer's tasks

export const getVolunteerTasks = async (req, res, next) => {
  try {
    const volunteerId = req.user._id

    // Tasks waiting for approval
    const requestedTasks = await Task.find({
      requestedVolunteer: volunteerId,
      status: 'Volunteer Requested'
    })
      .select(
        'category description generalArea ' +
        'startTime endTime recurrence status'
      )
      .populate('category', 'name')

    // Tasks already assigned to this volunteer
    const assignedTasks = await Task.find({
      assignedVolunteer: volunteerId,
      status: {
        $in: [
          'Assigned',
          'In Progress',
          'Awaiting Review',
          'Completed'
        ]
      }
    })
      .select(
        'category description generalArea location ' +
        'startTime endTime recurrence status ' +
        'completionNotes rejectionReason creditedHours ' +
        'startedAt submittedAt completedAt'
      )
      .select('+location')
      .populate('category', 'name')

    const tasks = [
      ...requestedTasks,
      ...assignedTasks
    ].sort((a, b) => a.startTime - b.startTime)

    return res.status(200).json({
      tasks
    })

  } catch (error) {
    next(error)
  }
}


// PATCH /api/tasks/:id/claim
// Claim an available task

export const claimTask = async (req, res, next) => {
  try {
    const { id } = req.params
    const volunteerId = req.user._id

    // Validate task ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: []
      })
    }

    // Verify volunteer eligibility
    const volunteer = await User.findById(volunteerId)

    // Confirm these field names with Sidrah's User.js
    if (
      !volunteer ||
      volunteer.role !== 'volunteer' ||
      volunteer.accountStatus !== 'active' ||
      volunteer.volunteerApproval !== 'approved'
    ) {
      return res.status(403).json({
        message: 'Only approved active volunteers can claim tasks',
        errors: []
      })
    }

    // Find the requested task
    const task = await Task.findById(id)

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: []
      })
    }

    // Verify task availability
    if (
      task.status !== 'Open' ||
      task.requestedVolunteer ||
      task.assignedVolunteer ||
      task.startTime <= new Date()
    ) {
      return res.status(409).json({
        message: 'Task is no longer available',
        errors: []
      })
    }

    // Check schedule conflicts
    const conflictingTask = await Task.findOne({
      _id: { $ne: task._id },
      assignedVolunteer: volunteerId,
      status: {
        $in: ['Assigned', 'In Progress', 'Awaiting Review']
      },
      startTime: { $lt: task.endTime },
      endTime: { $gt: task.startTime }
    })

    if (conflictingTask) {
      return res.status(409).json({
        message: 'This task conflicts with your schedule',
        errors: []
      })
    }

    // Atomically claim the task
    const claimedTask = await Task.findOneAndUpdate(
      {
        _id: id,
        status: 'Open',
        requestedVolunteer: null,
        assignedVolunteer: null,
        startTime: task.startTime,
        endTime: task.endTime,
        $expr: { $gt: ['$startTime', '$$NOW'] }
      },
      {
        $set: {
          requestedVolunteer: volunteerId,
          status: 'Volunteer Requested'
        },
        $push: {
          history: {
            action: 'Task Claimed',
            previousStatus: 'Open',
            newStatus: 'Volunteer Requested',
            performedBy: volunteerId,
            timestamp: new Date(),
            note: 'Volunteer requested this task'
          }
        }
      },
      {
        new: true,
        runValidators: true
      }
    ).select(
      'category description generalArea ' +
      'startTime endTime status requestedVolunteer'
    )

    // Another volunteer may have claimed it first
    if (!claimedTask) {
      return res.status(409).json({
        message: 'Task is no longer available',
        errors: []
      })
    }

    // Find linked caregivers
    const links = await CaregiverLink.find({
      senior: task.senior,
      status: 'active'
    })

    // Notify caregivers, or the senior if no caregiver exists
    const recipients = links.length > 0
      ? links.map(link => String(link.caregiver))
      : [String(task.senior)]

    for (const recipient of new Set(recipients)) {
      await notify({
        recipient,
        sender: volunteerId,
        title: 'New Volunteer Request',
        message: 'A volunteer has requested your task.',
        type: 'task',
        task: task._id
      })
    }

    return res.status(200).json({
      message: 'Task claimed successfully. Awaiting approval.',
      task: claimedTask
    })

  } catch (error) {
    next(error)
  }
}


// GET /api/volunteer/hours
// Retrieve approved volunteer service hours

export const getVolunteerHours = async (req, res, next) => {
  try {
    const volunteerId = req.user._id

    const tasks = await Task.find({
      assignedVolunteer: volunteerId,
      status: 'Completed',
      hoursCredited: true
    })
      .select(
        'category description startTime endTime ' +
        'completedAt creditedHours'
      )
      .populate('category', 'name')
      .sort({ completedAt: -1 })

    const totalHours = tasks.reduce(
      (total, task) => total + task.creditedHours,
      0
    )

    return res.status(200).json({
      totalHours: Number(totalHours.toFixed(2)),
      completedTasks: tasks.length,
      tasks
    })

  } catch (error) {
    next(error)
  }
}