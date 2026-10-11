const mongoose = require("mongoose");

async function testConnection() {
    try {
        await mongoose.connect(process.env.MONGODB_URI);

        console.log("✅ Connected to MongoDB Atlas!");
        console.log("Database:", mongoose.connection.name);
        console.log("Host:", mongoose.connection.host);
    } catch (error) {
        console.error("❌ Connection failed:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

testConnection();