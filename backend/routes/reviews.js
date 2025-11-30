import express from "express";
import mongoose from "mongoose";
import db from "../db/mongo.js";
import pool from "../db/sql.js";

const router = express.Router();
const collection = db.collection("songs_reviews");

/* -------------------------------------------------------------------------- */
/* 📚 INDEXES                                                                  */
/* -------------------------------------------------------------------------- */
(async () => {
  try {
    await collection.createIndex({ song_id: 1 });
    await collection.createIndex({ song_id: 1, username: 1 }, { unique: false });
    await collection.createIndex({ date_posted: -1 });
    await collection.createIndex({ vibe: 1 });
    await collection.createIndex({ activity: 1 });
    console.log("✅ MongoDB indexes ready");
  } catch (err) {
    if (
      err.codeName !== "IndexOptionsConflict" &&
      err.codeName !== "IndexKeySpecsConflict"
    ) {
      console.error("⚠️ Index creation error:", err);
    }
  }
})();

/* ========================================================================== */
/* Helper to trim input                                                       */
/* ========================================================================== */
function clean(str) {
  return typeof str === "string" ? str.trim() : null;
}

/* ========================================================================== */
/* 💬 CREATE REVIEW                                                            */
/* ========================================================================== */
router.post("/:song_id", async (req, res) => {
  try {
    const song_id = Number.parseInt(req.params.song_id, 10);

    let { username, rating, review_text, vibe, activity } = req.body;

    username = clean(username) || "Guest";
    review_text = clean(review_text);

    /* --------------------- Validate rating (must be 1–5) --------------------- */
    let finalRating = null;

    if (rating !== undefined && rating !== null && rating !== "") {
      finalRating = Number(rating);

      if (isNaN(finalRating) || finalRating < 1 || finalRating > 5) {
        return res.status(400).json({
          error: "Rating must be a number between 1 and 5.",
        });
      }
    }

    /* ----------------- Accept ANY vibe & ANY activity input ------------------ */
    vibe = clean(vibe);
    activity = clean(activity);

    /* --------------------------- Build document ------------------------------ */
    const doc = {
      song_id,
      username,
      rating: finalRating,
      review_text,
      vibe: vibe || null,
      activity: activity || null,
      date_posted: new Date(),
    };

    /* --------------------------- 1️⃣ Insert MongoDB --------------------------- */
    await collection.insertOne(doc);
    console.log("💾 Review saved to MongoDB");

    /* --------------------------- 2️⃣ Sync to SQL ------------------------------ */
    if (finalRating !== null) {
      // Check if SQL song exists
      const songCheck = await pool.query(
        "SELECT song_id FROM song WHERE song_id = $1",
        [song_id]
      );

      if (songCheck.rows.length === 0) {
        console.log(`⛔ SQL song_id ${song_id} does not exist. Skipping SQL sync.`);
      } else {
        // Ensure SQL user exists
        let user_id;

        const userCheck = await pool.query(
          'SELECT user_id FROM "User" WHERE username = $1',
          [username]
        );

        if (userCheck.rows.length === 0) {
          const newUser = await pool.query(
            'INSERT INTO "User" (username) VALUES ($1) RETURNING user_id;',
            [username]
          );
          user_id = newUser.rows[0].user_id;
          console.log(`👤 Created SQL user "${username}" (id=${user_id})`);
        } else {
          user_id = userCheck.rows[0].user_id;
        }

        // Insert/update rating
        await pool.query(
          `INSERT INTO rating (user_id, song_id, rating)
           VALUES ($1, $2, $3)
           ON CONFLICT (user_id, song_id)
           DO UPDATE SET rating = EXCLUDED.rating`,
          [user_id, song_id, finalRating]
        );

        console.log(`🔄 Synced SQL rating for song ${song_id}`);
      }
    }

    res.status(201).json({
      message: "✅ Review added",
      review: doc,
    });
  } catch (err) {
    console.error("❌ Error adding review:", err);
    res.status(500).json({ error: "Error adding review" });
  }
});

/* ========================================================================== */
/* 💬 READ — get all reviews for a song                                       */
/* ========================================================================== */
router.get("/:song_id", async (req, res) => {
  try {
    const song_id = Number.parseInt(req.params.song_id, 10);

    const reviews = await collection
      .find({ song_id })
      .sort({ date_posted: -1 })
      .toArray();

    res.json({ reviews });
  } catch (err) {
    console.error("❌ Error fetching reviews:", err);
    res.status(500).json({ error: "Error fetching reviews" });
  }
});

/* ========================================================================== */
/* ⭐ VIBE RECOMMENDATION ENGINE (ANY vibe allowed)                            */
/* ========================================================================== */
router.get("/recommend/vibe/:vibe", async (req, res) => {
  try {
    const { vibe } = req.params;

    const results = await collection
      .aggregate([
        { $match: { vibe } },
        { $group: { _id: "$song_id", total: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $limit: 10 }
      ])
      .toArray();

    res.json({ vibe, results });
  } catch (err) {
    console.error("Error creating vibe recommendation:", err);
    res.status(500).json({ error: "Failed to load vibe recommendations" });
  }
});

/* ========================================================================== */
/* ⭐ ACTIVITY RECOMMENDATION ENGINE (ANY activity allowed)                    */
/* ========================================================================== */
router.get("/recommend/activity/:activity", async (req, res) => {
  try {
    const { activity } = req.params;

    const results = await collection
      .aggregate([
        { $match: { activity } },
        { $group: { _id: "$song_id", total: { $sum: 1 } } },
        { $sort: { total: -1 } },
        { $limit: 10 }
      ])
      .toArray();

    res.json({ activity, results });
  } catch (err) {
    console.error("Error creating activity recommendation:", err);
    res.status(500).json({ error: "Failed to load activity recommendations" });
  }
});

export default router;
