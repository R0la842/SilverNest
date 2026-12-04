import mongoose from "mongoose";

export const ISSUE_STATUSES = [
    "open",
    "in-review",
    "resolved",
    "dismissed"
];

export const ISSUE_PRIORITIES = [
    "low",
    "medium",
    "high"
];

const issueSchema = new mongoose.Schema({

    reportedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    reportedUser: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User"
    },

    task: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Task"
    },

    description: {
        type: String,
        required: true,
        trim: true,
        maxlength: 2000
    },

    priority: {
        type: String,
        enum: ISSUE_PRIORITIES,
        default: "medium"
    },

    status: {
        type: String,
        enum: ISSUE_STATUSES,
        default: "open"
    },

    notes: [{
        text: {
            type: String,
            required: true,
            trim: true,
            maxlength: 1000
        },

        addedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        },

        createdAt: {
            type: Date,
            default: Date.now
        }
    }]

}, { timestamps: true });

export default mongoose.model("Issue", issueSchema);