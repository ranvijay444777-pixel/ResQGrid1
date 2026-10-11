"use server"

import { auth } from "@/auth"
import { dbConnect } from "@/lib/db"
import Incident from "@/models/Incident"
import User from "@/models/User"
import { runCypher } from "@/lib/neo4j"
import { acceptIncidentForResponder } from "@/utils/dispatch"
import { syncSOSSubmissionToNeo4j } from "@/utils/neo4jSync"

const URGENCY_LABELS = {
  1: "LOW",
  3: "MEDIUM",
  4: "HIGH",
  5: "CRITICAL",
}

function normalizeUrgency(value) {
  return URGENCY_LABELS[Number(value)] || String(value || "HIGH").toUpperCase()
}

export async function createIncident(formData) {
  const fullName = formData.get("fullName") || "Anonymous"
  const phone = formData.get("phone") || "No phone provided"
  const category = formData.get("category")
  const urgency = formData.get("urgency")
  const description = formData.get("description")
  const victimId = formData.get("victimId") || null
  const medicalNotes = formData.get("medicalNotes") || ""
  const address = formData.get("address") || ""
  const status = formData.get("status") || "PENDING"
  const lat = formData.get("lat")
  const lng = formData.get("lng")
  const numericLat = Number(lat)
  const numericLng = Number(lng)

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
    location: { lat: numericLat, lng: numericLng },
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
    category: doc.category || "General Emergency",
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
    }).select("_id name fullName email").lean()

    if (!responder) return { error: "Responder account not found." }

    const result = await acceptIncidentForResponder({
      incidentId: normalizedIncidentId,
      responderId: responder._id.toString(),
      responderName: responder.fullName || responder.name || "Responder",
      responderEmail: responder.email,
    })

    if (result.success) return { success: true, assignment: result }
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
