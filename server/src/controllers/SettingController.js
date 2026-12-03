import Setting from "../models/Setting.js";
export async function getSettings(req, res, next) {
    try {
        const settings = await Setting.findOne({ key: "platform" });
        if (!settings) {

            settings = await Setting.findOneAndUpdate(

                { key: "platform" },

                { $setOnInsert: { key: "platform" } },

                { upsert: true, new: true, setDefaultsOnInsert: true }

            );

        }
        res.status(200).json(settings);
    } catch (error) {
        next(error);
    }
}
export async function updateSettings(req, res, next) {
    try {
        const allowedFields = [
            "newAssistanceRequests",
            "volunteerApplications",
            "reportedIssues",
            "requestStatusUpdates",
            "weeklyEmailSummary"
        ];

        const updates = {};

        for (const field of Object.keys(req.body ?? {})) {
            if (!allowedFields.includes(field) ||
                typeof req.body[field] !== "boolean") {
                return res.status(400).json({
                    message: "Invalid setting",
                    errors: []
                });
            }

            updates[field] = req.body[field];
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No settings provided",
                errors: []
            });
        }

        const settings = await Setting.findOneAndUpdate(
            { key: "platform" },
            { $set: updates },
            {
                new: true,
                upsert: true,
                runValidators: true
            }
        );

        res.status(200).json(settings);

    } catch (error) {
        next(error);
    }
}