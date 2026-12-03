import Category from "../models/Category.js";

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