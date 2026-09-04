import { NextResponse } from "next/server"
import { createIncident } from "@/app/actions/incidentActions"
import { findNearestResponders } from "@/app/actions/matchActions"
import { assignResponder } from "@/app/actions/dispatchActions"

export async function GET() {
  try {
    const formData = new FormData()
    formData.set("category", "Flood Evacuation")
    formData.set("urgency", "CRITICAL")
    formData.set("description", "Master integration test incident")
    formData.set("lat", "12.832")
    formData.set("lng", "80.141")

    const incidentResult = await createIncident(formData)
    const responders = await findNearestResponders(12.832, 80.141)
    const closestResponder = responders[0]

    if (!closestResponder?.id) {
      throw new Error("No matching responder found")
    }

    const assignmentResult = await assignResponder(
      closestResponder.id,
      incidentResult.id,
    )

    if (!assignmentResult.success) {
      throw new Error(assignmentResult.error || "Responder assignment failed")
    }

    return NextResponse.json({
      success: true,
      steps: {
        createIncident: incidentResult,
        findNearestResponders: responders,
        assignResponder: assignmentResult,
      },
    })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    )
  }
}
