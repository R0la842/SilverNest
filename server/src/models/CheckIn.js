import mongoose from 'mongoose'

export const CHECKIN_STATUSES = ['Doing Well', 'Need a Call', 'Urgent Help']

const checkInSchema = new mongoose.Schema(
  {
    senior: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    status: {
      type: String,
      enum: CHECKIN_STATUSES,
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    urgentConfirmed: {
      type: Boolean,
      default: false,
    },
    // Format: YYYY-MM-DD to enforce one check-in per senior per day
    dateKey: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
)

// Prevent duplicate daily check-ins for the same senior
checkInSchema.index({ senior: 1, dateKey: 1 }, { unique: true })

export default mongoose.model('CheckIn', checkInSchema)