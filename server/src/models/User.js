import mongoose from 'mongoose'

export const ROLES = ['senior', 'caregiver', 'volunteer', 'admin']
export const ACCOUNT_STATUSES = ['active', 'blocked', 'deactivated']
export const VOLUNTEER_APPROVAL_STATUSES = ['pending', 'approved', 'rejected', 'suspended']

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    phone: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false }, // scrambled version of password
    role: { type: String, enum: ROLES, required: true },
    accountStatus: { type: String, enum: ACCOUNT_STATUSES, default: 'active' },
    emailVerified: { type: Boolean, default: false },
    volunteerApprovalStatus: {
      type: String,
      enum: VOLUNTEER_APPROVAL_STATUSES,
      default: undefined,
    },
  },
  { timestamps: true }
)

// Volunteers start as pending. Everyone else has no approval status.
userSchema.pre('validate', function (next) {
  if (this.role === 'volunteer' && !this.volunteerApprovalStatus) {
    this.volunteerApprovalStatus = 'pending'
  }
  if (this.role !== 'volunteer') {
    this.volunteerApprovalStatus = undefined
  }
  next()
})

export default mongoose.model('User', userSchema)