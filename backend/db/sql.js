import pkg from "pg";
const { Pool } = pkg;

const pool = new Pool({
  user: "postgres",          // PostgreSQL username
  host: "localhost",
  database: "MusicRec",      // database name
  password: "postgres",      // PostgreSQL password
  port: 5432,
});

// -------------------------------------------------------------
// 🟢 Test database connection
// -------------------------------------------------------------
pool
  .connect()
  .then((client) => {
    console.log("✅ Connected to PostgreSQL");
    client.release();
  })
  .catch((err) =>
    console.error("❌ PostgreSQL connection error:", err.stack)
  );


// -------------------------------------------------------------
// 🔧 AUTO-CREATE SQL INDEXES ON STARTUP
// -------------------------------------------------------------
(async () => {
  try {
    console.log("🔍 Ensuring PostgreSQL indexes...");

    // SONG TABLE — used in search, playlist, joins
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_song_title 
      ON song (title);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_song_genre 
      ON song (genre);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_song_artist_id 
      ON song (artist_id);
    `);

    // ARTIST TABLE — used in search + join
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_artist_name 
      ON artist (name);
    `);

    // RATING TABLE — used in AVG(), ORDER BY, top songs
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_rating_song_id 
      ON rating (song_id);
    `);

    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_rating_rating 
      ON rating (rating);
    `);

    // USER TABLE — used during review sync
    await pool.query(`
      CREATE INDEX IF NOT EXISTS idx_user_username 
      ON "User" (username);
    `);

    console.log("✅ PostgreSQL indexes ready!");
  } catch (err) {
    console.error("❌ Error creating SQL indexes:", err);
  }
})();

export default pool;
