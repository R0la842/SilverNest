import User, {
    VOLUNTEER_APPROVAL_STATUSES
} from "../models/User.js";
import VerificationDocument from "../models/VerificationDocument.js";

// Format volunteer information
function volunteerData(user) {
    return {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        generalArea: user.generalArea,
        accountStatus: user.accountStatus,
        volunteerApprovalStatus: user.volunteerApprovalStatus,
        emailVerified: user.emailVerified,
        hasDocument: Boolean(user.verificationDocument?.storageKey),
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    };
}

// Get all volunteers
export async function getVolunteers(req, res, next) {
    try {
        const { search, status } = req.query;

        const filter = {
            role: "volunteer"
        };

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

            filter.$or = [
                { fullName: { $regex: escaped, $options: "i" } },
                { email: { $regex: escaped, $options: "i" } }
            ];
        }

        if (status !== undefined) {
            if (!VOLUNTEER_APPROVAL_STATUSES.includes(status)) {
                return res.status(400).json({
                    message: "Invalid verification status",
                    errors: []
                });
            }

            filter.volunteerApprovalStatus = status;
        }

        const volunteers = await User.find(filter)
            .select("+verificationDocument")
            .sort({ createdAt: -1 });

        res.status(200).json(
            volunteers.map(volunteerData)
        );

    } catch (error) {
        next(error);
    }
}

// Get volunteer details
export async function getVolunteerById(req, res, next) {
    try {
        const { id } = req.params;

        if (!/^[a-fA-F0-9]{24}$/.test(id)) {
            return res.status(400).json({
                message: "Invalid volunteer ID",
                errors: []
            });
        }

        const volunteer = await User.findOne({
            _id: id,
            role: "volunteer"
        }).select("+verificationDocument");

        if (!volunteer) {
            return res.status(404).json({
                message: "Volunteer not found",
                errors: []
            });
        }

        res.status(200).json(
            volunteerData(volunteer)
        );

    } catch (error) {
        next(error);
    }
}

// Update volunteer verification status
export async function updateVerification(req, res, next) {
    try {
        const { id } = req.params;
        const { volunteerApprovalStatus } = req.body ?? {};

        if (!/^[a-fA-F0-9]{24}$/.test(id)) {
            return res.status(400).json({
                message: "Invalid volunteer ID",
                errors: []
            });
        }

        if (
            !VOLUNTEER_APPROVAL_STATUSES.includes(
                volunteerApprovalStatus
            )
        ) {
            return res.status(400).json({
                message: "Invalid verification status",
                errors: []
            });
        }

        if (volunteerApprovalStatus === "approved") {
            const applicant = await User.findOne({
                _id: id,
                role: "volunteer"
            }).select("+verificationDocument");

            if (!applicant) {
                return res.status(404).json({
                    message: "Volunteer not found",
                    errors: []
                });
            }

            if (!applicant.emailVerified) {
                return res.status(400).json({
                    message: "Email must be verified before approval",
                    errors: []
                });
            }

            if (!applicant.verificationDocument?.storageKey) {
                return res.status(400).json({
                    message: "Verification document is required",
                    errors: []
                });
            }
        }

        const volunteer = await User.findOneAndUpdate(
            {
                _id: id,
                role: "volunteer"
            },
            {
                $set: { volunteerApprovalStatus }
            },
            {
                new: true,
                runValidators: true
            }
        ).select("+verificationDocument");

        if (!volunteer) {
            return res.status(404).json({
                message: "Volunteer not found",
                errors: []
            });
        }

        res.status(200).json(
            volunteerData(volunteer)
        );

    } catch (error) {
        next(error);
    }
}

// Get private volunteer verification document (stored in MongoDB)
export async function getVolunteerDocument(req, res, next) {
    try {
        const { id } = req.params;

        if (!/^[a-fA-F0-9]{24}$/.test(id)) {
            return res.status(400).json({
                message: "Invalid volunteer ID",
                errors: []
            });
        }

        const volunteer = await User.findOne({
            _id: id,
            role: "volunteer"
        }).select("+verificationDocument");

        if (!volunteer) {
            return res.status(404).json({
                message: "Volunteer not found",
                errors: []
            });
        }

        const document = volunteer.verificationDocument;

        if (!document?.storageKey) {
            return res.status(404).json({
                message: "Verification document not found",
                errors: []
            });
        }

        if (!/^[a-f0-9]{24}$/.test(document.storageKey)) {
            return res.status(400).json({
                message: "Invalid document reference",
                errors: []
            });
        }

        const stored = await VerificationDocument
            .findById(document.storageKey)
            .select("+data");

        if (!stored) {
            return res.status(404).json({
                message: "Document file not found",
                errors: []
            });
        }

        const ext = {
            "application/pdf": "pdf",
            "image/jpeg": "jpg",
            "image/png": "png"
        }[stored.mimeType] || "bin";

        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.setHeader("Content-Type", stored.mimeType);
        res.setHeader(
            "Content-Disposition",
            `attachment; filename="verification.${ext}"`
        );

        return res.send(stored.data);

    } catch (error) {
        next(error);
    }
}