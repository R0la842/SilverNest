import { useState, useEffect } from "react";
import { Link } from "react-router-dom";

const API_URL = (import.meta.env.VITE_API_URL || "http://localhost:5000/api").replace(/\/api\/?$/, "");

export default function Services() {
    const [services, setServices] = useState([]);
    const [samples, setSamples] = useState([]);
    const [categories, setCategories] = useState([]);
    const [search, setSearch] = useState("");
    const [category, setCategory] = useState("");
    const [selectedService, setSelectedService] = useState(null);
    const [showSignup, setShowSignup] = useState(false);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();

        async function fetchCategories() {
            try {
                const response = await fetch(
                    `${API_URL}/api/services`,
                    { signal: controller.signal }
                );

                if (!response.ok) {
                    throw new Error("Failed to load categories");
                }

                setCategories(await response.json());

            } catch (err) {
                if (err.name !== "AbortError") {
                    setError(err.message);
                }
            }
        }

        fetchCategories();

        return () => controller.abort();
    }, []);

    useEffect(() => {
        const controller = new AbortController();

        async function fetchData() {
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

                const [servicesResponse, samplesResponse] =
                    await Promise.all([
                        fetch(
                            `${API_URL}/api/services?${params}`,
                            { signal: controller.signal }
                        ),
                        fetch(
                            `${API_URL}/api/services/samples?${params}`,
                            { signal: controller.signal }
                        )
                    ]);

                if (!servicesResponse.ok || !samplesResponse.ok) {
                    throw new Error("Failed to load services or requests");
                }

                const servicesData = await servicesResponse.json();
                const samplesData = await samplesResponse.json();

                setServices(servicesData);
                setSamples(samplesData);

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

        fetchData();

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

            setSelectedService(await response.json());

        } catch (err) {
            setError(err.message);
        }
    }

    function clearFilters() {
        setSearch("");
        setCategory("");
        setSelectedService(null);
    }

    function formatTime(value) {
        return new Date(value).toLocaleString();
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
                    placeholder="Search services or requests..."
                    aria-label="Search services or requests"
                    value={search}
                    maxLength={50}
                    onChange={(e) => {
                        setSearch(e.target.value);
                        setSelectedService(null);
                    }}
                />

                <select
                    aria-label="Filter services"
                    value={category}
                    onChange={(e) => {
                        setCategory(e.target.value);
                        setSelectedService(null);
                    }}
                >
                    <option value="">All Categories</option>

                    {categories.map((item) => (
                        <option
                            key={item.slug}
                            value={item.slug}
                        >
                            {item.name}
                        </option>
                    ))}
                </select>

                <button
                    className="secondary-btn"
                    onClick={clearFilters}
                >
                    Clear Filters
                </button>

            </div>

            {loading && <p>Loading services and requests...</p>}

            {error && <p role="alert">{error}</p>}

            {!loading && !error && services.length === 0 && (
                <p>No services found.</p>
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

                    <button
                        className="primary-btn"
                        onClick={() => setShowSignup(true)}
                    >
                        Request This Service
                    </button>

                    <button
                        className="secondary-btn"
                        onClick={() => setSelectedService(null)}
                    >
                        Close
                    </button>

                </section>
            )}

            {!loading && !error && (
                <section className="sample-requests">

                    <h2>Sample Assistance Requests</h2>

                    <p>
                        Explore available assistance requests.
                        Personal information is hidden for privacy.
                    </p>

                    {samples.length === 0 && (
                        <p>No matching requests found.</p>
                    )}

                    <div className="services-grid">

                        {samples.map((sample, index) => (
                            <div
                                className="service-card"
                                key={index}
                            >
                                <h3>{sample.category?.name}</h3>

                                <p>
                                    <strong>General Area: </strong>
                                    {sample.generalArea}
                                </p>

                                <p>
                                    <strong>Start Time: </strong>
                                    {formatTime(sample.startTime)}
                                </p>

                                <p>
                                    <strong>End Time: </strong>
                                    {formatTime(sample.endTime)}
                                </p>

                                <button
                                    className="primary-btn"
                                    onClick={() => setShowSignup(true)}
                                >
                                    Accept Request
                                </button>

                            </div>
                        ))}

                    </div>

                </section>
            )}

            {showSignup && (
                <dialog
                    open
                    className="service-details"
                    aria-labelledby="signup-title"
                >
                    <h2 id="signup-title">
                        Join SilverNest
                    </h2>

                    <p>
                        Please create an account or log in
                        to request or accept assistance.
                    </p>

                    <Link to="/signup" className="primary-btn">
                        Sign Up
                    </Link>

                    <Link to="/login" className="secondary-btn">
                        Log In
                    </Link>

                    <button
                        className="secondary-btn"
                        onClick={() => setShowSignup(false)}
                    >
                        Cancel
                    </button>

                </dialog>
            )}

        </main>
    );
}