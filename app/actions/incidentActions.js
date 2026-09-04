"use server"

import { dbConnect } from "@/lib/db"
import Incident from "@/models/Incident"
import { runCypher } from "@/lib/neo4j"

export async function createIncident(formData) {
  const fullName = formData.get("fullName") || "Anonymous"
  const phone = formData.get("phone") || "No phone provided"
  const category = formData.get("category")
  const urgency = formData.get("urgency")
  const description = formData.get("description")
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
    location: { lat: numericLat, lng: numericLng },
  })

  try {
    await runCypher(
      `
        CREATE (incident:Incident {
          id: $id,
          fullName: $fullName,
          phone: $phone,
          category: $category,
          urgency: $urgency,
          description: $description
        })
        CREATE (location:Location { lat: $lat, lng: $lng })
        CREATE (incident)-[:LOCATED_AT]->(location)
      `,
      {
        id: mongoDoc._id.toString(),
        fullName,
        phone,
        category,
        urgency,
        description,
        lat: numericLat,
        lng: numericLng,
      },
    )
    console.log("[createIncident] Neo4j write succeeded")
  } catch (error) {
    console.error("[createIncident] Neo4j Error:", error)
    throw error
  }

  return { success: true, id: mongoDoc._id.toString() }
}

export async function getIncidents() {
  const incidents = await runCypher(`
    MATCH (incident:Incident)-[:LOCATED_AT]->(location:Location)
    RETURN incident.id AS id,
      incident.fullName AS fullName,
      incident.phone AS phone,
      incident.category AS category,
      incident.urgency AS urgency,
      incident.status AS status,
      incident.description AS description,
      location.lat AS lat,
      location.lng AS lng
    ORDER BY incident.urgency DESC
  `)

  return incidents.map((doc) => ({
    ...doc,
    fullName: doc.fullName || doc.name || doc.requesterName || "Anonymous",
    phone: doc.phone || doc.contactPhone || doc.phoneNumber || "No phone provided",
    title: (doc.fullName && doc.category) ? `${doc.fullName} - ${doc.category}` : (doc.category || "Emergency Request"),
    lat: Number(doc.lat),
    lng: Number(doc.lng),
    location: { lat: Number(doc.lat), lng: Number(doc.lng) },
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
      responder.name AS name,
      responder.type AS type,
      responder.lat AS lat,
      responder.lng AS lng,
      responder.status AS status
    ORDER BY responder.name ASC
  `)
}
