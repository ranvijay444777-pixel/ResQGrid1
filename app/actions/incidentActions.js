"use server"

import { auth } from "@/auth"
import { dbConnect } from "@/lib/db"
import Incident from "@/models/Incident"
import User from "@/models/User"
import driver, { runCypher } from "@/lib/neo4j"
import { acceptIncidentForResponder } from "@/utils/dispatch"
import { syncSOSSubmissionToNeo4j } from "@/utils/neo4jSync"
import {
  categoryValuesIncludingLegacy,
  normalizeResponderCategory,
} from "@/utils/responderCategories"

const URGENCY_LABELS = {
  1: "LOW",
  3: "MEDIUM",
  4: "HIGH",
  5: "CRITICAL",
}

const ACTIVE_INCIDENT_STATUSES = ["ASSIGNED", "IN_PROGRESS"]
const COMPLETED_INCIDENT_STATUSES = ["RESOLVED", "COMPLETED"]
const UNASSIGNED_INCIDENT_STATUSES = ["PENDING", "UNASSIGNED"]
const URGENCY_WEIGHTS = {
  CRITICAL: 100,
  HIGH: 75,
  MEDIUM: 50,
  LOW: 25,
}

function normalizeUrgency(value) {
  return URGENCY_LABELS[Number(value)] || String(value || "HIGH").toUpperCase()
}

function categoryForResponder(responder) {
  return (
    normalizeResponderCategory(responder.type) ||
    normalizeResponderCategory(responder.teamType)
  )
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
}

function categoryRegex(category) {
  const categoryAlternatives = categoryValuesIncludingLegacy(category)
    .map(escapeRegex)
    .join("|")
  return new RegExp(`^(?:${categoryAlternatives})$`, "i")
}

function toCoordinateNumber(value) {
  if (value == null || (typeof value === "string" && value.trim() === "")) {
    return null
  }

  const coordinate = Number(value)
  return Number.isNaN(coordinate) || !Number.isFinite(coordinate) ? null : coordinate
}

function normalizeGeoCoordinates(coordinates) {
  if (!Array.isArray(coordinates) || coordinates.length !== 2) {
    return null
  }

  const longitude = toCoordinateNumber(coordinates[0])
  const latitude = toCoordinateNumber(coordinates[1])
  if (
    longitude === null ||
    latitude === null ||
    longitude < -180 ||
    longitude > 180 ||
    latitude < -90 ||
    latitude > 90
  ) {
    return null
  }
  return [longitude, latitude]
}

function hasValidGeoCoordinates(coordinates) {
  return normalizeGeoCoordinates(coordinates) !== null
}

function incidentCoordinates(incident) {
  const geoJsonCoordinates = incident.location?.coordinates
  if (geoJsonCoordinates != null) {
    return normalizeGeoCoordinates(geoJsonCoordinates)
  }

  return normalizeGeoCoordinates([
    incident.location?.lng ?? incident.lng,
    incident.location?.lat ?? incident.lat,
  ])
}

function distanceBetweenCoordinates([longitudeA, latitudeA], [longitudeB, latitudeB]) {
  const radians = (degrees) => (degrees * Math.PI) / 180
  const latitudeDelta = radians(latitudeB - latitudeA)
  const longitudeDelta = radians(longitudeB - longitudeA)
  const haversine =
    Math.sin(latitudeDelta / 2) ** 2 +
    Math.cos(radians(latitudeA)) *
      Math.cos(radians(latitudeB)) *
      Math.sin(longitudeDelta / 2) ** 2
  const clampedHaversine = Math.min(1, Math.max(0, haversine))
  return (
    6371000 *
    2 *
    Math.atan2(Math.sqrt(clampedHaversine), Math.sqrt(1 - clampedHaversine))
  )
}

function assertObjectId(value, fieldName) {
  const normalized = typeof value === "string" ? value.trim() : ""
  if (!/^[a-f\d]{24}$/i.test(normalized)) {
    throw new TypeError(`Invalid ${fieldName}.`)
  }
  return normalized
}

