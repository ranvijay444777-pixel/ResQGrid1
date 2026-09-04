'use server'

import { runCypher } from '@/lib/neo4j'

export async function findNearestResponders(incidentLat, incidentLng, maxDistanceKm = 10) {
  const query = `
    MATCH (responder:Responder)
    WHERE responder.status = 'AVAILABLE'
    WITH responder,
      point.distance(
        point({ latitude: $incidentLat, longitude: $incidentLng }),
        point({ latitude: responder.lat, longitude: responder.lng })
      ) / 1000.0 AS distanceKm
    WHERE distanceKm <= $maxDistanceKm
    RETURN responder.id AS id,
      responder.name AS name,
      responder.type AS type,
      responder.lat AS lat,
      responder.lng AS lng,
      responder.status AS status,
      distanceKm
    ORDER BY distanceKm ASC
  `

  return runCypher(query, {
    incidentLat,
    incidentLng,
    maxDistanceKm,
  })
}
