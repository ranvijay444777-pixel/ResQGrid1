import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/dbConnect";
import User from "@/models/User";
import bcrypt from "bcryptjs";

export async function POST(req) {
  try {
    await dbConnect();

    const body = await req.json();
    const { name, email, password, type, location } = body;

    // Responder locations are stored as [latitude, longitude].
    const lat = Number(location?.coordinates?.[0]);
    const lng = Number(location?.coordinates?.[1]);

    if (!name || !email || !password || isNaN(lat) || isNaN(lng)) {
      return NextResponse.json(
        { error: "Missing required responder fields or coordinates." },
        { status: 400 }
      );
    }

    // Check specific duplicate constraints
    const existingEmail = await User.findOne({ email: email.toLowerCase() });
    if (existingEmail) {
      return NextResponse.json(
        { error: "A responder with this email already exists." },
        { status: 409 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Save with backwards-compatible properties for MapView
    const newResponder = await User.create({
      username: name,
      fullName: name,
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      role: "responder",
      type,
      teamType: type,
      lat,
      lng,
      location: {
        type: "Point",
        coordinates: [lat, lng],
        lat,
        lng,
      },
    });

    return NextResponse.json(
      { success: true, responder: newResponder },
      { status: 201 }
    );
  } catch (error) {
    // Handle MongoDB duplicate key errors (code 11000)
    if (error.code === 11000) {
      const duplicateField = Object.keys(error.keyPattern || {})[0] || "field";
      return NextResponse.json(
        { error: `A responder with this ${duplicateField} already exists.` },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: error.message || "Internal Server Error" },
      { status: 500 }
    );
  }
}