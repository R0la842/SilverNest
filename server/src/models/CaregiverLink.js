import mongoose from 'mongoose'

export const CAREGIVER_LINK_STATUSES = [
  'pending',
  'active',
  'revoked'
]

const caregiverLinkSchema = new mongoose.Schema(
  {
    senior: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    caregiver: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    requester: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    status: {
      type: String,
      enum: CAREGIVER_LINK_STATUSES,
      default: 'pending',
      required: true
    },
    consentedAt: { type: Date },
    revokedAt: { type: Date }
  },
  { timestamps: true }
)

caregiverLinkSchema.index({ senior: 1, status: 1 })
caregiverLinkSchema.index({ caregiver: 1, status: 1 })

const CaregiverLink = mongoose.model(
  'CaregiverLink',
  caregiverLinkSchema
)

export default CaregiverLink