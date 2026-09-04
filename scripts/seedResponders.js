import { runCypher } from "../lib/neo4j.js"

const responders = [
  {
    id: "RESP-ALPHA-MEDIC",
    name: "Alpha Medic Team",
    type: "Ambulance",
    lat: 12.835,
    lng: 80.145,
  },
  {
    id: "RESP-BRAVO-FIRE",
    name: "Bravo Fire Squad",
    type: "Fire Truck",
    lat: 12.84,
    lng: 80.138,
  },
  {
    id: "RESP-CHARLIE-BOAT",
    name: "Charlie Rescue Boat",
    type: "Boat",
    lat: 12.828,
    lng: 80.15,
  },
]

const query = `
  UNWIND $responders AS responder
  MERGE (node:Responder { id: responder.id })
  SET node.name = responder.name,
      node.type = responder.type,
      node.lat = responder.lat,
      node.lng = responder.lng,
      node.status = "AVAILABLE"
`

async function seedResponders() {
  try {
    await runCypher(query, { responders })
    console.log(`Seeded ${responders.length} responder nodes in Neo4j.`)
  } catch (error) {
    console.error("Failed to seed responder nodes:", error)
    process.exitCode = 1
  }
}

seedResponders()
