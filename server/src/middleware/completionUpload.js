import CheckIn, { CHECKIN_STATUSES } from '../models/CheckIn.js'
import CaregiverLink from '../models/CaregiverLink.js'
import User from '../models/User.js'
import { notify } from '../services/notificationService.js'

function getTodayKey() {
  return new Date().toISOString().split('T')[0]
}

export async function createCheckIn(req, res, next) {
  try {
    const { status, notes, urgentConfirmed } = req.body

    if (!status || !CHECKIN_STATUSES.includes(status)) {
      return res.status(400).json({
        message: 'Invalid check-in status',
        errors: [
          {
            field: 'status',
            message: `Status must be one of: ${CHECKIN_STATUSES.join(', ')}`,
          },
        ],
      })
    }

    if (status === 'Urgent Help' && urgentConfirmed !== true) {
      return res.status(400).json({
        message: 'Urgent help requires explicit confirmation',
        errors: [
          {
            field: 'urgentConfirmed',
            message: 'Please confirm urgent help before submitting',
          },
        ],
      })
    }

    const dateKey = getTodayKey()
    const existing = await CheckIn.findOne({ senior: req.user._id, dateKey })
    if (existing) {
      return res.status(409).json({
        message: 'You have already submitted your wellness check-in for today',
        errors: [],
      })
    }

    const checkIn = await CheckIn.create({
      senior: req.user._id,
      status,
      notes: notes ? String(notes).trim() : undefined,
      urgentConfirmed: status === 'Urgent Help',
      dateKey,
    })

    if (status === 'Urgent Help' || status === 'Need a Call') {
      const isUrgent = status === 'Urgent Help'
      const [admins, links] = await Promise.all([
        User.find({ role: 'admin', accountStatus: 'active' }).select('_id'),
        CaregiverLink.find({ senior: req.user._id, status: 'active' }).select('caregiver'),
      ])

      const recipientIds = new Set([
        ...admins.map((a) => String(a._id)),
        ...links.map((l) => String(l.caregiver)),
      ])

      await Promise.all(
        [...recipientIds].map((recipientId) =>
          notify({
            recipient: recipientId,
            sender: req.user._id,
            type: isUrgent ? 'safety_alert' : 'wellness_alert',
            title: isUrgent
              ? `URGENT: Wellness alert from ${req.user.fullName}`
              : `Wellness follow-up requested by ${req.user.fullName}`,
            message:
              notes?.trim() ||
              `${req.user.fullName} reported status "${status}" in their daily check-in.`,
            relatedCheckIn: checkIn._id,
            requiresAcknowledgement: isUrgent,
          })
        )
      )
    }

    res.status(201).json({ checkIn })
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({
        message: 'You have already submitted your wellness check-in for today',
        errors: [],
      })
    }
    next(err)
  }
}

export async function listCheckIns(req, res, next) {
  try {
    const filter = {}

    if (req.user.role === 'senior') {
      filter.senior = req.user._id
    } else if (req.user.role === 'caregiver') {
      const links = await CaregiverLink.find({
        caregiver: req.user._id,
        status: 'active',
      }).select('senior')
      const linkedSeniorIds = links.map((l) => l.senior)
      filter.senior = { $in: linkedSeniorIds }
    } else if (req.user.role === 'admin') {
      if (req.query.seniorId) filter.senior = req.query.seniorId
    } else {
      return res.status(403).json({
        message: 'You do not have permission to view check-ins',
        errors: [],
      })
    }

    const checkIns = await CheckIn.find(filter)
      .populate('senior', 'fullName generalArea phone')
      .sort({ createdAt: -1 })
      .limit(100)

    res.json({ checkIns })
  } catch (err) {
    next(err)
  }
}