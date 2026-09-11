"use server"

import { dbConnect } from "@/lib/db"
import Incident from "@/models/Incident"
import User from "@/models/User"
import { runCypher } from "@/lib/neo4j"
import { syncSOSSubmissionToNeo4j } from "@/utils/neo4jSync"

function withTimeout(promise, timeoutMs, message) {
  let timeoutId
  const timeout = new Promise((_, reject) => {
    timeoutId = setTimeout(() => reject(new Error(message)), timeoutMs)
  })

  return Promise.race([promise, timeout]).finally(() => clearTimeout(timeoutId))
}

export async function createIncident(formData) {
  try {
    const fullName = formData.get("fullName") || "Anonymous"
    const phone = formData.get("phone") || "No phone provided"
    const category = formData.get("category")
    const urgency = formData.get("urgency")
    const description = formData.get("description")
    const victimId = formData.get("victimId") || null
    const medicalNotes = formData.get("medicalNotes") || ""
    const address = formData.get("address") || ""
    const requestedStatus = formData.get("status")
    const status = requestedStatus || "UNASSIGNED"
    const numericLat = Number(formData.get("lat"))
    const numericLng = Number(formData.get("lng"))

    if (!["medical", "water_rescue", "food_water", "shelter"].includes(category)) {
      return { error: "A valid incident category is required" }
    }

    if (!Number.isFinite(numericLat) || !Number.isFinite(numericLng)
      || numericLat < -90 || numericLat > 90
      || numericLng < -180 || numericLng > 180) {
      return { error: "A valid latitude and longitude are required" }
    }

    await withTimeout(dbConnect(), 10000, "MongoDB connection timed out")

    const mongoDoc = await Incident.create({
      fullName,
      phone,
      category,
      urgency,
      description,
      victimId,
      medicalNotes,
      address,
      status: status || "UNASSIGNED",
      location: {
        type: "Point",
        coordinates: [numericLng, numericLat],
        lat: numericLat,
        lng: numericLng,
      },
    })

    try {
      await withTimeout(
        syncSOSSubmissionToNeo4j({
          ...mongoDoc.toObject(),
          incidentId: mongoDoc._id.toString(),
          victimId: victimId || undefined,
          medicalNotes,
          address,
        }),
        3000,
        "Neo4j sync timed out",
      )
    } catch (error) {
      console.error("[createIncident] Neo4j sync skipped:", error)
    }

    return { success: true, id: mongoDoc._id.toString() }
  } catch (error) {
    console.error("[createIncident] Error:", error)
    return { error: error.message || "Unable to create incident" }
  }
}

export async function getIncidents() {
  const incidents = await runCypher(`
    MATCH (victim:Victim)-[:SUBMITTED_SOS]->(incident:Incident)
    OPTIONAL MATCH (responder:Responder)-[:ASSIGNED_TO]->(incident)
    RETURN incident.id AS id,
      victim.id AS victimId,
      victim.fullName AS fullName,
      victim.phone AS phone,
      incident.emergencyType AS category,
      incident.urgency AS urgency,
      incident.status AS status,
      responder.id AS assignedResponderId,
      responder.fullName AS assignedResponderName,
      incident.address AS address,
      incident.description AS description,
      incident.location.latitude AS lat,
      incident.location.longitude AS lng
    ORDER BY incident.urgency DESC
  `)

  return incidents.map((doc) => ({
    ...doc,
    fullName: doc.fullName || doc.name || doc.requesterName || "Anonymous",
    phone: doc.phone || doc.contactPhone || doc.phoneNumber || "No phone provided",
    title: (doc.fullName && doc.category) ? `${doc.fullName} - ${doc.category}` : (doc.category || "Emergency Request"),
    lat: Number(doc.lat),
    lng: Number(doc.lng),
    location: {
      type: "Point",
      coordinates: [Number(doc.lng), Number(doc.lat)],
      lat: Number(doc.lat),
      lng: Number(doc.lng),
    },
    status: doc.status || "UNASSIGNED",
    category: doc.category || "medical",
    urgency: doc.urgency || "HIGH",
    description: doc.description || "",
    assignedResponderId: doc.assignedResponderId || null,
    assignedResponderName: doc.assignedResponderName || null,
  }))
}

