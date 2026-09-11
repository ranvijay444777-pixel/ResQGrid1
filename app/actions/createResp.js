"use server"

import { auth } from "@/auth"
import { dbConnect } from "@/lib/dbConnect"
import driver from "@/lib/neo4j"
import User from "@/models/User"
import bcrypt from "bcryptjs"

async function runNeo4j(query, params) {
  const session = driver.session()

  try {
    const result = await session.run(query, params)
    return result.records.map((record) => record.toObject())
  } finally {
    await session.close()
  }
}

export async function createResponder(formData) {
  const session = await auth()

  if (!session) throw new Error("Unauthorized")
  if (session.user.role !== "root") throw new Error("Forbidden")

  const teamName = formData.get("teamName") || formData.get("name")
  const teamType = formData.get("teamType") || formData.get("type") || "medical"
  const email = formData.get("email") || formData.get("teamEmail")
  const password = formData.get("password")
  const lat = parseFloat(formData.get("latitude") || formData.get("lat"))
  const lng = parseFloat(formData.get("longitude") || formData.get("lng"))

  if (!teamName || !email || !password || Number.isNaN(lat) || Number.isNaN(lng)) {
    return { error: "Team name, email, password, latitude, and longitude are required." }
  }

  await dbConnect()

  const existingUser = await User.findOne({ email }).lean()
  if (existingUser) return { error: "A user with this email already exists." }

  const hashedPassword = await bcrypt.hash(password, 10)
  const username = teamName
  const fullName = teamName
  const phone = "N/A"
  const responderType = ["medical", "water_rescue", "food_water", "shelter"].includes(teamType)
    ? teamType
    : "medical"
  const responder = await User.create({
    username,
    fullName,
    name: fullName,
    email,
    password: hashedPassword,
    phone,
    role: "responder",
    type: responderType,
    teamType: responderType,
    lat,
    lng,
    location: {
      type: "Point",
      coordinates: [lng, lat],
      lat,
      lng,
    },
  })

  await runNeo4j(
    `
      MERGE (r:Responder { id: $id })
      SET r.username = $username,
          r.teamType = $teamType,
          r.role = 'responder',
          r.lat = toFloat($lat),
          r.lng = toFloat($lng),
          r.location = point({ latitude: toFloat($lat), longitude: toFloat($lng) })
      RETURN r
    `,
    {
      id: responder._id.toString(),
      username,
      teamType: responderType,
      lat,
      lng,
    },
  )

  return { success: true, id: responder._id.toString() }
}
