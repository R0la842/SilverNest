import Notification from '../models/Notification.js'

export async function notify({
  recipient,
  sender = undefined,
  type = 'system',
  title,
  message,
  relatedTask = undefined,
  relatedCheckIn = undefined,
  requiresAcknowledgement = false,
}) {
  return Notification.create({
    recipient,
    sender,
    type,
    title,
    message,
    relatedTask,
    relatedCheckIn,
    requiresAcknowledgement,
  })
}