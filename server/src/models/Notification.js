import mongoose from 'mongoose'

export const NOTIFICATION_TYPES = [
  'wellness_alert',
  'safety_alert',
  'task_update',
  'system',
]

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    type: {
      type: String,
      enum: NOTIFICATION_TYPES,
      default: 'system',
    },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    relatedTask: { type: mongoose.Schema.Types.ObjectId, ref: 'Task' },
    relatedCheckIn: { type: mongoose.Schema.Types.ObjectId, ref: 'CheckIn' },
    isRead: { type: Boolean, default: false },
    requiresAcknowledgement: { type: Boolean, default: false },
    acknowledgedAt: { type: Date },
    acknowledgedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
)

export default mongoose.model('Notification', notificationSchema)