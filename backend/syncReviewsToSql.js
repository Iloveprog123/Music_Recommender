// syncReviewsToSql.js
import pool from "./db/sql.js";
import db from "./db/mongo.js";

const collection = db.collection("songs_reviews");

async function sync() {
  try {
    console.log("⏳ Loading MongoDB reviews...");
    const reviews = await collection.find({}).toArray();

    console.log(`📦 Found ${reviews.length} total reviews.`);

    let inserted = 0;
    let skippedMissingSong = 0;
    let skippedDuplicate = 0;
    let createdUsers = 0;

    for (const review of reviews) {
      const { song_id, username, rating } = review;

      // --------------------------
      // 1️⃣ Check if SQL song exists
      // --------------------------
      const songCheck = await pool.query(
        "SELECT song_id FROM song WHERE song_id = $1",
        [song_id]
      );

      if (songCheck.rows.length === 0) {
        console.log(
          `⛔ Skipping review: song_id ${song_id} does NOT exist in SQL.`
        );
        skippedMissingSong++;
        continue;
      }

      // --------------------------
      // 2️⃣ Ensure SQL user exists
      // --------------------------
      let user_id;

      const userCheck = await pool.query(
        'SELECT user_id FROM "User" WHERE username = $1',
        [username]
      );

      if (userCheck.rows.length === 0) {
        // Create the missing user
        const newUser = await pool.query(
          'INSERT INTO "User" (username) VALUES ($1) RETURNING user_id;',
          [username]
        );

        user_id = newUser.rows[0].user_id;
        createdUsers++;

        console.log(`👤 Created new SQL user: "${username}" (id=${user_id})`);
      } else {
        user_id = userCheck.rows[0].user_id;
      }

      // --------------------------
      // 3️⃣ Check duplicates
      // --------------------------
      const dupCheck = await pool.query(
        "SELECT * FROM rating WHERE user_id = $1 AND song_id = $2",
        [user_id, song_id]
      );

      if (dupCheck.rows.length > 0) {
        skippedDuplicate++;
        continue;
      }

      // --------------------------
      // 4️⃣ Insert rating
      // --------------------------
      await pool.query(
        `INSERT INTO rating (user_id, song_id, rating)
         VALUES ($1, $2, $3);`,
        [user_id, song_id, rating]
      );

      inserted++;
    }

    // Summary
    console.log("\n============================");
    console.log("  ⭐ SYNC COMPLETE");
    console.log("============================");
    console.log(`🟢 Inserted ratings: ${inserted}`);
    console.log(`🟡 Created new users: ${createdUsers}`);
    console.log(`⚠️ Skipped duplicates: ${skippedDuplicate}`);
    console.log(`⛔ Skipped missing songs: ${skippedMissingSong}`);
    console.log("============================\n");

  } catch (err) {
    console.error("❌ Sync failed:", err);
  } finally {
    pool.end();
    process.exit();
  }
}

sync();
