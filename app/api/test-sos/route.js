import { createIncident } from "@/app/actions/incidentActions"
import { NextResponse } from "next/server"

export async function GET() {
  try {
    const formData = new FormData()
    formData.set("category", "Flood Evacuation")
    formData.set("urgency", "CRITICAL")
    formData.set("description", "Test dual-write trigger")
    formData.set("lat", "12.832")
    formData.set("lng", "80.141")

    const result = await createIncident(formData)

    return NextResponse.json({ success: true, result })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    )
  }
}
