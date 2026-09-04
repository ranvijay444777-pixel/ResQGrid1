import { NextResponse } from "next/server"
import { findNearestResponders } from "@/app/actions/matchActions"

export async function GET() {
  try {
    const responders = await findNearestResponders(12.832, 80.141, 10)

    return NextResponse.json({ success: true, responders })
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error.message },
      { status: 500 },
    )
  }
}
