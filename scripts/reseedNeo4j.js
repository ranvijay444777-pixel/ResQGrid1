import mongoose from "mongoose"
import { dbConnect } from "../lib/dbConnect.js"
import { driver, runCypher } from "../lib/neo4j.js"
import Incident from "../models/Incident.js"
import User from "../models/User.js"
import { syncSOSSubmissionToNeo4j, syncResponderToNeo4j } from "../utils/neo4jSync.js"

async function reseedNeo4j() {
  await dbConnect()
  await runCypher("MATCH (n) DETACH DELETE n")

  let userCount = 0
  let responderCount = 0
  for await (const user of User.find().lean().cursor()) {
    userCount += 1
    if (user.role !== "responder") continue

    await syncResponderToNeo4j(user)
    responderCount += 1
  }

  let incidentCount = 0
  for await (const incident of Incident.find().lean().cursor()) {
    await syncSOSSubmissionToNeo4j(incident)
    incidentCount += 1
  }

  console.log(`Scanned ${userCount} users and reseeded ${responderCount} responders and ${incidentCount} incidents into Neo4j.`)
}

try {
  await reseedNeo4j()
} catch (error) {
  console.error("Failed to reseed Neo4j:", error)
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
  await driver.close()
}
