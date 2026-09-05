import { auth } from "@/auth";
import {dbConnect} from "@/lib/dbConnect";
import User from "@/models/User";
import bcrypt from "bcryptjs";
import { syncResponderToNeo4j } from "@/utils/neo4jSync";

export async function POST(request) {
  try {
    // Check authentication
    const session = await auth();

    if (!session) {
      return Response.json(
        { error: "Unauthorized" },
        { status: 401 }
      );
    }

    // Check authorization
    if (session.user.role !== "root") {
      return Response.json(
        { error: "Forbidden" },
        { status: 403 }
      );
    }

    // Get form data
    const {
      name,
      email,
      password,
      phone,
      type,
      responderRole,
      capabilities,
      organization,
      locationName,
      location,
    } = await request.json();

    // Validate fields
    if (!name || !email || !password) {
      return Response.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    await dbConnect();

    // Check if email already exists
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return Response.json(
        { error: "A user with this email already exists" },
        { status: 409 }
      );
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create responder
    const responder = await User.create({
      name,
      email,
      phone,
      password: hashedPassword,
      role: "responder",
      type,
      responderRole,
      capabilities,
      organization,
      locationName,
      location,
    });

    // Sync responder to Neo4j
    await syncResponderToNeo4j(responder);

    return Response.json(
      {
        message: "Responder team created successfully",
        responder: {
          id: responder._id,
          name: responder.name,
          email: responder.email,
          role: responder.role,
          type: responder.type,
        },
      },
      { status: 201 }
    );

  } catch (error) {
    console.error("Create responder error:", error);

    return Response.json(
      { error: "Failed to create responder team" },
      { status: 500 }
    );
  }
}