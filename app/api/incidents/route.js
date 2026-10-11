import { NextResponse } from "next/server"
import { getIncidents } from "@/app/actions/incidentActions"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const incidents = await getIncidents()
    const activeIncidents = incidents
      .filter((incident) => incident.isActiveIncident)
      .map(({ id, lat, lng, location }) => ({ id, lat, lng, location }))

    return NextResponse.json({ incidents, activeIncidents })
  } catch (error) {
    if (error.message === "Unauthorized") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    console.error("[GET /api/incidents] Request failed:", error.name)
    return NextResponse.json(
      { error: "Unable to load incidents from Neo4j." },
      { status: 500 },
    )
  }
}