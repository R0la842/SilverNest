import Category from '../models/Category.js'
import CaregiverLink from '../models/CaregiverLink.js'
import Task, { TASK_RECURRENCES } from '../models/Task.js'

const isObjectId = value =>
  typeof value === 'string' && /^[a-fA-F0-9]{24}$/.test(value)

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

    const tasks = await Task.find({
      senior: { $in: seniorIds }
    })
      .populate('category', 'name slug')
      .sort({ startTime: 1 })

    return res.status(200).json(tasks)
  } catch (error) {
    next(error)
  }
}

export async function getTaskById(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: []
      })
    }

    const task = await Task.findById(req.params.id)
      .select('+location')
      .populate('category', 'name slug')

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: []
      })
    }

    const isSenior = task.senior.equals(req.user._id)

    if (isSenior) {
      return res.status(200).json(task)
    }

    const activeLink = await CaregiverLink.exists({
      senior: task.senior,
      caregiver: req.user._id,
      status: 'active'
    })

    if (!activeLink) {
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

    if (req.user.role === 'caregiver') {
      allowedFields.add('senior')
    }

    if (Object.keys(body).some(field => !allowedFields.has(field))) {
      return res.status(400).json({
        message: 'Invalid task field',
        errors: []
      })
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
      return res.status(400).json({
        message: 'Invalid task data',
        errors: []
      })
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

    return res.status(201).json(task)
  } catch (error) {
    next(error)
  }
}