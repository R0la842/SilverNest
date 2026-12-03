import Category from "../models/Category.js";

const supportedCategories = [
    "grocery-pickup",
    "pharmacy-pickup",
    "light-chores",
    "accompanied-walks"
];

function validList(value) {
    return Array.isArray(value) &&
        value.every(item =>
            typeof item === "string" && item.trim()
        );
}

// Get all categories for admin
export async function getCategories(req, res, next) {
    try {
        const categories = await Category.find();

        res.status(200).json(categories);

    } catch (error) {
        next(error);
    }
}

// Add a new category
export async function addCategory(req, res, next) {
    try {
        const {
            name,
            description,
            included = [],
            notIncluded = []
        } = req.body;

        if (
            typeof name !== "string" || !name.trim() ||
            typeof description !== "string" || !description.trim() ||
            !validList(included) ||
            !validList(notIncluded)
        ) {
            return res.status(400).json({
                message: "Invalid category data",
                errors: []
            });
        }

        const slug = name.trim().toLowerCase()
            .replace(/\s+/g, "-");

        if (!supportedCategories.includes(slug)) {
            return res.status(400).json({
                message: "Unsupported category",
                errors: []
            });
        }

        const existing = await Category.findOne({ slug });

        if (existing) {
            return res.status(409).json({
                message: "Category already exists",
                errors: []
            });
        }

        const category = await Category.create({
            name: name.trim(),
            slug,
            description: description.trim(),
            included,
            notIncluded
        });

        res.status(201).json(category);

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Category already exists",
                errors: []
            });
        }

        next(error);
    }
}

// Update category information or active status
export async function updateCategory(req, res, next) {
    try {
        const { id } = req.params;

        if (!/^[a-fA-F0-9]{24}$/.test(id)) {
            return res.status(400).json({
                message: "Invalid category ID",
                errors: []
            });
        }

        const allowedFields = [
            "name",
            "description",
            "included",
            "notIncluded",
            "isActive"
        ];

        const updates = {};

        for (const field of Object.keys(req.body ?? {})) {
            if (!allowedFields.includes(field)) {
                return res.status(400).json({
                    message: "Invalid category field",
                    errors: []
                });
            }

            const value = req.body[field];

            if (
                ((field === "name" || field === "description") &&
                    (typeof value !== "string" || !value.trim())) ||

                (field === "isActive" &&
                    typeof value !== "boolean") ||

                ((field === "included" || field === "notIncluded") &&
                    !validList(value))
            ) {
                return res.status(400).json({
                    message: "Invalid category value",
                    errors: []
                });
            }

            updates[field] = typeof value === "string"
                ? value.trim()
                : value;
        }

        if (Object.keys(updates).length === 0) {
            return res.status(400).json({
                message: "No updates provided",
                errors: []
            });
        }

        if (updates.name) {
            const slug = updates.name.toLowerCase()
                .replace(/\s+/g, "-");

            if (!supportedCategories.includes(slug)) {
                return res.status(400).json({
                    message: "Unsupported category",
                    errors: []
                });
            }

            updates.slug = slug;
        }

        const category = await Category.findByIdAndUpdate(
            id,
            { $set: updates },
            {
                new: true,
                runValidators: true
            }
        );

        if (!category) {
            return res.status(404).json({
                message: "Category not found",
                errors: []
            });
        }

        res.status(200).json(category);

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                message: "Category already exists",
                errors: []
            });
        }

        next(error);
    }
}

// Remove a category from active services
export async function deleteCategory(req, res, next) {
    try {
        const { id } = req.params;

        if (!/^[a-fA-F0-9]{24}$/.test(id)) {
            return res.status(400).json({
                message: "Invalid category ID",
                errors: []
            });
        }

        const category = await Category.findByIdAndUpdate(
            id,
            { $set: { isActive: false } },
            { new: true }
        );

        if (!category) {
            return res.status(404).json({
                message: "Category not found",
                errors: []
            });
        }

        res.status(200).json({
            message: "Category removed successfully"
        });

    } catch (error) {
        next(error);
    }
}