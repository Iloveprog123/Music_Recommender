import { MongoClient } from "mongodb";

const MONGO_URI = "mongodb://127.0.0.1:27017";
const client = new MongoClient(MONGO_URI);

await client.connect();

console.log("✅ Connected to MongoDB (native driver)");

const db = client.db("musicdb"); // database name
export default db;
