import pool from "./db/sql.js";
import db from "./db/mongo.js";

const collection = db.collection("songs_reviews");

const cleanMongo = async () => {
  const sqlSongs = await pool.query("SELECT song_id FROM song;");
  const validIds = sqlSongs.rows.map(r => r.song_id);

  const result = await collection.deleteMany({
    song_id: { $nin: validIds }
  });

  console.log(`🗑️ Deleted ${result.deletedCount} invalid reviews.`);
  process.exit();
};

cleanMongo();
