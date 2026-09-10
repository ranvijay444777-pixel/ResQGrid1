"use server"

import { dbConnect } from "@/lib/db"
import Incident from "@/models/Incident"
import { runCypher } from "@/lib/neo4j"
import { syncSOSSubmissionToNeo4j } from "@/utils/neo4jSync"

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

  if (!Number.isFinite(numericLat) || !Number.isFinite(numericLng)
    || numericLat < -90 || numericLat > 90
    || numericLng < -180 || numericLng > 180) {
    throw new TypeError("A valid latitude and longitude are required")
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
  const incidents = await runCypher(`
    MATCH (victim:Victim)-[:SUBMITTED_SOS]->(incident:Incident)
    RETURN incident.id AS id,
      victim.id AS victimId,
      victim.fullName AS fullName,
      victim.phone AS phone,
      incident.emergencyType AS category,
      incident.urgency AS urgency,
      incident.status AS status,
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
    status: doc.status || "PENDING",
    category: doc.category || "General Emergency",
    urgency: doc.urgency || "HIGH",
    description: doc.description || "",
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
