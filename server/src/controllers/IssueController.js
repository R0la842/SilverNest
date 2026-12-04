import Issue, {
    ISSUE_STATUSES,
    ISSUE_PRIORITIES
} from "../models/Issue.js";

import User from "../models/User.js";

const validId = (id) =>
    typeof id === "string" &&
    /^[a-fA-F0-9]{24}$/.test(id);

// 1. Create a new issue
export async function createIssue(req, res, next) {
    try {
        const { description, reportedUser, task } = req.body ?? {};

        if (
            typeof description !== "string" ||
            !description.trim() ||
            description.trim().length > 2000
        ) {
            return res.status(400).json({
                message: "Invalid issue description",
                errors: []
            });
        }

        for (const id of [reportedUser, task]) {
            if (id !== undefined && !validId(id)) {
                return res.status(400).json({
                    message: "Invalid reference ID",
                    errors: []
                });
            }
        }

        if (reportedUser && !await User.exists({ _id: reportedUser })) {
            return res.status(404).json({
                message: "Reported user not found",
                errors: []
            });
        }

        const issue = await Issue.create({
            reportedBy: req.user.id,
            reportedUser,
            task,
            description: description.trim()
        });

        res.status(201).json(issue);

    } catch (error) {
        next(error);
    }
}

// 2. Get all reported issues
export async function getIssues(req, res, next) {
    try {
        const { search, status, priority } = req.query;

        const filter = {};

        if (status !== undefined) {
            if (!ISSUE_STATUSES.includes(status)) {
                return res.status(400).json({
                    message: "Invalid issue status",
                    errors: []
                });
            }

            filter.status = status;
        }

        if (priority !== undefined) {
            if (!ISSUE_PRIORITIES.includes(priority)) {
                return res.status(400).json({
                    message: "Invalid issue priority",
                    errors: []
                });
            }

            filter.priority = priority;
        }

        if (search !== undefined) {
            if (
                typeof search !== "string" ||
                search.trim().length > 50
            ) {
                return res.status(400).json({
                    message: "Invalid search",
                    errors: []
                });
            }

            const escaped = search.trim()
                .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

            filter.description = {
                $regex: escaped,
                $options: "i"
            };
        }

        const issues = await Issue.find(filter)
            .populate("reportedBy", "fullName email role")
            .populate("reportedUser", "fullName email role")
            .sort({ createdAt: -1 });

        res.status(200).json(issues);

    } catch (error) {
        next(error);
    }
}

// 3. Get issue details
export async function getIssueById(req, res, next) {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                message: "Invalid issue ID",
                errors: []
            });
        }

        const issue = await Issue.findById(id)
            .populate("reportedBy", "fullName email role")
            .populate("reportedUser", "fullName email role")
            .populate("notes.addedBy", "fullName");

        if (!issue) {
            return res.status(404).json({
                message: "Issue not found",
                errors: []
            });
        }

        res.status(200).json(issue);

    } catch (error) {
        next(error);
    }
}

// 4. Update issue status or priority
export async function updateIssue(req, res, next) {
    try {
        const { id } = req.params;
        const { status, priority } = req.body ?? {};

        if (!validId(id)) {
            return res.status(400).json({
                message: "Invalid issue ID",
                errors: []
            });
        }

        const updates = {};

        if (status !== undefined) {
            if (!ISSUE_STATUSES.includes(status)) {
                return res.status(400).json({
                    message: "Invalid issue status",
                    errors: []
                });
            }

            updates.status = status;
        }

        if (priority !== undefined) {
            if (!ISSUE_PRIORITIES.includes(priority)) {
                return res.status(400).json({
                    message: "Invalid issue priority",
                    errors: []
                });
            }

            updates.priority = priority;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No valid fields to update",
                errors: []
            });
        }

        const issue = await Issue.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        )
            .populate("reportedBy", "fullName email role")
            .populate("reportedUser", "fullName email role")
            .populate("notes.addedBy", "fullName");

        if (!issue) {
            return res.status(404).json({
                message: "Issue not found",
                errors: []
            });
        }

        res.status(200).json(issue);

    } catch (error) {
        next(error);
    }
}

// 5. Add an admin note
export async function addIssueNote(req, res, next) {
    try {
        const { id } = req.params;
        const { text } = req.body ?? {};

        if (!validId(id)) {
            return res.status(400).json({
                message: "Invalid issue ID",
                errors: []
            });
        }

        if (
            typeof text !== "string" ||
            !text.trim() ||
            text.trim().length > 1000
        ) {
            return res.status(400).json({
                message: "Invalid note",
                errors: []
            });
        }

        const issue = await Issue.findByIdAndUpdate(
            id,
            {
                $push: {
                    notes: {
                        text: text.trim(),
                        addedBy: req.user.id
                    }
                }
            },
            {
                new: true,
                runValidators: true
            }
        )
            .populate("reportedBy", "fullName email role")
            .populate("reportedUser", "fullName email role")
            .populate("notes.addedBy", "fullName");

        if (!issue) {
            return res.status(404).json({
                message: "Issue not found",
                errors: []
            });
        }

        res.status(200).json(issue);

    } catch (error) {
        next(error);
    }
}