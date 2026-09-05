import { runCypher } from "../lib/neo4j.js"

const schemaQueries = [
  "CREATE POINT INDEX incident_location_point IF NOT EXISTS FOR (i:Incident) ON (i.location)",
  "CREATE POINT INDEX responder_location_point IF NOT EXISTS FOR (r:Responder) ON (r.location)",
  "CREATE INDEX victim_id_lookup IF NOT EXISTS FOR (v:Victim) ON (v.id)",
  "CREATE INDEX victim_status_lookup IF NOT EXISTS FOR (v:Victim) ON (v.status)",
  "CREATE INDEX incident_id_lookup IF NOT EXISTS FOR (i:Incident) ON (i.id)",
  "CREATE INDEX incident_status_lookup IF NOT EXISTS FOR (i:Incident) ON (i.status)",
  "CREATE INDEX responder_id_lookup IF NOT EXISTS FOR (r:Responder) ON (r.id)",
  "CREATE INDEX responder_status_lookup IF NOT EXISTS FOR (r:Responder) ON (r.status)",
]

async function dropExistingIndexes() {
  const indexes = await runCypher("SHOW INDEXES YIELD name RETURN name")
  for (const { name } of indexes) {
    await runCypher(`DROP INDEX \`${String(name).replaceAll("`", "``")}\` IF EXISTS`)
  }
}

async function initializeSchema() {
  await dropExistingIndexes()
  for (const query of schemaQueries) await runCypher(query)
  console.log("Neo4j schema initialized.")
}

initializeSchema().catch((error) => {
  console.error("Failed to initialize Neo4j schema:", error)
  process.exitCode = 1
})
