import mongoose from 'mongoose'

export const TASK_STATUSES = [
  'Open',
  'Volunteer Requested',
  'Assigned',
  'In Progress',
  'Awaiting Review',
  'Completed',
  'Cancelled'
]

export const TASK_RECURRENCES = [
  'none',
  'daily',
  'weekly',
  'monthly'
]

const historySchema = new mongoose.Schema(
  {
    action: { type: String, required: true, trim: true },
    previousStatus: { type: String, enum: TASK_STATUSES },
    newStatus: { type: String, enum: TASK_STATUSES },
    performedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    timestamp: { type: Date, default: Date.now },
    note: { type: String, trim: true }
  },
  { _id: false }
)

const taskSchema = new mongoose.Schema(
  {
    senior: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    creator: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    category: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true
    },
    requestedVolunteer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    assignedVolunteer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    description: { type: String, required: true, trim: true },
    generalArea: { type: String, required: true, trim: true },
    // Private address: authorized controllers must explicitly select it.
    location: { type: String, required: true, trim: true, select: false },
    startTime: { type: Date, required: true },
    endTime: { type: Date, required: true },
    recurrence: {
      type: String,
      enum: TASK_RECURRENCES,
      default: 'none',
      required: true
    },
    status: {
      type: String,
      enum: TASK_STATUSES,
      default: 'Open',
      required: true,
      index: true
    },
    startedAt: { type: Date },
    completionNotes: { type: String, trim: true },
    // Store a private proof reference, never a public URL.
    completionPhoto: { type: String, trim: true, select: false },
    submittedAt: { type: Date },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    reviewedAt: { type: Date },
    rejectionReason: { type: String, trim: true },
    completedAt: { type: Date },
    creditedHours: { type: Number, min: 0, default: 0 },
    hoursCredited: { type: Boolean, default: false },
    safetyReviewFlag: { type: Boolean, default: false },
    history: { type: [historySchema], default: [] }
  },
  { timestamps: true }
)

taskSchema.pre('validate', function () {
  if (this.startTime && this.endTime && this.endTime <= this.startTime) {
    this.invalidate('endTime', 'End time must be after start time')
  }
})

const Task = mongoose.model('Task', taskSchema)

export default Task