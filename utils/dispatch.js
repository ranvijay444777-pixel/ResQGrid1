import neo4j from "neo4j-driver"
import driver, { runCypher } from "../lib/neo4j.js"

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

export async function acceptIncidentForResponder({ incidentId, responderId, responderName, responderEmail }) {
  const session = driver.session()

  try {
    return await session.executeWrite(async (transaction) => {
      const incidentLock = await transaction.run(
        `
          MATCH (incident:Incident {id: $incidentId})
          SET incident._acceptLock = true
          REMOVE incident._acceptLock
          RETURN incident.status AS status
        `,
        { incidentId },
      )

      if (incidentLock.records.length === 0) {
        return { success: false, reason: "INCIDENT_NOT_FOUND" }
      }

      const incidentStatus = String(incidentLock.records[0].get("status") ?? "").toUpperCase()
      if (!["PENDING", "UNASSIGNED"].includes(incidentStatus)) {
        return { success: false, reason: "INVALID_INCIDENT_STATUS", status: incidentStatus }
      }

      await transaction.run(
        `
          MERGE (responder:Responder {id: $responderId})
          ON CREATE SET responder.username = $responderEmail,
                        responder.fullName = $responderName,
                        responder.status = 'AVAILABLE'
          ON MATCH SET responder.username = coalesce(responder.username, $responderEmail),
                        responder.fullName = coalesce(responder.fullName, $responderName),
                        responder.status = coalesce(responder.status, 'AVAILABLE')
        `,
        { responderId, responderName, responderEmail },
      )

      const assignment = await transaction.run(
        `
          MATCH (incident:Incident {id: $incidentId})
          MATCH (responder:Responder {id: $responderId})
          WHERE incident.status IN ['PENDING', 'UNASSIGNED']
          MERGE (responder)-[assignment:ASSIGNED_TO]->(incident)
          SET assignment.status = 'IN_PROGRESS',
              assignment.updatedAt = $updatedAt,
              incident.status = 'IN_PROGRESS',
              responder.status = 'DISPATCHED'
          RETURN incident.id AS incidentId,
            incident.status AS incidentStatus,
            responder.id AS responderId,
            responder.fullName AS responderName,
            responder.status AS responderStatus
        `,
        { incidentId, responderId, updatedAt: Date.now() },
      )

      if (assignment.records.length === 0) {
        return { success: false, reason: "ASSIGNMENT_CONFLICT" }
      }

      return { success: true, ...assignment.records[0].toObject() }
    })
  } finally {
    await session.close()
  }
}
