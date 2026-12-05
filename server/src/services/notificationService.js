import Notification from '../models/Notification.js'
import Setting from '../models/Setting.js'
import User from '../models/User.js'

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
export async function notifyAdmins(settingKey, title, message, sender) {
    const settings = await Setting.findOneAndUpdate(
        { key: "platform" },
        { $setOnInsert: { key: "platform" } },
        {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true
        }
    );

    if (settings[settingKey] !== true) {
        return;
    }

    const admins = await User.find({ role: "admin" }).select("_id");

    await Promise.all(
        admins.map(admin =>
            notify({
                recipient: admin._id,
                sender,
                type: "system",
                title,
                message
            })
        )
    );
}