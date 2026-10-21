import { NextResponse } from "next/server"
import { getIncidents } from "@/app/actions/incidentActions"

export const dynamic = "force-dynamic"

export async function GET() {
  try {
    const incidents = (await getIncidents()).filter((incident) => {
      const status = String(incident.status || "").toUpperCase()
      return status !== "RESOLVED" && status !== "COMPLETED"
    })
    const activeIncidents = incidents
      .filter((incident) => incident.isActiveIncident && incident.id)
      .map(({ id, lat, lng, location, status, urgency, isAssigned }) => ({
        id,
        lat,
        lng,
        location,
        status,
        urgency,
        isAssigned,
      }))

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