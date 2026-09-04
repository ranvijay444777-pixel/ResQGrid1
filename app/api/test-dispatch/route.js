import { NextResponse } from "next/server"
import { assignResponder } from "@/app/actions/dispatchActions"
import { runCypher } from "@/lib/neo4j"

export async function GET() {
  try {
    const incidents = await runCypher(`
      MATCH (incident:Incident)
      RETURN incident.id AS id
      LIMIT 1
    `)
    const incidentId = incidents[0]?.id

    if (!incidentId) {
      return NextResponse.json(
        { success: false, error: "Please run /api/test-sos first" },
        { status: 400 },
      )
    }

    const testedResponderId = "resp_1"
    const result = await assignResponder(testedResponderId, incidentId)

    return NextResponse.json({
      success: true,
      testedIncidentId: incidentId,
      testedResponderId,
      result,
    })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    )
  }
}
