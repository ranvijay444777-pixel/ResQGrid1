
require("@next/env").loadEnvConfig(process.cwd());

const { MongoClient } = require("mongodb");
const neo4j = require("neo4j-driver");

const MONGODB_URI = process.env.MONGODB_URI;
const NEO4J_URI = process.env.NEO4J_URI;
const NEO4J_USERNAME = process.env.NEO4J_USERNAME;
const NEO4J_PASSWORD = process.env.NEO4J_PASSWORD;

const DB_NAME = process.env.MONGODB_DB || "ResQ";
const COLLECTION_NAME = "incidents";

// Adjust these if your schemas use different property names.
const MONGO_DESCRIPTION_FIELD =
    process.env.MONGO_DESCRIPTION_FIELD || "description";

const NEO4J_DESCRIPTION_FIELD =
    process.env.NEO4J_DESCRIPTION_FIELD || "description";

// Deletions are disabled unless explicitly enabled.
const APPLY_DELETIONS =
    process.env.APPLY_DELETIONS === "true";

function normalizeDescription(value) {
    if (typeof value !== "string") return null;

    const normalized = value
        .normalize("NFKC")
        .trim()
        .replace(/\s+/g, " ")
        .toLowerCase();

    return normalized.length > 0 ? normalized : null;
}

