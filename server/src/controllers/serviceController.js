import Category from "../models/Category.js";
import Task from "../models/Task.js";

// Get all services with search and filtering
export async function getServices(req, res, next) {
    try {
        const { search, category } = req.query;

        const filter = { isActive: true };

        if (search !== undefined) {
            if (typeof search !== "string" ||
                search.trim().length > 50) {
                return res.status(400).json({
                    message: "Invalid search input",
                    errors: []
                });
            }

            const keyword = search.trim().replace(
                /[.*+?^${}()|[\]\\]/g, "\\$&"
            );

            filter.name = {
                $regex: keyword,
                $options: "i"
            };
        }

        if (category !== undefined) {
            if (typeof category !== "string") {
                return res.status(400).json({
                    message: "Invalid category",
                    errors: []
                });
            }

            filter.slug = category;
        }

        const services = await Category.find(filter);

        res.status(200).json(services);

    } catch (error) {
        next(error);
    }
}

// Get details of a specific service
export async function getServiceBySlug(req, res, next) {
    try {
        const service = await Category.findOne({
            slug: req.params.slug,
            isActive: true
        });

        if (!service) {
            return res.status(404).json({
                message: "Service not found",
                errors: []
            });
        }

        res.status(200).json(service);

    } catch (error) {
        next(error);
    }

}
// Get anonymized sample requests
export async function getSampleRequests(req, res, next) {
    try {
        const { search, category } = req.query;

        const filter = { status: "Open" };

        const categoryFilter = {
            isActive: true,
            isDeleted: { $ne: true }
        };

        if (search !== undefined) {
            if (typeof search !== "string" ||
                search.trim().length > 50) {
                return res.status(400).json({
                    message: "Invalid search input",
                    errors: []
                });
            }

            const keyword = search.trim().replace(
                /[.*+?^${}()|[\]\\]/g, "\\$&"
            );

            categoryFilter.name = {
                $regex: keyword,
                $options: "i"
            };
        }

        if (category !== undefined) {
            if (typeof category !== "string") {
                return res.status(400).json({
                    message: "Invalid category",
                    errors: []
                });
            }

            categoryFilter.slug = category;
        }

        const categories = await Category.find(categoryFilter)
            .select("_id");

        filter.category = {
            $in: categories.map(c => c._id)
        };

        const tasks = await Task.find(filter)
            .select("category generalArea startTime endTime -_id")
            .populate("category", "name slug -_id")
            .sort({ createdAt: -1 })
            .limit(10)
            .lean();

        const samples = tasks.map(task => ({
            category: task.category,
            generalArea: task.generalArea,
            startTime: task.startTime,
            endTime: task.endTime
        }));

        res.status(200).json(samples);

    } catch (error) {
        next(error);
    }
}