async function getAuthenticatedResponder(responderId) {
  const session = await auth()
  if (!session?.user) throw new Error("Unauthorized")
  if (session.user.role !== "responder" || !session.user.email) {
    throw new Error("Only signed-in responders can access responder tasks.")
  }

  const normalizedResponderId = assertObjectId(responderId, "responder ID")
  await dbConnect()
  const responder = await User.findOne({
    _id: normalizedResponderId,
    email: session.user.email,
    role: "responder",
  })
    .select("_id type teamType category lat lng location")
    .lean()

  if (!responder) throw new Error("Responder account not found.")
  return responder
}

function toDashboardIncident(incident) {
  if (!incident) return null
  const id = String(incident._id)
  const { _id, assignedResponder, ...fields } = incident
  return {
    ...fields,
    _id: id,
    id,
    ...(assignedResponder ? { assignedResponder: String(assignedResponder) } : {}),
  }
}

export async function createIncident(formData) {
  const fullName = formData.get("fullName") || "Anonymous"
  const phone = formData.get("phone") || "No phone provided"
  const category = normalizeResponderCategory(formData.get("category"))
  const urgency = formData.get("urgency")
  const description = formData.get("description")
  const victimId = formData.get("victimId") || null
  const medicalNotes = formData.get("medicalNotes") || ""
  const address = formData.get("address") || ""
  const status = formData.get("status") || "PENDING"
  const lat = formData.get("lat")
  const lng = formData.get("lng")
  const numericLat = lat === null ? Number.NaN : Number(lat)
  const numericLng = lng === null ? Number.NaN : Number(lng)
  if (!category) {
    throw new TypeError("Valid emergency category is required.")
  }
  if (
    !Number.isFinite(numericLat) ||
    !Number.isFinite(numericLng) ||
    numericLat < -90 ||
    numericLat > 90 ||
    numericLng < -180 ||
    numericLng > 180
  ) {
    throw new TypeError("Valid incident latitude and longitude are required.")
  }

  await dbConnect()

  const mongoDoc = await Incident.create({
    fullName,
    phone,
    category,
    urgency,
    description,
    victimId,
    medicalNotes,
    address,
    status,
    location: {
      type: "Point",
      coordinates: [numericLng, numericLat],
      lat: numericLat,
      lng: numericLng,
    },
    geoLocation: {
      type: "Point",
      coordinates: [numericLng, numericLat],
    },
  })

  try {
    await syncSOSSubmissionToNeo4j({
      ...mongoDoc.toObject(),
      incidentId: mongoDoc._id.toString(),
      victimId: victimId || undefined,
      medicalNotes,
      address,
    })
    console.log("[createIncident] Neo4j write succeeded")
  } catch (error) {
    console.error("[createIncident] Neo4j Error:", error)
    throw error
  }

  return { success: true, id: mongoDoc._id.toString() }
}

export async function getIncidents() {
  const session = await auth()
  if (!session?.user) throw new Error("Unauthorized")

  let incidents
  try {
    incidents = await runCypher(`
      MATCH (incident:Incident)
      OPTIONAL MATCH (victim:Victim)-[:SUBMITTED_SOS]->(incident)
      WITH incident, head(collect(victim)) AS victim
      OPTIONAL MATCH (assignedResponder:Responder)-[:ASSIGNED_TO]->(incident)
      WITH incident, victim, head(collect(assignedResponder)) AS assignedResponder
      RETURN incident.id AS id,
        victim.id AS victimId,
        victim.fullName AS fullName,
        victim.phone AS phone,
        assignedResponder.id AS assignedResponderId,
        assignedResponder.fullName AS assignedResponderName,
        incident.emergencyType AS category,
        incident.urgency AS urgency,
        incident.status AS status,
        CASE
          WHEN toUpper(coalesce(incident.status, 'PENDING')) IN ['PENDING', 'UNASSIGNED', 'CLUBBED', 'ASSIGNED', 'IN_PROGRESS'] THEN true
          ELSE false
        END AS isActiveIncident,
        incident.address AS address,
        incident.description AS description,
        incident.location.latitude AS lat,
        incident.location.longitude AS lng
      ORDER BY incident.urgency DESC
    `)
  } catch (error) {
    console.error("[getIncidents] Neo4j query failed:", error)
    throw new Error("Unable to load incident data.")
  }

  return incidents.map((doc) => ({
    ...doc,
    fullName: doc.fullName || doc.name || doc.requesterName || "Anonymous",
    phone: doc.phone || doc.contactPhone || doc.phoneNumber || "No phone provided",
    title: (doc.fullName && doc.category) ? `${doc.fullName} - ${doc.category}` : (doc.category || "Emergency Request"),
    lat: Number(doc.lat),
    lng: Number(doc.lng),
    location: { lat: Number(doc.lat), lng: Number(doc.lng) },
    status: doc.status || "PENDING",
    isActiveIncident: doc.isActiveIncident === true,
    isAssigned: Boolean(doc.assignedResponderId),
    category: normalizeResponderCategory(doc.category) || doc.category || "General Emergency",
    urgency: normalizeUrgency(doc.urgency),
    description: doc.description || "",
  }))
}