async function syncIncidents() {
    if (
        !MONGODB_URI ||
        !NEO4J_URI ||
        !NEO4J_USERNAME ||
        !NEO4J_PASSWORD
    ) {
        throw new Error("Missing database credentials in environment.");
    }

    for (const field of [
        MONGO_DESCRIPTION_FIELD,
        NEO4J_DESCRIPTION_FIELD
    ]) {
        if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(field)) {
            throw new Error(`Invalid description field: ${field}`);
        }
    }

    const mongoClient = new MongoClient(MONGODB_URI);

    const driver = neo4j.driver(
        NEO4J_URI,
        neo4j.auth.basic(NEO4J_USERNAME, NEO4J_PASSWORD)
    );

    const session = driver.session();

    try {
        await mongoClient.connect();
        await driver.verifyConnectivity();

        const collection = mongoClient
            .db(DB_NAME)
            .collection(COLLECTION_NAME);

        // Fetch descriptions from MongoDB.
        const mongoDocs = await collection.find(
            {},
            {
                projection: {
                    _id: 1,
                    [MONGO_DESCRIPTION_FIELD]: 1
                }
            }
        ).toArray();

        // Fetch descriptions and internal node IDs from Neo4j.
        const graphResult = await session.run(
            `MATCH (i:Incident)
             RETURN elementId(i) AS nodeId,
                    i.${NEO4J_DESCRIPTION_FIELD} AS description`
        );

        const graphNodes = graphResult.records.map(record => ({
            nodeId: record.get("nodeId"),
            description: record.get("description")
        }));

        console.log("\n=== ResQGrid Description Sync ===");
        console.log("Mode:", APPLY_DELETIONS ? "LIVE" : "DRY RUN");
        console.log("MongoDB incidents:", mongoDocs.length);
        console.log("Neo4j incidents:", graphNodes.length);

        // Protect against accidentally connecting to an empty database.
        if (mongoDocs.length === 0 || graphNodes.length === 0) {
            throw new Error(
                "One database is empty. Aborting without deleting anything."
            );
        }

        const mongoEntries = mongoDocs.map(doc => ({
            id: doc._id,
            key: normalizeDescription(
                doc[MONGO_DESCRIPTION_FIELD]
            )
        }));

        const graphEntries = graphNodes.map(node => ({
            nodeId: node.nodeId,
            key: normalizeDescription(node.description)
        }));

        // Count how many records share each normalized description.
        function countKeys(entries) {
            const counts = new Map();

            for (const entry of entries) {
                if (!entry.key) continue;

                counts.set(
                    entry.key,
                    (counts.get(entry.key) || 0) + 1
                );
            }

            return counts;
        }

        const mongoCounts = countKeys(mongoEntries);
        const graphCounts = countKeys(graphEntries);

        // Any description duplicated in either database is ambiguous.
        const ambiguousKeys = new Set();

        for (const [key, count] of mongoCounts) {
            if (count > 1) ambiguousKeys.add(key);
        }

        for (const [key, count] of graphCounts) {
            if (count > 1) ambiguousKeys.add(key);
        }

        const mongoKeys = new Set(mongoCounts.keys());
        const graphKeys = new Set(graphCounts.keys());

        const commonKeys = [...mongoKeys].filter(
            key => graphKeys.has(key) && !ambiguousKeys.has(key)
        );

        // Only uniquely described records can be considered for deletion.
        const mongoOrphans = mongoEntries.filter(entry =>
            entry.key &&
            !ambiguousKeys.has(entry.key) &&
            !graphKeys.has(entry.key)
        );

        const graphOrphans = graphEntries.filter(entry =>
            entry.key &&
            !ambiguousKeys.has(entry.key) &&
            !mongoKeys.has(entry.key)
        );

        const missingMongoDescriptions = mongoEntries.filter(
            entry => !entry.key
        );

        const missingGraphDescriptions = graphEntries.filter(
            entry => !entry.key
        );

        console.log("\n--- Comparison ---");
        console.log("Common unique descriptions:", commonKeys.length);
        console.log("MongoDB-only candidates:", mongoOrphans.length);
        console.log("Neo4j-only candidates:", graphOrphans.length);
        console.log("Ambiguous descriptions skipped:", ambiguousKeys.size);
        console.log(
            "MongoDB incidents with missing descriptions:",
            missingMongoDescriptions.length
        );
        console.log(
            "Neo4j nodes with missing descriptions:",
            missingGraphDescriptions.length
        );

        if (mongoOrphans.length) {
            console.log("\nMongoDB deletion candidates:");

            mongoOrphans.forEach(entry => {
                console.log(`  ${String(entry.id)}: ${entry.key}`);
            });
        }

        if (graphOrphans.length) {
            console.log("\nNeo4j deletion candidates:");

            graphOrphans.forEach(entry => {
                console.log(`  ${entry.nodeId}: ${entry.key}`);
            });
        }

        if (ambiguousKeys.size) {
            console.log("\nAmbiguous descriptions skipped:");

            for (const key of ambiguousKeys) {
                console.log(
                    `  ${key} (MongoDB: ${mongoCounts.get(key) || 0}, ` +
                    `Neo4j: ${graphCounts.get(key) || 0})`
                );
            }
        }

        if (!APPLY_DELETIONS) {
            console.log(
                "\nDRY RUN: no records were deleted.\n" +
                "Review the candidates before enabling live mode."
            );
            return;
        }

        // Delete MongoDB records by their exact _id values.
        if (mongoOrphans.length) {
            const result = await collection.deleteMany({
                _id: {
                    $in: mongoOrphans.map(entry => entry.id)
                }
            });

            console.log(
                "\nMongoDB records deleted:",
                result.deletedCount
            );
        }

        // Delete Neo4j nodes by their exact element IDs.
        // DETACH DELETE also removes their attached relationships.
        if (graphOrphans.length) {
            const result = await session.run(
                `MATCH (i:Incident)
                 WHERE elementId(i) IN $nodeIds
                 DETACH DELETE i
                 RETURN count(*) AS deleted`,
                {
                    nodeIds: graphOrphans.map(entry => entry.nodeId)
                }
            );

            console.log(
                "Neo4j nodes deleted:",
                result.records[0].get("deleted").toNumber()
            );
        }

        console.log("\nSync finished.");
    } finally {
        await session.close();
        await driver.close();
        await mongoClient.close();
    }
}

syncIncidents().catch(error => {
    console.error("\nSync failed:", error);
    process.exitCode = 1;
});