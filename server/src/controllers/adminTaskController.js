import Task, { TASK_STATUSES } from '../models/Task.js'

const isObjectId = value =>
  typeof value === 'string' && /^[a-fA-F0-9]{24}$/.test(value)

const taskDetails = query => query
  .select('+location')
  .populate('senior', 'fullName email')
  .populate('creator', 'fullName email role')
  .populate('category', 'name slug')
  .populate('requestedVolunteer', 'fullName email role')
  .populate('assignedVolunteer', 'fullName email role')

export async function getAdminTasks(req, res, next) {
  try {
    const status = req.query.status
    const page = Number(req.query.page ?? 1)
    const limit = Number(req.query.limit ?? 20)

    if (
      status !== undefined &&
      (typeof status !== 'string' || !TASK_STATUSES.includes(status))
    ) {
      return res.status(400).json({
        message: 'Invalid task status filter',
        errors: []
      })
    }

    if (!Number.isInteger(page) || page < 1) {
      return res.status(400).json({
        message: 'Page must be a positive integer',
        errors: []
      })
    }

    if (!Number.isInteger(limit) || limit < 1 || limit > 100) {
      return res.status(400).json({
        message: 'Limit must be between 1 and 100',
        errors: []
      })
    }

    const filter = status ? { status } : {}
    const skip = (page - 1) * limit

    const [tasks, total] = await Promise.all([
      taskDetails(Task.find(filter))
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit),
      Task.countDocuments(filter)
    ])

    return res.status(200).json({
      tasks,
      page,
      limit,
      total,
      pages: Math.ceil(total / limit)
    })
  } catch (error) {
    next(error)
  }
}

export async function getAdminTaskById(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: []
      })
    }

    const task = await taskDetails(Task.findById(req.params.id))

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: []
      })
    }

    return res.status(200).json(task)
  } catch (error) {
    next(error)
  }
}

export async function cancelAdminTask(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid task ID',
        errors: []
      })
    }

    const task = await Task.findById(req.params.id)

    if (!task) {
      return res.status(404).json({
        message: 'Task not found',
        errors: []
      })
    }

    if (['Completed', 'Cancelled'].includes(task.status)) {
      return res.status(409).json({
        message: 'This task is already completed or cancelled',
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
            action: 'admin cancelled task',
            previousStatus,
            newStatus: 'Cancelled',
            performedBy: req.user._id,
            note: 'Cancelled by an administrator'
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

    return res.status(200).json(cancelledTask)
  } catch (error) {
    next(error)
  }
}