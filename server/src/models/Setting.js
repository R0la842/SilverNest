import mongoose from "mongoose";

const settingSchema = new mongoose.Schema({
    key: {
        type: String,
        default: "platform",
        unique: true,
        required: true
    },
    newAssistanceRequests: {
        type: Boolean,
        default: true
    },
    volunteerApplications: {
        type: Boolean,
        default: true
    },
    reportedIssues: {
        type: Boolean,
        default: true
    },
    requestStatusUpdates: {
        type: Boolean,
        default: false
    },
    weeklyEmailSummary: {
        type: Boolean,
        default: true
    }
}, { timestamps: true });

const Setting = mongoose.model("Setting", settingSchema);

export default Setting;