export async function getResponders() {
  return runCypher(`
    MATCH (responder:Responder)
    RETURN responder.id AS id,
      responder.username AS username,
      responder.fullName AS fullName,
      responder.phone AS phone,
      responder.status AS status,
      responder.type AS type,
      responder.organization AS organization,
      coalesce(responder.lat, responder.location.latitude) AS lat,
      coalesce(responder.lng, responder.location.longitude) AS lng
    ORDER BY responder.fullName ASC
  `)
}

export async function dispatchNearestResponder(incidentId) {
  if (!incidentId) return { success: false, error: "incidentId is required" }

  await dbConnect()

  const incident = await Incident.findById(incidentId).lean()
  if (!incident) return { success: false, error: "Incident not found" }

  const coordinates = incident.location?.coordinates
  const longitude = Number(coordinates?.[0] ?? incident.location?.lng)
  const latitude = Number(coordinates?.[1] ?? incident.location?.lat)

  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) {
    return { success: false, error: "Incident location is invalid" }
  }

  const responder = await User.findOne({
    role: "responder",
    availability: "AVAILABLE",
    teamType: incident.category,
    location: {
      $near: {
        $geometry: {
          type: "Point",
          coordinates: [longitude, latitude],
        },
      },
    },
  }).lean()

  if (!responder) {
    return { success: false, error: "No matching team is nearby" }
  }

  await Incident.findByIdAndUpdate(incidentId, {
    assignedResponder: responder._id,
    status: "ASSIGNED",
  })
  await User.findByIdAndUpdate(responder._id, { availability: "DISPATCHED" })

  await runCypher(
    `
      MATCH (r:Responder {id: $responderId})
      MATCH (i:Incident {id: $incidentId})
      MERGE (r)-[a:ASSIGNED_TO]->(i)
    `,
    {
      responderId: responder._id.toString(),
      incidentId: incidentId.toString(),
    },
  )

  return {
    success: true,
    responder: {
      ...responder,
      _id: responder._id.toString(),
    },
  }
}

export async function getResponderTask(responderId) {
  if (!responderId) return null

  await dbConnect()

  const incident = await Incident.findOne({
    assignedResponder: responderId,
    status: "ASSIGNED",
  }).lean()

  if (!incident) return null

  const latitude = Number(incident.location?.lat ?? incident.location?.coordinates?.[1])
  const longitude = Number(incident.location?.lng ?? incident.location?.coordinates?.[0])

  return {
    id: incident._id.toString(),
    title: incident.title || `${incident.fullName} - ${incident.category}`,
    fullName: incident.fullName,
    phone: incident.phone,
    urgency: incident.urgency,
    category: incident.category,
    status: incident.status,
    description: incident.description,
    address: incident.address,
    location: {
      type: "Point",
      coordinates: [longitude, latitude],
      lat: latitude,
      lng: longitude,
    },
  }
}

export async function resolveResponderTask(incidentId, responderId) {
  if (!incidentId || !responderId) {
    return { success: false, error: "Incident and responder are required" }
  }

  await dbConnect()

  const incident = await Incident.findOneAndUpdate(
    {
      _id: incidentId,
      assignedResponder: responderId,
      status: "ASSIGNED",
    },
    { status: "RESOLVED" },
    { new: true },
  ).lean()

  if (!incident) {
    return { success: false, error: "Assigned task was not found" }
  }

  await User.findByIdAndUpdate(responderId, {
    availability: "AVAILABLE",
    status: "AVAILABLE",
  })

  return { success: true, id: incident._id.toString() }
}

