"use server"

import { dbConnect } from "@/lib/dbConnect"
import User from "@/models/User"
import { normalizeResponderCategory } from "@/utils/responderCategories"

export async function getResponders() {
  await dbConnect()

  const responders = await User.find({ role: "responder" })
    .select("username fullName name phone type teamType status lat lng location")
    .lean()

  return responders.map((responder) => {
    const [locationLng, locationLat] = responder.location?.coordinates ?? []
    const lat = Number(responder.lat ?? locationLat)
    const lng = Number(responder.lng ?? locationLng)

    return {
      id: responder._id.toString(),
      username: responder.username || responder.fullName || responder.name || "Responder",
      fullName: responder.fullName || responder.name || "Responder",
      phone: responder.phone || "N/A",
      type: normalizeResponderCategory(responder.type) || normalizeResponderCategory(responder.teamType) || "Responder",
      teamType: normalizeResponderCategory(responder.teamType) || normalizeResponderCategory(responder.type) || "Responder",
      status: responder.status || "AVAILABLE",
      lat,
      lng,
      location: {
        lat,
        lng,
      },
    }
  })
}
