import neo4j from "neo4j-driver"

const NEO4J_URI = process.env.NEO4J_URI
const NEO4J_USERNAME = process.env.NEO4J_USERNAME
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD

if (!NEO4J_URI || !NEO4J_USERNAME || !NEO4J_PASSWORD) {
  throw new Error(
    "Please define NEO4J_URI, NEO4J_USERNAME, and NEO4J_PASSWORD in .env.local",
  )
}

const driver =
  process.env.NODE_ENV !== "production" && global._neo4jDriver
    ? global._neo4jDriver
    : neo4j.driver(
        NEO4J_URI,
        neo4j.auth.basic(NEO4J_USERNAME, NEO4J_PASSWORD),
      )

if (process.env.NODE_ENV !== "production") {
  global._neo4jDriver = driver
}

export async function runCypher(query, params = {}) {
  const session = driver.session()

  try {
    const result = await session.run(query, params)
    return result.records.map((record) => record.toObject())
  } finally {
    await session.close()
  }
}

export default driver
