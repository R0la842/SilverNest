import CaregiverLink from '../models/CaregiverLink.js'
import User from '../models/User.js'

const isObjectId = value =>
  typeof value === 'string' && /^[a-fA-F0-9]{24}$/.test(value)

export async function getMyCaregiverLinks(req, res, next) {
  try {
    const filter = req.user.role === 'senior'
      ? { senior: req.user._id }
      : { caregiver: req.user._id }

    const links = await CaregiverLink.find(filter)
      .populate('senior', 'fullName email generalArea')
      .populate('caregiver', 'fullName email')
      .sort({ createdAt: -1 })

    return res.status(200).json(links)
  } catch (error) {
    next(error)
  }
}

export async function requestCaregiverLink(req, res, next) {
  try {
    const { seniorEmail } = req.body ?? {}

    if (
      typeof seniorEmail !== 'string' ||
      !seniorEmail.trim() ||
      seniorEmail.trim().length > 254
    ) {
      return res.status(400).json({
        message: 'A valid senior email is required',
        errors: []
      })
    }

    const senior = await User.findOne({
      email: seniorEmail.trim().toLowerCase(),
      role: 'senior',
      accountStatus: 'active'
    })

    if (!senior) {
      return res.status(404).json({
        message: 'Active senior account not found',
        errors: []
      })
    }

    const existingLink = await CaregiverLink.findOne({
      senior: senior._id,
      caregiver: req.user._id,
      status: { $in: ['pending', 'active'] }
    })

    if (existingLink) {
      return res.status(409).json({
        message: 'A pending or active link already exists',
        errors: []
      })
    }

    const link = await CaregiverLink.create({
      senior: senior._id,
      caregiver: req.user._id,
      requester: req.user._id,
      status: 'pending'
    })

    await link.populate([
      { path: 'senior', select: 'fullName email generalArea' },
      { path: 'caregiver', select: 'fullName email' }
    ])

    return res.status(201).json(link)
  } catch (error) {
    next(error)
  }
}

export async function consentToCaregiverLink(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid caregiver link ID',
        errors: []
      })
    }

    const link = await CaregiverLink.findOneAndUpdate(
      {
        _id: req.params.id,
        senior: req.user._id,
        status: 'pending'
      },
      {
        $set: {
          status: 'active',
          consentedAt: new Date(),
          revokedAt: null
        }
      },
      { new: true, runValidators: true }
    )
      .populate('senior', 'fullName email generalArea')
      .populate('caregiver', 'fullName email')

    if (!link) {
      return res.status(404).json({
        message: 'Pending caregiver link not found',
        errors: []
      })
    }

    return res.status(200).json(link)
  } catch (error) {
    next(error)
  }
}

export async function revokeCaregiverLink(req, res, next) {
  try {
    if (!isObjectId(req.params.id)) {
      return res.status(400).json({
        message: 'Invalid caregiver link ID',
        errors: []
      })
    }

    const link = await CaregiverLink.findOneAndUpdate(
      {
        _id: req.params.id,
        status: { $in: ['pending', 'active'] },
        $or: [
          { senior: req.user._id },
          { caregiver: req.user._id }
        ]
      },
      {
        $set: {
          status: 'revoked',
          revokedAt: new Date()
        }
      },
      { new: true, runValidators: true }
    )
      .populate('senior', 'fullName email generalArea')
      .populate('caregiver', 'fullName email')

    if (!link) {
      return res.status(404).json({
        message: 'Pending or active caregiver link not found',
        errors: []
      })
    }

    return res.status(200).json(link)
  } catch (error) {
    next(error)
  }
}