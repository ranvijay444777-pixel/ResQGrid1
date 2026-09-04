import { NextResponse } from "next/server"
import { runCypher } from "@/lib/neo4j"

export async function GET() {
  try {
    const incidents = await runCypher(`
      MATCH (incident:Incident)-[:LOCATED_AT]->(location:Location)
      RETURN incident.id AS id,
        incident.category AS category,
        incident.urgency AS urgency,
        incident.description AS description,
        location.lat AS lat,
        location.lng AS lng
      ORDER BY incident.urgency DESC
    `)

    return NextResponse.json({ incidents })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    )
  }
}
