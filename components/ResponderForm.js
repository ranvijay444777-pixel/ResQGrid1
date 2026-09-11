"use client";

import { useState } from "react";

export default function CreateResponderForm() {
    const [form, setForm] = useState({
        name: "",
        email: "",
        password: "",
        type: "medical",
        latitude: "",
        longitude: "",
    });

    const [message, setMessage] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    const handleChange = (e) => {
        setForm({
            ...form,
            [e.target.name]: e.target.value,
        });
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        setMessage("");
        setError("");
        setLoading(true);

        try {
            const response = await fetch("/api/responders", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({
                    name: form.name,
                    email: form.email,
                    password: form.password,
                    type: form.type,
                    location: {
                        type: "Point",
                        coordinates: [
                            Number(form.longitude),
                            Number(form.latitude),
                        ],
                    },
                }),
            });

            const data = await response.json();

            if (!response.ok) {
                setError(data.error || "Failed to create responder");
                return;
            }

            setMessage("Responder created successfully!");

            setForm({
                name: "",
                email: "",
                password: "",
                type: "medical",
                latitude: "",
                longitude: "",
            });
        } catch (error) {
            setError("Something went wrong. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="w-full max-w-lg rounded-2xl bg-white p-8 shadow-lg">
            <h1 className="text-2xl font-bold text-gray-900">
                Create Responder
            </h1>

            <p className="mt-2 text-sm text-gray-500">
                Create credentials for a new responder team.
            </p>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">

                {/* Team Name */}
                <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Team name
                    </label>

                    <input
                        type="text"
                        name="name"
                        value={form.name}
                        onChange={handleChange}
                        required
                        placeholder="Enter team name"
                        className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                </div>

                {/* Team Type */}
                <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Team type
                    </label>

                    <select
                        name="type"
                        value={form.type}
                        onChange={handleChange}
                        required
                        className="w-full rounded-lg border border-gray-300 bg-white px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    >
                        <option value="medical">Medical</option>
                        <option value="water_rescue">Boat &amp; Water Rescue</option>
                        <option value="food_water">Food &amp; Water</option>
                        <option value="shelter">Shelter</option>
                    </select>
                </div>

                {/* Email */}
                <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Team email
                    </label>

                    <input
                        type="email"
                        name="email"
                        value={form.email}
                        onChange={handleChange}
                        required
                        placeholder="team@example.com"
                        className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                </div>

                {/* Password */}
                <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Team password
                    </label>

                    <input
                        type="password"
                        name="password"
                        value={form.password}
                        onChange={handleChange}
                        required
                        placeholder="Enter password"
                        className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                </div>

                {/* Latitude */}
                <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Latitude
                    </label>

                    <input
                        type="number"
                        name="latitude"
                        value={form.latitude}
                        onChange={handleChange}
                        required
                        step="any"
                        min="-90"
                        max="90"
                        placeholder="e.g. 13.0827"
                        className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                </div>

                {/* Longitude */}
                <div>
                    <label className="mb-2 block text-sm font-medium text-gray-700">
                        Longitude
                    </label>

                    <input
                        type="number"
                        name="longitude"
                        value={form.longitude}
                        onChange={handleChange}
                        required
                        step="any"
                        min="-180"
                        max="180"
                        placeholder="e.g. 80.2707"
                        className="w-full rounded-lg border border-gray-300 px-4 py-3 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
                    />
                </div>

                {/* Error */}
                {error && (
                    <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">
                        {error}
                    </div>
                )}

                {/* Success */}
                {message && (
                    <div className="rounded-lg bg-green-50 px-4 py-3 text-sm text-green-600">
                        {message}
                    </div>
                )}

                {/* Submit */}
                <button
                    type="submit"
                    disabled={loading}
                    className="w-full rounded-lg bg-blue-600 px-4 py-3 font-semibold text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {loading ? "Creating responder..." : "Create Responder"}
                </button>
            </form>
        </div>
    );
}