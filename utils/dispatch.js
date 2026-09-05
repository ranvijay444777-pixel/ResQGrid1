import neo4j from "neo4j-driver"
import { runCypher } from "../lib/neo4j.js"

export async function findNearestResponders(incidentId, radiusInMeters = 10000, limit = 10) {
  if (!incidentId) throw new TypeError("incidentId is required")
  if (!Number.isFinite(Number(radiusInMeters)) || Number(radiusInMeters) < 0) {
    throw new TypeError("radiusInMeters must be a non-negative number")
  }
  if (!Number.isInteger(Number(limit)) || Number(limit) < 1) {
    throw new TypeError("limit must be a positive integer")
  }

  return runCypher(
    `
      MATCH (incident:Incident {id: $incidentId})
      WHERE incident.location IS NOT NULL
      MATCH (responder:Responder {status: "AVAILABLE"})
      WHERE responder.location IS NOT NULL
      WITH incident, responder, point.distance(incident.location, responder.location) AS distance
      WHERE distance <= $radiusInMeters
      RETURN responder.id AS id,
        responder.fullName AS fullName,
        responder.status AS status,
        responder.location.latitude AS latitude,
        responder.location.longitude AS longitude,
        distance
      ORDER BY distance ASC
      LIMIT $limit
    `,
    {
      incidentId: String(incidentId),
      radiusInMeters: neo4j.int(Number(radiusInMeters)),
      limit: neo4j.int(Number(limit)),
    },
  )
}

export async function assignResponderToIncident(
  responderId,
  incidentId,
  { status = "ASSIGNED", delayReason = "", updatedAt = Date.now() } = {},
) {
  if (!responderId) throw new TypeError("responderId is required")
  if (!incidentId) throw new TypeError("incidentId is required")

  return runCypher(
    `
      MATCH (responder:Responder {id: $responderId})
      MATCH (incident:Incident {id: $incidentId})
      MERGE (responder)-[assignment:ASSIGNED_TO]->(incident)
      SET assignment.status = $status,
          assignment.delayReason = $delayReason,
          assignment.updatedAt = $updatedAt,
          responder.status = 'DISPATCHED',
          incident.status = 'ASSIGNED'
      RETURN responder.id AS responderId,
        incident.id AS incidentId,
        assignment.status AS status,
        assignment.delayReason AS delayReason,
        assignment.updatedAt AS updatedAt
    `,
    {
      responderId: String(responderId),
      incidentId: String(incidentId),
      status: String(status),
      delayReason: String(delayReason),
      updatedAt: Number(updatedAt),
    },
  )
}
