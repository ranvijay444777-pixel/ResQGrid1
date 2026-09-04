'use server'

import { runCypher } from '@/lib/neo4j'

export async function assignResponder(responderId, incidentId) {
  const query = `
    MATCH (r:Responder { id: $responderId }), (i:Incident { id: $incidentId })
    SET r.status = 'DISPATCHED'
    CREATE (r)-[:ASSIGNED_TO { assignedAt: datetime() }]->(i)
  `

  try {
    await runCypher(query, { responderId, incidentId })

    return {
      success: true,
      message: 'Responder assigned successfully',
    }
  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    }
  }
}