export async function acceptIncident(incidentId) {
  const session = await auth()
  if (!session?.user) return { error: "Please sign in before accepting a task." }
  if (session.user.role !== "responder") return { error: "Only responders can accept tasks." }

  const normalizedIncidentId = typeof incidentId === "string" ? incidentId.trim() : ""
  if (!/^[a-f\d]{24}$/i.test(normalizedIncidentId)) {
    return { error: "Invalid incident ID." }
  }
  if (!session.user.email) return { error: "Unable to verify the signed-in responder." }

  try {
    await dbConnect()
    const responder = await User.findOne({
      email: session.user.email,
      role: "responder",
    }).select("_id name fullName email type teamType category").lean()

    if (!responder) return { error: "Responder account not found." }

    const incident = await Incident.findById(normalizedIncidentId).select("_id category").lean()
    if (!incident) return { error: "Incident not found." }

    const responderCategory = categoryForResponder(responder)
    const incidentCategory = normalizeResponderCategory(incident.category)
    if (!responderCategory || responderCategory !== incidentCategory) {
      return {
        error: "Unauthorized: You can only accept emergency tasks matching your team specialization.",
      }
    }

    const result = await acceptIncidentForResponder({
      incidentId: normalizedIncidentId,
      responderId: responder._id.toString(),
      responderName: responder.fullName || responder.name || "Responder",
      responderEmail: responder.email,
    })

    if (result.success) {
      const mongoAssignment = await Incident.findOneAndUpdate(
        {
          _id: normalizedIncidentId,
          category: { $regex: categoryRegex(responderCategory) },
          status: { $in: UNASSIGNED_INCIDENT_STATUSES },
        },
        {
          $set: {
            status: "ASSIGNED",
            assignedResponder: responder._id,
            assignedAt: new Date(),
          },
        },
        { new: true },
      ).lean()

      if (!mongoAssignment) {
        throw new Error("Neo4j accepted the task but its MongoDB incident could not be updated.")
      }
      const responderUpdate = await User.updateOne(
        { _id: responder._id, role: "responder" },
        { $set: { status: "DISPATCHED" } },
      )
      if (responderUpdate.matchedCount !== 1) {
        throw new Error("Neo4j accepted the task but responder availability could not be updated in MongoDB.")
      }
      return JSON.parse(
        JSON.stringify({
          success: true,
          assignment: toDashboardIncident(mongoAssignment),
        }),
      )
    }
    if (result.reason === "INCIDENT_NOT_FOUND") return { error: "Incident not found." }
    if (result.reason === "INVALID_INCIDENT_STATUS") {
      return { error: `This task cannot be accepted from its current status (${result.status || "unknown"}).` }
    }
    return { error: "Another responder accepted this task first. Refresh the map and try another task." }
  } catch (error) {
    console.error("[acceptIncident] Assignment failed:", error.name, error.code || "")
    return { error: "Unable to accept this task right now. Please try again." }
  }
}

