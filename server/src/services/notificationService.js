
import Notification from "../models/Notification.js";

// Create and store a notification
export const notify = async ({
  recipient,
  sender = null,
  title,
  message,
  type = "system",
  task = null,
  isSafetyAlert = false,
}) => {
  // Validate required fields
  if (!recipient || !title?.trim() || !message?.trim()) {
    throw new Error(
      "Recipient, title, and message are required."
    );
  }

  // Create notification in MongoDB
  const notification = await Notification.create({
    recipient,
    sender,
    title,
    message,
    type,
    task,
    isRead: false,
    isSafetyAlert: isSafetyAlert || type === "safety",
    isAcknowledged: false,
    acknowledgedAt: null,
  });

  return notification;
};

export default notify;