export async function getNearbySOSRequests(responderId) {
  if (!responderId) return []

  await dbConnect()
  await Incident.createIndexes()

  const responder = await User.findById(responderId).lean()
  if (!responder) return []

  const responderCoordinates = responder.location?.coordinates
  const responderLongitude = Number(responderCoordinates?.[0] ?? responder.lng)
  const responderLatitude = Number(responderCoordinates?.[1] ?? responder.lat)
  const responderCategory = responder.category || responder.teamType || responder.type

  if (!Number.isFinite(responderLongitude)
    || !Number.isFinite(responderLatitude)
    || !responderCategory) {
    return []
  }

  const incidents = await Incident.aggregate([
    {
      $geoNear: {
        near: {
          type: "Point",
          coordinates: [responderLongitude, responderLatitude],
        },
        distanceField: "straightDistanceMeters",
        spherical: true,
        query: {
          category: responderCategory,
          status: "UNASSIGNED",
        },
      },
    },
    { $limit: 5 },
  ])

  const routedIncidents = await Promise.all(incidents.map(async (incident) => {
    const incidentCoordinates = incident.location?.coordinates
    const incidentLongitude = Number(incidentCoordinates?.[0] ?? incident.location?.lng)
    const incidentLatitude = Number(incidentCoordinates?.[1] ?? incident.location?.lat)
    const straightDistanceKm = Number(incident.straightDistanceMeters || 0) / 1000

    if (!Number.isFinite(incidentLongitude) || !Number.isFinite(incidentLatitude)) {
      return null
    }

    let roadDistanceKm = straightDistanceKm
    let driveTimeMins = null

    try {
      const routeUrl = `https://router.project-osrm.org/route/v1/driving/${responderLongitude},${responderLatitude};${incidentLongitude},${incidentLatitude}?overview=false`
      const response = await fetch(routeUrl)
      if (!response.ok) throw new Error(`OSRM request failed with status ${response.status}`)

      const route = (await response.json()).routes?.[0]
      if (!route) throw new Error("OSRM returned no route")

      roadDistanceKm = route.distance / 1000
      driveTimeMins = route.duration / 60
    } catch (error) {
      console.error("[getNearbySOSRequests] OSRM lookup failed:", error)
    }

    return {
      ...incident,
      _id: incident._id.toString(),
      roadDistanceKm: `${roadDistanceKm.toFixed(1)} km`,
      driveTimeMins: driveTimeMins === null ? "Unavailable" : `${Math.round(driveTimeMins)} mins`,
      _roadDistanceKmValue: roadDistanceKm,
    }
  }))

  return routedIncidents
    .filter(Boolean)
    .sort((first, second) => first._roadDistanceKmValue - second._roadDistanceKmValue)
    .map(({ _roadDistanceKmValue, ...incident }) => incident)
}

export async function acceptSOSRequest(incidentId, responderId) {
  if (!incidentId || !responderId) {
    return { success: false, error: "Incident and responder are required" }
  }

  await dbConnect()

  const incident = await Incident.findOneAndUpdate(
    { _id: incidentId, status: "UNASSIGNED" },
    { status: "ASSIGNED", assignedResponder: responderId },
    { new: true },
  ).lean()

  if (!incident) {
    return { success: false, error: "This SOS request is no longer available" }
  }

  await User.findOneAndUpdate(
    { _id: responderId, role: "responder" },
    { availability: "DISPATCHED" },
  )

  await runCypher(
    `
      MATCH (r:Responder {id: $responderId}), (i:Incident {id: $incidentId})
      SET i.status = 'ASSIGNED'
      MERGE (r)-[:ASSIGNED_TO]->(i)
    `,
    {
      responderId: responderId.toString(),
      incidentId: incidentId.toString(),
    },
  )

  return { success: true }
}

export async function resolveSOSRequest(incidentId, responderId) {
  if (!incidentId || !responderId) {
    return { success: false, error: "Incident and responder are required" }
  }

  await dbConnect()

  const incident = await Incident.findOneAndUpdate(
    {
      _id: incidentId,
      assignedResponder: responderId,
      status: "ASSIGNED",
    },
    { status: "RESOLVED" },
    { new: true },
  ).lean()

  if (!incident) {
    return { success: false, error: "Assigned SOS request was not found" }
  }

  await User.findOneAndUpdate(
    { _id: responderId, role: "responder" },
    { availability: "AVAILABLE" },
  )

  await runCypher(
    `
      MATCH (r:Responder {id: $responderId}), (i:Incident {id: $incidentId})
      SET i.status = 'RESOLVED'
      MERGE (r)-[:ASSIGNED_TO]->(i)
    `,
    {
      responderId: responderId.toString(),
      incidentId: incidentId.toString(),
    },
  )

  return { success: true }
}
