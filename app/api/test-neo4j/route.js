import { NextResponse } from "next/server"
import { runCypher } from "@/lib/neo4j"

export async function GET() {
  try {
    const result = await runCypher('RETURN "Connected to Neo4j AuraDB!" AS status')

    return NextResponse.json({
      success: true,
      message: result[0].status,
    })
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: error.message,
      },
      { status: 500 },
    )
  }
}
