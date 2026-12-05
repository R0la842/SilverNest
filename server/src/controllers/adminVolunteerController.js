import User, {
    VOLUNTEER_APPROVAL_STATUSES
} from "../models/User.js";

import VerificationDocument from "../models/VerificationDocument.js";

const validId = id =>
    typeof id === "string" && /^[a-fA-F0-9]{24}$/.test(id);

function volunteerData(user, hasDocument) {
    return {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        generalArea: user.generalArea,
        accountStatus: user.accountStatus,
        volunteerApprovalStatus: user.volunteerApprovalStatus,
        emailVerified: user.emailVerified,
        hasDocument: Boolean(hasDocument),
        createdAt: user.createdAt,
        updatedAt: user.updatedAt
    };
}

async function documentExists(userId) {
    return Boolean(await VerificationDocument.exists({
        owner: userId
    }));
}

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
            .sort({ createdAt: -1 });

        const documents = await VerificationDocument.find({
            owner: { $in: volunteers.map(v => v._id) }
        }).select("owner");

        const owners = new Set(
            documents.map(doc => String(doc.owner))
        );

        return res.status(200).json(
            volunteers.map(volunteer =>
                volunteerData(
                    volunteer,
                    owners.has(String(volunteer._id))
                )
            )
        );

    } catch (error) {
        next(error);
    }
}

export async function getVolunteerById(req, res, next) {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                message: "Invalid volunteer ID",
                errors: []
            });
        }

        const volunteer = await User.findOne({
            _id: id,
            role: "volunteer"
        });

        if (!volunteer) {
            return res.status(404).json({
                message: "Volunteer not found",
                errors: []
            });
        }

        const hasDocument = await documentExists(id);

        return res.status(200).json(
            volunteerData(volunteer, hasDocument)
        );

    } catch (error) {
        next(error);
    }
}

export async function updateVerification(req, res, next) {
    try {
        const { id } = req.params;
        const { volunteerApprovalStatus } = req.body ?? {};

        if (!validId(id)) {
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

        const applicant = await User.findOne({
            _id: id,
            role: "volunteer"
        });

        if (!applicant) {
            return res.status(404).json({
                message: "Volunteer not found",
                errors: []
            });
        }

        const hasDocument = await documentExists(id);

        if (volunteerApprovalStatus === "approved") {
            if (!applicant.emailVerified) {
                return res.status(400).json({
                    message: "Email must be verified before approval",
                    errors: []
                });
            }

            if (!hasDocument) {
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
        );

        if (!volunteer) {
            return res.status(404).json({
                message: "Volunteer not found",
                errors: []
            });
        }

        return res.status(200).json(
            volunteerData(volunteer, hasDocument)
        );

    } catch (error) {
        next(error);
    }
}

export async function getVolunteerDocument(req, res, next) {
    try {
        const { id } = req.params;

        if (!validId(id)) {
            return res.status(400).json({
                message: "Invalid volunteer ID",
                errors: []
            });
        }

        const volunteer = await User.findOne({
            _id: id,
            role: "volunteer"
        });

        if (!volunteer) {
            return res.status(404).json({
                message: "Volunteer not found",
                errors: []
            });
        }

        const document = await VerificationDocument.findOne({
            owner: id
        })
            .sort({ createdAt: -1 })
            .select("+data");

        if (!document || !document.data?.length) {
            return res.status(404).json({
                message: "Verification document not found",
                errors: []
            });
        }

        const allowedTypes = [
            "application/pdf",
            "image/jpeg",
            "image/png"
        ];

        if (!allowedTypes.includes(document.mimeType)) {
            return res.status(400).json({
                message: "Invalid document type",
                errors: []
            });
        }

        res.attachment(
            document.originalName || "verification-document"
        );

        res.setHeader("Content-Type", document.mimeType);
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");

        return res.status(200).send(document.data);

    } catch (error) {
        next(error);
    }
}