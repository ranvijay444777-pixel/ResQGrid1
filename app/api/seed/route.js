import { NextResponse } from "next/server"
import { runCypher } from "@/lib/neo4j"

const responders = [
  {
    id: "resp_1",
    name: "Alpha Medic Team",
    type: "Ambulance",
    lat: 12.835,
    lng: 80.145,
    status: "AVAILABLE",
  },
  {
    id: "resp_2",
    name: "Bravo Fire Squad",
    type: "Fire Truck",
    lat: 12.84,
    lng: 80.138,
    status: "AVAILABLE",
  },
  {
    id: "resp_3",
    name: "Charlie Rescue Boat",
    type: "Boat",
    lat: 12.828,
    lng: 80.15,
    status: "AVAILABLE",
  },
]

const query = `
  UNWIND $responders AS responder
  MERGE (node:Responder { id: responder.id })
  SET node.name = responder.name,
      node.type = responder.type,
      node.lat = responder.lat,
      node.lng = responder.lng,
      node.status = responder.status
`

export async function GET() {
  try {
    await runCypher(query, { responders })

    return NextResponse.json({
      success: true,
      message: "Responders seeded and reset to AVAILABLE!",
    })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    )
  }
}
