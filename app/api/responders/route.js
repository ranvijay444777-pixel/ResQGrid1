import { NextResponse } from "next/server";
import { dbConnect } from "@/lib/dbConnect";
import { runCypher } from "@/lib/neo4j";
import User from "@/models/User";
import bcrypt from "bcryptjs";

export async function POST(req) {
  try {
    await dbConnect();

    const body = await req.json();
    const { name, email, password, type, location } = body;
    const responderType = ["medical", "water_rescue", "food_water", "shelter"].includes(type)
      ? type
      : null;

    const lng = Number(location?.coordinates?.[0]);
    const lat = Number(location?.coordinates?.[1]);

    if (!name || !email || !password || !responderType || isNaN(lat) || isNaN(lng)) {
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
    });

    try {
      await runCypher(
        `
          MERGE (r:Responder {id: $userId})
          SET r.name = $name,
              r.teamType = $teamType,
              r.availability = 'AVAILABLE',
              r.latitude = toFloat($lat),
              r.longitude = toFloat($lng)
        `,
        {
          userId: newResponder._id.toString(),
          name,
          teamType: responderType,
          lat,
          lng,
        },
      );
    } catch (neo4jError) {
      console.error("[responders] Neo4j sync skipped:", neo4jError);
    }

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