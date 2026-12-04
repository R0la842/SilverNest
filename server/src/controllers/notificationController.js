import mongoose from 'mongoose'
import Notification from '../models/Notification.js'

export async function listNotifications(req, res, next) {
  try {
    const notifications = await Notification.find({ recipient: req.user._id })
      .sort({ createdAt: -1 })
      .limit(100)

    res.json({ notifications })
  } catch (err) {
    next(err)
  }
}

export async function markNotificationRead(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID', errors: [] })
    }

    const notification = await Notification.findOne({
      _id: req.params.id,
      recipient: req.user._id,
    })

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found', errors: [] })
    }

    notification.isRead = true
    await notification.save()

    res.json({ notification })
  } catch (err) {
    next(err)
  }
}

export async function acknowledgeAlert(req, res, next) {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID', errors: [] })
    }

    const notification = await Notification.findOne({
      _id: req.params.id,
      recipient: req.user._id,
    })

    if (!notification) {
      return res.status(404).json({ message: 'Notification not found', errors: [] })
    }

    if (!notification.requiresAcknowledgement) {
      return res.status(400).json({
        message: 'This notification does not require acknowledgement',
        errors: [],
      })
    }

    notification.isRead = true
    notification.acknowledgedAt = new Date()
    notification.acknowledgedBy = req.user._id
    await notification.save()

    res.json({ notification })
  } catch (err) {
    next(err)
  }
}