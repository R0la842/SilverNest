import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "");

export default function Services() {
    const [services, setServices] = useState([]);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const [selectedService, setSelectedService] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function fetchServices() {
            setLoading(true);
            setError("");

            try {
                const params = new URLSearchParams();

                if (search.trim()) {
                    params.set("search", search.trim());
                }

                if (category) {
                    params.set("category", category);
                }

                const response = await fetch(
                    `${API_URL}/api/services?${params}`,
                    { signal: controller.signal }
                );

                if (!response.ok) {
                    throw new Error("Failed to load services");
                }

                const data = await response.json();
                setServices(data);

            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(err.message);
                }
            } finally {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            }
        }

        fetchServices();

        return () => controller.abort();

    }, [search, category]);

    async function viewDetails(slug) {
        try {
            setError("");

            const response = await fetch(
                `${API_URL}/api/services/${slug}`
            );

            if (!response.ok) {
                throw new Error("Failed to load service details");
            }

            const data = await response.json();
            setSelectedService(data);

        } catch (err) {
            setError(err.message);
        }
    }

    return (
        <main className="services-page">

            <h1>Our Services</h1>

            <p>
                Explore the non-medical assistance
                available through SilverNest.
            </p>

            <div className="service-filters">

                <input
                    type="search"
                    placeholder="Search services..."
                    aria-label="Search services"
                    value={search}
                    maxLength={50}
                    onChange={(e) => setSearch(e.target.value)}
                />

                <select
                    aria-label="Filter services"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                >
                    <option value="">All Categories</option>
                    <option value="grocery-pickup">
                        Grocery Pickup
                    </option>
                    <option value="pharmacy-pickup">
                        Pharmacy Pickup
                    </option>
                    <option value="light-chores">
                        Light Chores
                    </option>
                    <option value="accompanied-walks">
                        Accompanied Walks
                    </option>
                </select>

            </div>

            {loading && <p>Loading services...</p>}

            {error && <p role="alert">{error}</p>}

            {!loading && !error && services.length === 0 && (
                <p>No results found.</p>
            )}

            {!loading && !error && (
                <div className="services-grid">

                    {services.map((service) => (
                        <div
                            className="service-card"
                            key={service._id}
                        >
                            <h2>{service.name}</h2>

                            <p>{service.description}</p>

                            <button
                                className="primary-btn"
                                onClick={() => viewDetails(service.slug)}
                            >
                                Learn More
                            </button>
                        </div>
                    ))}

                </div>
            )}

            {selectedService && (
                <section className="service-details">

                    <h2>{selectedService.name}</h2>

                    <p>{selectedService.description}</p>

                    <h3>What's Included</h3>

                    <ul>
                        {selectedService.included?.map((item, index) => (
                            <li key={index}>{item}</li>
                        ))}
                    </ul>

                    <h3>What's Not Included</h3>

                    <ul>
                        {selectedService.notIncluded?.map((item, index) => (
                            <li key={index}>{item}</li>
                        ))}
                    </ul>

                    <Link to="/signup" className="primary-btn">
                        Sign Up for This Service
                    </Link>

                    <button
                        className="secondary-btn"
                        onClick={() => setSelectedService(null)}
                    >
                        Close
                    </button>

                </section>
            )}

        </main>
    );
}