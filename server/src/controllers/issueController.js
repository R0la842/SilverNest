import Issue, {
  ISSUE_STATUSES,
  ISSUE_PRIORITIES
} from '../models/Issue.js'
import Task from '../models/Task.js'
import User from '../models/User.js'
import CaregiverLink from '../models/CaregiverLink.js'
import { notifyAdmins } from '../services/notificationService.js'

const validId = id =>
  typeof id === 'string' && /^[a-fA-F0-9]{24}$/.test(id)

function populateIssue(query) {
  return query
    .populate('reportedBy', 'fullName email role')
    .populate('reportedUser', 'fullName email role')
    .populate({
      path: 'task',
      select: 'description generalArea status startTime endTime category',
      populate: { path: 'category', select: 'name slug' }
    })
    .populate('notes.addedBy', 'fullName')
}

export async function createIssue(req, res, next) {
  try {
    const { description, reportedUser, task } = req.body ?? {}

    if (
      typeof description !== 'string' ||
      !description.trim() ||
      description.trim().length > 2000
    ) {
      return res.status(400).json({
        message: 'Invalid issue description',
        errors: []
      })
    }

    for (const id of [reportedUser, task]) {
      if (id !== undefined && !validId(id)) {
        return res.status(400).json({
          message: 'Invalid reference ID',
          errors: []
        })
      }
    }

    if (reportedUser && !await User.exists({ _id: reportedUser })) {
      return res.status(404).json({
        message: 'Reported user not found',
        errors: []
      })
    }

    if (task) {
      const linkedTask = await Task.findById(task)

      if (!linkedTask) {
        return res.status(404).json({
          message: 'Linked task not found',
          errors: []
        })
      }

      const userId = String(req.user.id)

      const isParticipant = [
        linkedTask.senior,
        linkedTask.creator,
        linkedTask.assignedVolunteer,
        linkedTask.requestedVolunteer
      ].some(id => id && String(id) === userId)

      const isLinkedCaregiver =
        req.user.role === 'caregiver' &&
        await CaregiverLink.exists({
          senior: linkedTask.senior,
          caregiver: userId,
          status: 'active'
        })

      if (!isParticipant && !isLinkedCaregiver) {
        return res.status(403).json({
          message: 'You do not have access to this task',
          errors: []
        })
      }
    }

    const created = await Issue.create({
      reportedBy: req.user.id,
      reportedUser,
      task,
      description: description.trim()
    })

    await notifyAdmins(
      'reportedIssues',
      'New Reported Issue',
      'A new issue has been reported and requires admin review.',
      req.user.id
    ).catch(error => {
      console.error('Notification failed:', error)
    })

    const issue = await populateIssue(Issue.findById(created._id))

    return res.status(201).json(issue)
  } catch (error) {
    next(error)
  }
}

export async function getIssues(req, res, next) {
  try {
    const { search, status, priority } = req.query
    const filter = {}

    if (status !== undefined) {
      if (!ISSUE_STATUSES.includes(status)) {
        return res.status(400).json({
          message: 'Invalid issue status',
          errors: []
        })
      }
      filter.status = status
    }

    if (priority !== undefined) {
      if (!ISSUE_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          message: 'Invalid issue priority',
          errors: []
        })
      }
      filter.priority = priority
    }

    if (search !== undefined) {
      if (typeof search !== 'string' || search.trim().length > 50) {
        return res.status(400).json({
          message: 'Invalid search',
          errors: []
        })
      }

      const escaped = search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
      filter.description = { $regex: escaped, $options: 'i' }
    }

    const issues = await populateIssue(
      Issue.find(filter).sort({ createdAt: -1 })
    )

    return res.status(200).json(issues)
  } catch (error) {
    next(error)
  }
}

export async function getIssueById(req, res, next) {
  try {
    const { id } = req.params

    if (!validId(id)) {
      return res.status(400).json({
        message: 'Invalid issue ID',
        errors: []
      })
    }

    const issue = await populateIssue(Issue.findById(id))

    if (!issue) {
      return res.status(404).json({
        message: 'Issue not found',
        errors: []
      })
    }

    return res.status(200).json(issue)
  } catch (error) {
    next(error)
  }
}

export async function updateIssue(req, res, next) {
  try {
    const { id } = req.params
    const { status, priority } = req.body ?? {}

    if (!validId(id)) {
      return res.status(400).json({
        message: 'Invalid issue ID',
        errors: []
      })
    }

    const updates = {}

    if (status !== undefined) {
      if (!ISSUE_STATUSES.includes(status)) {
        return res.status(400).json({
          message: 'Invalid issue status',
          errors: []
        })
      }
      updates.status = status
    }

    if (priority !== undefined) {
      if (!ISSUE_PRIORITIES.includes(priority)) {
        return res.status(400).json({
          message: 'Invalid issue priority',
          errors: []
        })
      }
      updates.priority = priority
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        message: 'No valid fields to update',
        errors: []
      })
    }

    const issue = await populateIssue(
      Issue.findByIdAndUpdate(id, { $set: updates }, {
        new: true,
        runValidators: true
      })
    )

    if (!issue) {
      return res.status(404).json({
        message: 'Issue not found',
        errors: []
      })
    }

    return res.status(200).json(issue)
  } catch (error) {
    next(error)
  }
}

export async function addIssueNote(req, res, next) {
  try {
    const { id } = req.params
    const { text } = req.body ?? {}

    if (!validId(id)) {
      return res.status(400).json({
        message: 'Invalid issue ID',
        errors: []
      })
    }

    if (typeof text !== 'string' || !text.trim() || text.trim().length > 1000) {
      return res.status(400).json({
        message: 'Invalid note',
        errors: []
      })
    }

    const issue = await populateIssue(
      Issue.findByIdAndUpdate(id, {
        $push: {
          notes: {
            text: text.trim(),
            addedBy: req.user.id
          }
        }
      }, {
        new: true,
        runValidators: true
      })
    )

    if (!issue) {
      return res.status(404).json({
        message: 'Issue not found',
        errors: []
      })
    }

    return res.status(200).json(issue)
  } catch (error) {
    next(error)
  }
}