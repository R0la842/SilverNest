
import mongoose from 'mongoose'
import Notification from '../models/Notification.js'

// GET /api/notifications
// Get all notifications for the logged-in user
export const getNotifications = async (req, res, next) => {
  try {
    const userId = req.user._id

    const notifications = await Notification.find({
      recipient: userId
    }).sort({ createdAt: -1 })

    return res.status(200).json({
      notifications
    })

  } catch (error) {
    next(error)
  }
}


// PATCH /api/notifications/:id/read
// Mark a notification as read
export const markAsRead = async (req, res, next) => {
  try {
    const { id } = req.params
    const userId = req.user._id

    // Validate notification ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid notification ID',
        errors: []
      })
    }

    // Find and update only the user's notification
    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        recipient: userId
      },
      {
        $set: { isRead: true }
      },
      {
        new: true,
        runValidators: true
      }
    )

    if (!notification) {
      return res.status(404).json({
        message: 'Notification not found',
        errors: []
      })
    }

    return res.status(200).json({
      message: 'Notification marked as read',
      notification
    })

  } catch (error) {
    next(error)
  }
}


// PATCH /api/notifications/:id/acknowledge
// Acknowledge a safety alert
export const acknowledgeNotification = async (req, res, next) => {
  try {
    const { id } = req.params
    const userId = req.user._id

    // Validate notification ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        message: 'Invalid notification ID',
        errors: []
      })
    }

    // Acknowledge the safety alert only once
    const notification = await Notification.findOneAndUpdate(
      {
        _id: id,
        recipient: userId,
        isSafetyAlert: true,
        isAcknowledged: false
      },
      {
        $set: {
          isRead: true,
          isAcknowledged: true,
          acknowledgedAt: new Date()
        }
      },
      {
        new: true,
        runValidators: true
      }
    )

    if (!notification) {
      const existing = await Notification.findOne({
        _id: id,
        recipient: userId
      })

      if (!existing) {
        return res.status(404).json({
          message: 'Notification not found',
          errors: []
        })
      }

      if (!existing.isSafetyAlert) {
        return res.status(400).json({
          message: 'Only safety alerts require acknowledgment',
          errors: []
        })
      }

      return res.status(409).json({
        message: 'Safety alert already acknowledged',
        errors: []
      })
    }

    return res.status(200).json({
      message: 'Safety alert acknowledged successfully',
      notification
    })

  } catch (error) {
    next(error)
  }
}