export async function getResponderDashboardData(responderId) {
  const responder = await getAuthenticatedResponder(responderId)
  console.log("=== RESQGRID DIAGNOSTIC ===")

  let diagnosticIncidents = []
  let responderNearCoordinatesValid = null
  let diagnosticMatchingCategoryCount = 0
  let diagnosticInvalidCoordinateCount = 0
  try {
    const targetResponder = await User.findById(responderId)
      .select("_id type teamType lat lng location")
      .lean()
    const responderLocationCoordinates = targetResponder?.location?.coordinates
    const responderNearCoordinates = [
      Number(targetResponder?.lng ?? responderLocationCoordinates?.[0]),
      Number(targetResponder?.lat ?? responderLocationCoordinates?.[1]),
    ]
    responderNearCoordinatesValid = hasValidGeoCoordinates(responderNearCoordinates)

    console.log("Target responder:", {
      id: targetResponder?._id?.toString() ?? String(responderId),
      type: targetResponder?.type ?? null,
      teamType: targetResponder?.teamType ?? null,
      normalizedCategory:
        categoryForResponder(targetResponder || {}) || null,
      locationCoordinates: responderLocationCoordinates ?? null,
      locationCoordinatesValid: hasValidGeoCoordinates(responderLocationCoordinates),
      effectiveGeoNearCoordinates: responderNearCoordinates,
      effectiveGeoNearCoordinatesValid: responderNearCoordinatesValid,
    })

    diagnosticIncidents = await Incident.find({
      status: { $in: UNASSIGNED_INCIDENT_STATUSES },
    })
      .select("_id status category location geoLocation lat lng")
      .lean()

    const incidentDiagnostics = diagnosticIncidents.map((incident) => ({
      id: incident._id.toString(),
      status: incident.status,
      category: incident.category,
      normalizedCategory: normalizeResponderCategory(incident.category),
      categoryMatchesResponder:
        normalizeResponderCategory(incident.category) === categoryForResponder(responder),
      resolvedCoordinates: incidentCoordinates(incident),
      resolvedCoordinatesValid: incidentCoordinates(incident) !== null,
      geoLocationType: incident.geoLocation?.type ?? null,
      geoLocationCoordinates: incident.geoLocation?.coordinates ?? null,
      locationCoordinates: incident.location?.coordinates ?? null,
      locationLatLng: incident.location
        ? { lat: incident.location.lat ?? null, lng: incident.location.lng ?? null }
        : null,
      topLevelLatLng:
        incident.lat !== undefined || incident.lng !== undefined
          ? { lat: incident.lat ?? null, lng: incident.lng ?? null }
          : null,
    }))
    console.log(
      "All raw PENDING/UNASSIGNED incidents (diagnostic fields):",
      incidentDiagnostics,
    )

    diagnosticInvalidCoordinateCount = incidentDiagnostics.filter(
      (incident) => !incident.resolvedCoordinatesValid,
    ).length
    diagnosticMatchingCategoryCount = incidentDiagnostics.filter(
      (incident) => incident.categoryMatchesResponder,
    ).length
    let initialLikelyCause =
      "Review the category/status query and resolved-coordinate candidate counts below."
    if (responderNearCoordinatesValid === false) {
      initialLikelyCause = "Invalid responder coordinates: route calculations have no valid start point."
    } else if (diagnosticIncidents.length === 0) {
      initialLikelyCause = "No incidents have PENDING or UNASSIGNED status; inspect status counts."
    } else if (diagnosticMatchingCategoryCount === 0) {
      initialLikelyCause = "No unassigned incident category matches the responder's normalized category."
    } else if (diagnosticInvalidCoordinateCount > 0) {
      initialLikelyCause =
        "One or more unassigned incidents lack valid GeoJSON or legacy coordinates."
    }

    console.log("Initial diagnostic summary:", {
      responderCategory: categoryForResponder(responder) || null,
      unassignedIncidentCount: diagnosticIncidents.length,
      categoryMatchingIncidentCount: diagnosticMatchingCategoryCount,
      invalidIncidentCoordinateCount: diagnosticInvalidCoordinateCount,
      responderNearCoordinatesValid,
      likelyCause: initialLikelyCause,
    })

    const statusCounts = await Incident.aggregate([
      { $group: { _id: "$status", count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ])
    console.log("Incident status counts:", statusCounts)
  } catch (error) {
    console.error("[getResponderDashboardData] Diagnostic read failed:", error)
  }

  const latitude = toCoordinateNumber(
    responder.lat ?? responder.location?.coordinates?.[1],
  )
  const longitude = toCoordinateNumber(
    responder.lng ?? responder.location?.coordinates?.[0],
  )
  if (
    latitude === null ||
    longitude === null ||
    Number.isNaN(latitude) ||
    Number.isNaN(longitude) ||
    latitude < -90 ||
    latitude > 90 ||
    longitude < -180 ||
    longitude > 180
  ) {
    throw new Error("Responder location is missing or invalid.")
  }

  const responderCategory = categoryForResponder(responder)
  if (!responderCategory) {
    throw new Error("Responder specialization is missing.")
  }

  const matchFilter = {
    category: { $regex: categoryRegex(responderCategory) },
    status: { $in: UNASSIGNED_INCIDENT_STATUSES },
  }
  console.log("Responder Category:", responderCategory, "Query Match Filter:", matchFilter)

  const matchingIncidents = await Incident.find(matchFilter).lean()
  const candidates = matchingIncidents
    .map((incident) => ({
      incident,
      coordinates: incidentCoordinates(incident),
    }))
    .filter(
      ({ incident, coordinates }) =>
        coordinates &&
        normalizeResponderCategory(incident.category) === responderCategory,
    )
    .sort(
      (first, second) =>
        distanceBetweenCoordinates(
          [longitude, latitude],
          first.coordinates,
        ) -
        distanceBetweenCoordinates(
          [longitude, latitude],
          second.coordinates,
        ),
    )
    .slice(0, 5)
  console.log("Dashboard incident query evaluation:", {
    responderCategory,
    matchFilter,
    matchingIncidentCount: matchingIncidents.length,
    invalidCoordinateIncidentCount: matchingIncidents.filter(
      (incident) => incidentCoordinates(incident) === null,
    ).length,
    validCoordinateCandidateCount: candidates.length,
    candidateCategories: candidates.map(({ incident, coordinates }) => ({
      id: incident._id.toString(),
      category: incident.category,
      normalizedCategory: normalizeResponderCategory(incident.category),
      coordinates,
    })),
    likelyCause:
      candidates.length > 0
        ? "The nearby SOS query returned candidates."
        : matchingIncidents.length === 0
          ? "No incidents matched the category and PENDING/UNASSIGNED status filter."
          : "Matching incidents have missing/invalid coordinates or non-matching normalized category keys.",
  })

  const routedRequests = await Promise.all(
    candidates.map(async ({ incident, coordinates }) => {
      const [incidentLongitude, incidentLatitude] = coordinates
      const routeUrl = `https://router.project-osrm.org/route/v1/driving/${longitude},${latitude};${incidentLongitude},${incidentLatitude}?overview=false`
      let roadDistanceKm = null
      let driveTimeMins = null
      try {
        const response = await fetch(routeUrl, { cache: "no-store" })
        if (response.ok) {
          const routeData = await response.json()
          const route = routeData.code === "Ok" ? routeData.routes?.[0] : null
          if (
            route &&
            Number.isFinite(route.distance) &&
            Number.isFinite(route.duration)
          ) {
            roadDistanceKm = Number((route.distance / 1000).toFixed(2))
            driveTimeMins = Number((route.duration / 60).toFixed(1))
          } else {
            console.warn(
              `[getResponderDashboardData] OSRM returned no valid route for incident ${incident._id}.`,
            )
          }
        } else {
          console.warn(
            `[getResponderDashboardData] OSRM request failed with status ${response.status} for incident ${incident._id}.`,
          )
        }
      } catch (error) {
        console.warn(
          `[getResponderDashboardData] OSRM request failed for incident ${incident._id}; using straight-line distance.`,
          error,
        )
      }

      if (roadDistanceKm === null || driveTimeMins === null) {
        const fallbackDistanceKm =
          distanceBetweenCoordinates(
            [longitude, latitude],
            [incidentLongitude, incidentLatitude],
          ) / 1000
        roadDistanceKm = Number(fallbackDistanceKm.toFixed(2))
        driveTimeMins = Math.round(fallbackDistanceKm * 2)
      }

      const urgency = normalizeUrgency(incident.urgency)
      const priorityScore =
        (URGENCY_WEIGHTS[urgency] || 50) - roadDistanceKm * 2

      return {
        ...toDashboardIncident(incident),
        location: {
          ...incident.location,
          lng: incidentLongitude,
          lat: incidentLatitude,
        },
        category: normalizeResponderCategory(incident.category),
        urgency,
        status: String(incident.status ?? "PENDING"),
        isAssigned: false,
        roadDistanceKm,
        driveTimeMins,
        priorityScore,
      }
    }),
  )
  const liveRequests = routedRequests
    .sort((first, second) => second.priorityScore - first.priorityScore)
    .map((incident, index) => ({
      ...incident,
      urgencyRankLabel:
        index === 0
          ? "PRIORITY 1 · IMMEDIATE RESPONSE"
          : index === 1
            ? "PRIORITY 2 · URGENT DISPATCH"
            : "PRIORITY 3 · STANDARD DISPATCH",
      rankIndex: index + 1,
    }))

  const [activeTask, historyTasks] = await Promise.all([
    Incident.findOne({
      assignedResponder: responder._id,
      status: { $in: ACTIVE_INCIDENT_STATUSES },
    })
      .sort({ updatedAt: -1 })
      .lean(),
    Incident.find({
      assignedResponder: responder._id,
      status: { $in: COMPLETED_INCIDENT_STATUSES },
    })
      .sort({ updatedAt: -1 })
      .lean(),
  ])

  return {
    success: true,
    liveRequests: JSON.parse(JSON.stringify(liveRequests)),
    activeTask: activeTask
      ? JSON.parse(JSON.stringify(toDashboardIncident(activeTask)))
      : null,
    historyTasks: JSON.parse(
      JSON.stringify(historyTasks.map(toDashboardIncident)),
    ),
  }
}

export async function completeSOSRequest(incidentId, responderId) {
  try {
    const responder = await getAuthenticatedResponder(responderId)
    const normalizedIncidentId = assertObjectId(incidentId, "incident ID")
    const completedAt = new Date()
    const completedIncident = await Incident.findOneAndUpdate(
      {
        _id: normalizedIncidentId,
        assignedResponder: responder._id,
        status: { $in: ACTIVE_INCIDENT_STATUSES },
      },
      {
        $set: {
          status: "RESOLVED",
          completedAt,
        },
      },
      { new: true },
    ).lean()

    if (!completedIncident) {
      return { error: "This incident is not assigned to you or is no longer active." }
    }

    const responderUpdate = await User.updateOne(
      { _id: responder._id, role: "responder" },
      { $set: { status: "AVAILABLE" } },
    )
    if (responderUpdate.matchedCount !== 1) {
      throw new Error("Responder availability could not be updated in MongoDB.")
    }

    const neo4jSession = driver.session()
    try {
      await neo4jSession.executeWrite(async (transaction) => {
        const incidentDelete = await transaction.run(
          `
            MATCH (i:Incident {id: $incidentId})
            OPTIONAL MATCH (v:Victim)-[r:SUBMITTED_SOS]->(i)
            OPTIONAL MATCH (resp:Responder)-[a:ASSIGNED_TO]->(i)
            DETACH DELETE i
            RETURN count(DISTINCT i) AS deleted
          `,
          { incidentId: normalizedIncidentId },
        )
        const deleted = incidentDelete.records[0]?.get("deleted")?.toNumber()
        if (deleted !== 1) {
          throw new Error("Incident graph node was not found during completion.")
        }

        const responderState = await transaction.run(
          `
            MATCH (resp:Responder {id: $responderId})
            SET resp.status = "AVAILABLE"
            RETURN resp.id AS id
          `,
          { responderId: responder._id.toString() },
        )
        if (responderState.records.length !== 1) {
          throw new Error("Responder graph node was not found during completion.")
        }
      })
    } finally {
      await neo4jSession.close()
    }

    return JSON.parse(
      JSON.stringify({
        success: true,
        incident: toDashboardIncident(completedIncident),
      }),
    )
  } catch (error) {
    console.error("[completeSOSRequest] Completion failed:", error)
    return { error: error.message || "Unable to complete this task right now." }
  }
}

export async function clearAllIncidents() {
  const session = await auth()
  if (session?.user?.role !== "root") {
    throw new Error("Forbidden: only root administrators can clear all incidents.")
  }

  await dbConnect()
  await Incident.deleteMany({})
  await runCypher(`
    MATCH (i:Incident)
    OPTIONAL MATCH (v:Victim)-[r:SUBMITTED_SOS]->(i)
    OPTIONAL MATCH (resp:Responder)-[a:ASSIGNED_TO]->(i)
    DETACH DELETE i, v
  `)
  await runCypher(`
    MATCH (resp:Responder)
    SET resp.status = "AVAILABLE"
  `)
  await User.updateMany(
    { role: "responder" },
    { $set: { status: "AVAILABLE" } },
  )

  return {
    success: true,
    message: "All incidents and associated graph nodes have been cleared.",
  }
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
