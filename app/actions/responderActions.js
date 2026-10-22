"use server";

import { auth } from "@/auth";
import { dbConnect } from "@/lib/dbConnect";
import User from "@/models/User";

export async function getRegisteredResponderCount() {
  const session = await auth();

  if (!session?.user || session.user.role !== "root") {
    throw new Error("Forbidden: Root administrator access required.");
  }

  await dbConnect();

  return User.countDocuments({
    role: "responder",
  });
}