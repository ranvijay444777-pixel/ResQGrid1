"use server"

import { dbConnect } from "@/lib/dbConnect"
import User from "@/models/User"
import bcrypt from "bcryptjs"

export async function registerUser(prevState, formData) {
  const name = String(formData.get("name") || "").trim()
  const email = String(formData.get("email") || "").trim().toLowerCase()
  const password = String(formData.get("password") || "")

  // Basic validation
  if (!name || !email || !password) {
    return { error: "All fields are required." }
  }

  if (password.length < 6) {
    return { error: "Password must be at least 6 characters long." }
  }

  try {
    await dbConnect()

    // Check if user already exists
    const existingUser = await User.findOne({ email }).lean()
    if (existingUser) {
      return { error: "An account with this email already exists." }
    }

    // Hash the password
    const hashedPassword = await bcrypt.hash(password, 10)

    // Create new user in MongoDB
    await User.create({
      name,
      email,
      password: hashedPassword,
      location: {
        type: "Point",
        coordinates: [0, 0]
      }
    })

    return { success: true }
  } catch (error) {
    console.error("Registration error:", error)
    return { error: "Something went wrong. Please try again."+error }
  }
}