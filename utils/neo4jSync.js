import driver from "../lib/neo4j.js"

const URGENCY_LEVELS = {
  LOW: 1,
  MEDIUM: 3,
  HIGH: 4,
  CRITICAL: 5,
}

function toPlainObject(document) {
  return typeof document?.toObject === "function" ? document.toObject() : document
}

function toFiniteNumber(value, fieldName) {
  const number = Number(value)
  if (!Number.isFinite(number)) {
    throw new TypeError(`${fieldName} must be a finite number`)
  }
  return number
}

function getCoordinates(document, fieldName) {
  const location = document?.location
  const coordinates = Array.isArray(location?.coordinates) ? location.coordinates : null
  const longitude = coordinates
    ? coordinates[0]
    : location?.x ?? location?.lng ?? location?.longitude ?? document?.lng
  const latitude = coordinates
    ? coordinates[1]
    : location?.y ?? location?.lat ?? location?.latitude ?? document?.lat

  return {
    latitude: toFiniteNumber(latitude, `${fieldName}.latitude`),
    longitude: toFiniteNumber(longitude, `${fieldName}.longitude`),
  }
}

function toTimestamp(value, fallback = Date.now()) {
  if (value instanceof Date) return value.getTime()
  if (value) {
    const timestamp = Number(value)
    if (Number.isFinite(timestamp)) return timestamp
    const parsedDate = new Date(value).getTime()
    if (Number.isFinite(parsedDate)) return parsedDate
  }
  return fallback
}

function toUrgency(value) {
  if (typeof value === "string" && URGENCY_LEVELS[value.toUpperCase()]) {
    return URGENCY_LEVELS[value.toUpperCase()]
  }
  return Math.min(5, Math.max(1, Math.round(toFiniteNumber(value ?? 3, "incident.urgency"))))
}

function toId(value, fieldName) {
  const id = value?.toString?.() ?? value
  if (!id) throw new TypeError(`${fieldName} is required`)
  return String(id)
}

async function runWithSession(query, params) {
  const session = driver.session()

  try {
    const result = await session.run(query, params)
    return result.records.map((record) => record.toObject())
  } finally {
    await session.close()
  }
}

export async function syncResponderToNeo4j(responder) {
  const document = toPlainObject(responder)
  const { latitude, longitude } = getCoordinates(document, "responder.location")
  const type = String(document.type ?? "medical").toLowerCase()
  const capabilities = Array.isArray(document.capabilities)
    ? document.capabilities.map((capability) => String(capability)).filter(Boolean)
    : []

  return runWithSession(
    `
        MERGE (responder:Responder {id: $id})
        SET responder.username = $username,
          responder.fullName = $fullName,
          responder.phone = $phone,
          responder.status = $status,
          responder.type = $type,
          responder.role = 'responder',
          responder.lat = toFloat($latitude),
          responder.lng = toFloat($longitude),
          responder.capabilities = $capabilities,
          responder.organization = $organization,
          responder.lastPingTimestamp = $lastPingTimestamp,
          responder.location = point({latitude: toFloat($latitude), longitude: toFloat($longitude)})
      RETURN responder.id AS id
    `,
    {
      id: toId(document._id ?? document.id, "responder.id"),
      username: String(document.username ?? document.name ?? "responder"),
      fullName: String(document.fullName ?? document.name ?? "Unnamed responder"),
      phone: String(document.phone ?? document.phoneNumber ?? ""),
      status: String(document.status ?? "AVAILABLE").toUpperCase(),
      type,
      role: String(document.responderRole ?? document.roleName ?? "Responder"),
      capabilities,
      organization: String(document.organization ?? document.organizationName ?? document.agency ?? ""),
      lastPingTimestamp: toTimestamp(document.lastPingTimestamp ?? document.updatedAt),
      latitude,
      longitude,
    },
  )
}

export async function syncSOSSubmissionToNeo4j(sosData) {
  const document = toPlainObject(sosData)
  const { latitude, longitude } = getCoordinates(document, "incident.location")
  const emergencyType = String(document.category ?? document.emergencyType ?? "medical")
  const incidentId = toId(document._id ?? document.incidentId ?? document.id, "incident.id")
  const victimId = toId(
    document.victimId ?? document.userId ?? document.user?._id ?? incidentId,
    "victim.id",
  )

  return runWithSession(
    `
      MERGE (victim:Victim {id: $victimId})
      SET victim.fullName = $victimFullName,
          victim.phone = $victimPhone,
          victim.medicalNotes = $medicalNotes

      MERGE (incident:Incident {id: $id})
      SET incident.address = $address,
          incident.emergencyType = $emergencyType,
          incident.description = $description,
          incident.status = $status,
          incident.urgency = $urgency,
          incident.createdAt = $createdAt,
          incident.location = point({latitude: toFloat($latitude), longitude: toFloat($longitude)})
      MERGE (victim)-[submission:SUBMITTED_SOS]->(incident)
      SET submission.timestamp = $submittedAt
      RETURN victim.id AS victimId, incident.id AS incidentId
    `,
    {
      id: incidentId,
      victimId,
      victimFullName: String(document.fullName ?? document.requesterName ?? document.user?.name ?? "Anonymous"),
      victimPhone: String(document.phone ?? document.user?.phone ?? ""),
      medicalNotes: String(document.medicalNotes ?? document.medicalInfo ?? ""),
      address: String(document.address ?? ""),
      emergencyType,
      description: String(document.description ?? ""),
      status: String(document.status ?? "UNASSIGNED").toUpperCase(),
      urgency: toUrgency(document.urgency),
      createdAt: toTimestamp(document.createdAt),
      submittedAt: toTimestamp(document.submittedAt ?? document.createdAt),
      latitude,
      longitude,
    },
  )
}

export async function syncIncidentToNeo4j(incident) {
  return syncSOSSubmissionToNeo4j(incident)
}
