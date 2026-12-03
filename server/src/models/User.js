import mongoose from 'mongoose'

export const ROLES = ['senior', 'caregiver', 'volunteer', 'admin']
export const ACCOUNT_STATUSES = ['active', 'blocked', 'deactivated']
export const VOLUNTEER_APPROVAL_STATUSES = ['pending', 'approved', 'rejected', 'suspended']
export const LANGUAGES = ['en', 'ar']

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
    generalArea: { type: String, trim: true },
    emergencyContact: { type: String, trim: true },
    preferences: {
      language: { type: String, enum: LANGUAGES, default: 'en' },
      notifyByEmail: { type: Boolean, default: true },
    },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, required: true },
    accountStatus: { type: String, enum: ACCOUNT_STATUSES, default: 'active' },
    emailVerified: { type: Boolean, default: false },
    volunteerApprovalStatus: {
      type: String,
      enum: VOLUNTEER_APPROVAL_STATUSES,
      default: undefined,
    },
    // Private verification document metadata (never a public URL).
    // Hidden by default; admin code must use .select('+verificationDocument').
    verificationDocument: {
      type: {
        storageKey: String,
        originalName: String,
        mimeType: String,
        size: Number,
        uploadedAt: Date,
      },
      select: false,
      default: undefined,
    },
    // For the future verified email-change flow.
    pendingEmail: { type: String, lowercase: true, trim: true, select: false },
    // Marks synthetic seeded accounts.
    isDemo: { type: Boolean, default: false },
    activationTokenHash: { type: String, select: false },
    activationTokenExpires: { type: Date, select: false },
  },
  { timestamps: true }
)

// Volunteers start as pending. Everyone else has no approval status.
userSchema.pre('validate', function () {
  if (this.role === 'volunteer' && !this.volunteerApprovalStatus) {
    this.volunteerApprovalStatus = 'pending'
  }
  if (this.role !== 'volunteer') {
    this.volunteerApprovalStatus = undefined
  }
})

export default mongoose.model('User', userSchema)

