"use server"

import { dbConnect } from "@/lib/dbConnect"
import User from "@/models/User"

export async function getResponders() {
  await dbConnect()

  const responders = await User.find({ role: "responder" })
    .select("username fullName name phone type teamType status availability lat lng location")
    .lean()

  return responders.map((responder) => {
    const [locationLat, locationLng] = responder.location?.coordinates ?? []
    const lat = Number(responder.lat ?? locationLat)
    const lng = Number(responder.lng ?? locationLng)

    return {
      id: responder._id.toString(),
      username: responder.username || responder.fullName || responder.name || "Responder",
      fullName: responder.fullName || responder.name || "Responder",
      phone: responder.phone || "N/A",
      type: responder.type || responder.teamType || "Responder",
      teamType: responder.teamType || responder.type || "Responder",
      status: responder.status || "AVAILABLE",
      availability: responder.availability || "AVAILABLE",
      lat,
      lng,
      location: {
        lat,
        lng,
      },
    }
  })
}
