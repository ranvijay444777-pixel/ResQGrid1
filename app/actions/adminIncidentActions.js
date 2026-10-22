
"use server";

import { auth } from "@/auth";
import { dbConnect } from "@/lib/db";
import Incident from "@/models/Incident";

function toPlainValue(value) {
  if (value == null) return value;

  // Convert MongoDB ObjectIds to strings.
  if (typeof value === "object" && value._bsontype === "ObjectId") {
    return value.toString();
  }

  // Convert dates to ISO strings.
  if (value instanceof Date) {
    return value.toISOString();
  }

  if (Array.isArray(value)) {
    return value.map(toPlainValue);
  }

  if (typeof value === "object") {
    // Avoid passing Mongoose/BSON objects directly to the client.
    const result = {};

    for (const [key, item] of Object.entries(value)) {
      if (key === "__v") continue;
      result[key] = toPlainValue(item);
    }

    return result;
  }

  return value;
}

export async function getAdminIncidents() {
  const session = await auth();

  if (!session?.user || session.user.role !== "root") {
    throw new Error("Forbidden: Root administrator access required.");
  }

  await dbConnect();

  const incidents = await Incident.find({})
    .sort({ createdAt: -1 })
    .lean();

  return incidents.map((incident) => {
    const id = String(incident._id);
    const status = String(incident.status || "PENDING").toUpperCase();

    const lat =
      incident.location?.lat ??
      incident.location?.coordinates?.[1] ??
      incident.lat ??
      null;

    const lng =
      incident.location?.lng ??
      incident.location?.coordinates?.[0] ??
      incident.lng ??
      null;

    const plainIncident = toPlainValue(incident);

    return {
      ...plainIncident,
      _id: id,
      id,
      status,
      title:
        incident.fullName && incident.category
          ? `${incident.fullName} - ${incident.category}`
          : incident.category || "Emergency request",
      fullName: incident.fullName || "Anonymous",
      phone: incident.phone || "No phone provided",
      description: incident.description || "",
      location: {
        ...(plainIncident.location || {}),
        lat: lat == null ? null : Number(lat),
        lng: lng == null ? null : Number(lng),
      },
      assignedResponderId: incident.assignedResponder
        ? String(incident.assignedResponder)
        : null,
      isAssigned: Boolean(incident.assignedResponder),
      isActiveIncident: ["ASSIGNED", "IN_PROGRESS"].includes(status),
    };
  });
}
