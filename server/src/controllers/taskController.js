import Category from '../models/Category.js'
import CaregiverLink from '../models/CaregiverLink.js'
import Task, { TASK_RECURRENCES, TASK_STATUSES } from '../models/Task.js'
import User from '../models/User.js'
import { notifyAdmins } from '../services/notificationService.js'

const isObjectId = value =>
  typeof value === 'string' && /^[a-fA-F0-9]{24}$/.test(value)

async function canManageTask(task, user) {
  if (task.senior.equals(user._id)) return true

  if (user.role !== 'caregiver') return false

  const activeLink = await CaregiverLink.exists({
    senior: task.senior,
    caregiver: user._id,
    status: 'active'
  })

  return Boolean(activeLink)
}

const escapeRegex = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

function isValidDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const parsed = new Date(`${value}T00:00:00.000Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
}

export async function getMyTasks(req, res, next) {
  try {
    let seniorIds = [req.user._id]

    if (req.user.role === 'caregiver') {
      const links = await CaregiverLink.find({
        caregiver: req.user._id,
        status: 'active'
      }).select('senior')

      seniorIds = links.map(link => link.senior)
    }

    const { search, status, category, recurrence, startDate, endDate } = req.query
    const filter = { senior: { $in: seniorIds } }

    if (search !== undefined) {
      if (typeof search !== 'string' || search.trim().length > 50) {
        return res.status(400).json({ message: 'Invalid task search', errors: [] })
      }

      const escaped = escapeRegex(search.trim())
      const matchingCategories = await Category.find({
        $or: [
          { name: { $regex: escaped, $options: 'i' } },
          { slug: { $regex: escaped, $options: 'i' } }
        ],
        isActive: true,
        isDeleted: { $ne: true }
      }).select('_id')

      filter.$or = [
        { description: { $regex: escaped, $options: 'i' } },
        { generalArea: { $regex: escaped, $options: 'i' } },
        { category: { $in: matchingCategories.map(item => item._id) } }
      ]
    }

    if (status !== undefined) {
      if (!TASK_STATUSES.includes(status)) {
        return res.status(400).json({ message: 'Invalid task status', errors: [] })
      }
      filter.status = status
    }

    if (category !== undefined) {
      if (typeof category !== 'string' || !category.trim() || category.length > 100) {
        return res.status(400).json({ message: 'Invalid task category', errors: [] })
      }

      const categoryFilter = isObjectId(category)
        ? { _id: category, isActive: true, isDeleted: { $ne: true } }
        : {
          slug: category.trim().toLowerCase(),
          isActive: true,
          isDeleted: { $ne: true }
        }
      const matchingCategory = await Category.findOne(categoryFilter).select('_id')

      if (!matchingCategory) {
        return res.status(400).json({ message: 'Category is unavailable', errors: [] })
      }
      filter.category = matchingCategory._id
    }

    if (recurrence !== undefined) {
      if (!TASK_RECURRENCES.includes(recurrence)) {
        return res.status(400).json({ message: 'Invalid task recurrence', errors: [] })
      }
      filter.recurrence = recurrence
    }

    if (startDate !== undefined && !isValidDateOnly(startDate)) {
      return res.status(400).json({ message: 'Invalid startDate; use YYYY-MM-DD', errors: [] })
    }
    if (endDate !== undefined && !isValidDateOnly(endDate)) {
      return res.status(400).json({ message: 'Invalid endDate; use YYYY-MM-DD', errors: [] })
    }
    if (startDate && endDate && startDate > endDate) {
      return res.status(400).json({ message: 'startDate must be on or before endDate', errors: [] })
    }

    if (startDate || endDate) {
      filter.startTime = {}
      if (startDate) filter.startTime.$gte = new Date(`${startDate}T00:00:00.000Z`)
      if (endDate) {
        const dayAfterEnd = new Date(`${endDate}T00:00:00.000Z`)
        dayAfterEnd.setUTCDate(dayAfterEnd.getUTCDate() + 1)
        filter.startTime.$lt = dayAfterEnd
      }
    }

    const tasks = await Task.find(filter)
      .populate('category', 'name slug')
      .populate('requestedVolunteer', 'fullName email')
      .populate('assignedVolunteer', 'fullName email')
      .sort({ startTime: 1 })

    return res.status(200).json(tasks)
  } catch (error) {
    next(error)
  }
}

export async function getTaskById(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)
      .select('+location')
      .populate('category', 'name slug')

    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({
        message: 'You do not have access to this task',
        errors: []
      })
    }

    return res.status(200).json(task)
  } catch (error) {
    next(error)
  }
}

export async function createTask(req, res, next) {
  try {
    const body = req.body

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({
        message: 'Invalid request data',
        errors: []
      })
    }

    const allowedFields = new Set([
      'category',
      'description',
      'generalArea',
      'location',
      'startTime',
      'endTime',
      'recurrence'
    ])

    if (req.user.role === 'caregiver') allowedFields.add('senior')

    if (Object.keys(body).some(field => !allowedFields.has(field))) {
      return res.status(400).json({ message: 'Invalid task field', errors: [] })
    }

    const {
      category,
      description,
      generalArea,
      location,
      startTime: startValue,
      endTime: endValue,
      recurrence = 'none'
    } = body

    if (
      !isObjectId(category) ||
      typeof description !== 'string' || !description.trim() ||
      typeof generalArea !== 'string' || !generalArea.trim() ||
      typeof location !== 'string' || !location.trim() ||
      typeof startValue !== 'string' || !startValue.trim() ||
      typeof endValue !== 'string' || !endValue.trim() ||
      !TASK_RECURRENCES.includes(recurrence)
    ) {
      return res.status(400).json({ message: 'Invalid task data', errors: [] })
    }

    const startTime = new Date(startValue)
    const endTime = new Date(endValue)

    if (
      Number.isNaN(startTime.getTime()) ||
      Number.isNaN(endTime.getTime()) ||
      endTime <= startTime
    ) {
      return res.status(400).json({
        message: 'End time must be after a valid start time',
        errors: []
      })
    }

    const activeCategory = await Category.findOne({
      _id: category,
      isActive: true,
      isDeleted: { $ne: true }
    })

    if (!activeCategory) {
      return res.status(400).json({
        message: 'Category is unavailable',
        errors: []
      })
    }

    let seniorId = req.user._id

    if (req.user.role === 'caregiver') {
      if (!isObjectId(body.senior)) {
        return res.status(400).json({
          message: 'A valid senior is required',
          errors: []
        })
      }

      const activeLink = await CaregiverLink.exists({
        senior: body.senior,
        caregiver: req.user._id,
        status: 'active'
      })

      if (!activeLink) {
        return res.status(403).json({
          message: 'You need an active link with this senior',
          errors: []
        })
      }

      seniorId = body.senior
    }

    const task = await Task.create({
      senior: seniorId,
      creator: req.user._id,
      category,
      description: description.trim(),
      generalArea: generalArea.trim(),
      location: location.trim(),
      startTime,
      endTime,
      recurrence,
      status: 'Open',
      history: [{
        action: 'created',
        newStatus: 'Open',
        performedBy: req.user._id
      }]
    })
    await notifyAdmins(
      'newAssistanceRequests',
      'New Assistance Request',
      'A new assistance request has been created.',
      req.user._id
    ).catch(error => {
      console.error('Notification failed:', error)
    })

    return res.status(201).json(task)
  } catch (error) {
    next(error)
  }

}

export async function updateTask(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const body = req.body

    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({
        message: 'Invalid request data',
        errors: []
      })
    }

    const allowedFields = new Set([
      'category',
      'description',
      'generalArea',
      'location',
      'startTime',
      'endTime',
      'recurrence'
    ])

    if (Object.keys(body).some(field => !allowedFields.has(field))) {
      return res.status(400).json({ message: 'Invalid task field', errors: [] })
    }

    if (Object.keys(body).length === 0) {
      return res.status(400).json({ message: 'No updates provided', errors: [] })
    }

    const task = await Task.findById(req.params.id).select('+location')

    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({
        message: 'You do not have access to this task',
        errors: []
      })
    }

    if (task.status !== 'Open') {
      return res.status(409).json({
        message: 'Only open tasks can be edited',
        errors: []
      })
    }

    const updates = {}

    if (Object.hasOwn(body, 'category')) {
      if (!isObjectId(body.category)) {
        return res.status(400).json({ message: 'Invalid category', errors: [] })
      }

      const activeCategory = await Category.findOne({
        _id: body.category,
        isActive: true,
        isDeleted: { $ne: true }
      })

      if (!activeCategory) {
        return res.status(400).json({
          message: 'Category is unavailable',
          errors: []
        })
      }

      updates.category = body.category
    }

    for (const field of ['description', 'generalArea', 'location']) {
      if (Object.hasOwn(body, field)) {
        if (typeof body[field] !== 'string' || !body[field].trim()) {
          return res.status(400).json({
            message: `Invalid ${field}`,
            errors: []
          })
        }

        updates[field] = body[field].trim()
      }
    }

    for (const field of ['startTime', 'endTime']) {
      if (Object.hasOwn(body, field)) {
        if (typeof body[field] !== 'string' || !body[field].trim()) {
          return res.status(400).json({
            message: `Invalid ${field}`,
            errors: []
          })
        }

        const value = new Date(body[field])

        if (Number.isNaN(value.getTime())) {
          return res.status(400).json({
            message: `Invalid ${field}`,
            errors: []
          })
        }

        updates[field] = value
      }
    }

    if (Object.hasOwn(body, 'recurrence')) {
      if (!TASK_RECURRENCES.includes(body.recurrence)) {
        return res.status(400).json({
          message: 'Invalid recurrence',
          errors: []
        })
      }

      updates.recurrence = body.recurrence
    }

    const startTime = updates.startTime ?? task.startTime
    const endTime = updates.endTime ?? task.endTime

    if (endTime <= startTime) {
      return res.status(400).json({
        message: 'End time must be after start time',
        errors: []
      })
    }

    const updatedTask = await Task.findOneAndUpdate(
      { _id: task._id, status: 'Open' },
      {
        $set: updates,
        $push: {
          history: {
            action: 'updated',
            previousStatus: 'Open',
            newStatus: 'Open',
            performedBy: req.user._id
          }
        }
      },
      { new: true, runValidators: true }
    )
      .select('+location')
      .populate('category', 'name slug')

    if (!updatedTask) {
      return res.status(409).json({
        message: 'Task is no longer open and cannot be edited',
        errors: []
      })
    }

    return res.status(200).json(updatedTask)
  } catch (error) {
    next(error)
  }
}

export async function cancelTask(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)

    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({
        message: 'You do not have access to this task',
        errors: []
      })
    }

    const cancellableStatuses = ['Open', 'Volunteer Requested']

    if (!cancellableStatuses.includes(task.status)) {
      return res.status(409).json({
        message: 'This task can no longer be cancelled',
        errors: []
      })
    }

    const previousStatus = task.status

    const cancelledTask = await Task.findOneAndUpdate(
      { _id: task._id, status: previousStatus },
      {
        $set: { status: 'Cancelled' },
        $push: {
          history: {
            action: 'cancelled',
            previousStatus,
            newStatus: 'Cancelled',
            performedBy: req.user._id
          }
        }
      },
      { new: true, runValidators: true }
    )

    if (!cancelledTask) {
      return res.status(409).json({
        message: 'Task status changed; refresh and try again',
        errors: []
      })
    }
    await notifyAdmins(
      'requestStatusUpdates',
      'Request Status Updated',
      'An assistance request has been cancelled.',
      req.user._id
    ).catch(error => {
      console.error('Notification failed:', error)
    })
    return res.status(200).json(cancelledTask)
  } catch (error) {
    next(error)
  }
}

export async function approveVolunteerRequest(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)

    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({
        message: 'You do not have access to this task',
        errors: []
      })
    }

    if (task.status !== 'Volunteer Requested' || !task.requestedVolunteer) {
      return res.status(409).json({
        message: 'There is no volunteer request to approve',
        errors: []
      })
    }

    const volunteer = await User.findById(task.requestedVolunteer)

    if (
      !volunteer ||
      volunteer.role !== 'volunteer' ||
      volunteer.accountStatus !== 'active' ||
      volunteer.volunteerApprovalStatus !== 'approved'
    ) {
      return res.status(409).json({
        message: 'The requesting volunteer is not approved',
        errors: []
      })
    }

    const approvedTask = await Task.findOneAndUpdate(
      {
        _id: task._id,
        status: 'Volunteer Requested',
        requestedVolunteer: task.requestedVolunteer
      },
      {
        $set: {
          assignedVolunteer: task.requestedVolunteer,
          status: 'Assigned'
        },
        $push: {
          history: {
            action: 'volunteer approved',
            previousStatus: 'Volunteer Requested',
            newStatus: 'Assigned',
            performedBy: req.user._id
          }
        }
      },
      { new: true, runValidators: true }
    )
      .populate('category', 'name slug')
      .populate('assignedVolunteer', 'fullName email')

    if (!approvedTask) {
      return res.status(409).json({
        message: 'The volunteer request changed; refresh and try again',
        errors: []
      })
    }
    await notifyAdmins(
      'requestStatusUpdates',
      'Request Status Updated',
      'An assistance request has been assigned to a volunteer.',
      req.user._id
    ).catch(error => {
      console.error('Notification failed:', error)
    })

    return res.status(200).json(approvedTask)
  } catch (error) {
    next(error)
  }
}

export async function declineVolunteerRequest(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID', errors: [] })
    }

    const task = await Task.findById(req.params.id)

    if (!task) {
      return res.status(404).json({ message: 'Task not found', errors: [] })
    }

    if (!(await canManageTask(task, req.user))) {
      return res.status(403).json({
        message: 'You do not have access to this task',
        errors: []
      })
    }

    if (task.status !== 'Volunteer Requested' || !task.requestedVolunteer) {
      return res.status(409).json({
        message: 'There is no volunteer request to decline',
        errors: []
      })
    }

    const requestedVolunteer = task.requestedVolunteer

    const declinedTask = await Task.findOneAndUpdate(
      {
        _id: task._id,
        status: 'Volunteer Requested',
        requestedVolunteer
      },
      {
        $set: {
          requestedVolunteer: null,
          status: 'Open'
        },
        $push: {
          history: {
            action: 'volunteer declined',
            previousStatus: 'Volunteer Requested',
            newStatus: 'Open',
            performedBy: req.user._id
          }
        }
      },
      { new: true, runValidators: true }
    )
      .populate('category', 'name slug')

    if (!declinedTask) {
      return res.status(409).json({
        message: 'The volunteer request changed; refresh and try again',
        errors: []
      })
    }
    await notifyAdmins(
      'requestStatusUpdates',
      'Request Status Updated',
      'A volunteer request has been declined.',
      req.user._id
    ).catch(error => {
      console.error('Notification failed:', error)
    })

    return res.status(200).json(declinedTask)
  } catch (error) {
    next(error)
  }
}
