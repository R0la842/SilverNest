
import CheckIn from '../models/CheckIn.js'
import User from '../models/User.js'
import CaregiverLink from '../models/CaregiverLink.js'
import notify from '../services/notify.js'

const VALID_STATUSES = [
  'Doing Well',
  'Need a Call',
  'Urgent Help'
]

// POST /api/check-ins
export const createCheckIn = async (req, res, next) => {
  try {
    const { status, confirmed } = req.body
    const seniorId = req.user._id

    // 1. Check user role
    if (req.user.role !== 'senior') {
      return res.status(403).json({
        message: 'Only seniors can submit check-ins',
        errors: []
      })
    }

    // 2. Validate check-in status
    if (!VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        message: 'Invalid check-in status',
        errors: []
      })
    }

    // 3. Require confirmation for urgent help
    if (status === 'Urgent Help' && confirmed !== true) {
      return res.status(400).json({
        message: 'Urgent help requires confirmation',
        errors: []
      })
    }

    // 4. Generate the current Saudi calendar date
    const date = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Riyadh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date())

    // 5. Prevent duplicate regular check-ins
    if (status !== 'Urgent Help') {
      const existingCheckIn = await CheckIn.findOne({
        senior: seniorId,
        date,
        status: { $ne: 'Urgent Help' }
      })

      if (existingCheckIn) {
        return res.status(409).json({
          message: 'You have already checked in today',
          errors: []
        })
      }
    }

    // 6. Save check-in to MongoDB
    const checkIn = await CheckIn.create({
      senior: seniorId,
      status,
      date,
      confirmed: confirmed === true
    })

    // 7. Send notifications when help is needed
    if (status !== 'Doing Well') {
      const links = await CaregiverLink.find({
        senior: seniorId,
        status: 'active'
      })

      const admins = await User.find({
        role: 'admin',
        accountStatus: 'active'
      }).select('_id')

      const recipients = new Set([
        ...links.map(link => String(link.caregiver)),
        ...admins.map(admin => String(admin._id))
      ])

      for (const recipient of recipients) {
        await notify({
          recipient,
          sender: seniorId,
          title: status,
          message: `A senior submitted a wellness check-in: ${status}`,
          type: 'wellness',
          isSafetyAlert: status === 'Urgent Help'
        })
      }
    }

    // 8. Return successful response
    return res.status(201).json({
      message: 'Check-in submitted successfully',
      checkIn
    })

  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        message: 'Duplicate daily check-in',
        errors: []
      })
    }

    next(error)
  }
}


// GET /api/check-ins
export const getCheckIns = async (req, res, next) => {
  try {
    let filter = {}

    // Seniors can only see their own check-ins
    if (req.user.role === 'senior') {
      filter.senior = req.user._id
    }

    // Caregivers can only see linked seniors
    else if (req.user.role === 'caregiver') {
      const links = await CaregiverLink.find({
        caregiver: req.user._id,
        status: 'active'
      })

      filter.senior = {
        $in: links.map(link => link.senior)
      }
    }

    // Admins can access all check-ins
    else if (req.user.role !== 'admin') {
      return res.status(403).json({
        message: 'Access denied',
        errors: []
      })
    }

    const checkIns = await CheckIn.find(filter)
      .sort({ createdAt: -1 })

    return res.status(200).json({
      checkIns
    })

  } catch (error) {
    next(error)
  }
}
