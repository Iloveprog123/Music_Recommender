import express from "express";
import pool from "../db/sql.js";
import db from "../db/mongo.js";

const router = express.Router();

/* -------------------------------------------------------------------------- */
/* 🔧 NORMALIZATION HELPER                                                    */
/* -------------------------------------------------------------------------- */
function normalizeName(str) {
  return str
    .trim()
    .split(" ")
    .filter(Boolean)
    .map(w => w[0].toUpperCase() + w.slice(1).toLowerCase())
    .join(" ");
}

/* -------------------------------------------------------------------------- */
/* 🎵 CREATE SONG                                                             */
/* -------------------------------------------------------------------------- */
router.post("/", async (req, res) => {
  const client = await pool.connect();

  let { title, artist_name, release_year, genre } = req.body;

  // Normalize artist + title
  artist_name = normalizeName(artist_name);
  title = title.trim();

  try {
    if (!title || !artist_name || !genre || !release_year) {
      return res.status(400).json({
        error: "All fields (title, artist, year, genre) are required."
      });
    }

    // Validate release year
    const yearInt = Number(release_year);
    if (isNaN(yearInt) || yearInt < 1800 || yearInt > new Date().getFullYear()) {
      return res.status(400).json({
        error: "Release year must be a valid number."
      });
    }

    await client.query("BEGIN");

    // 1️⃣ Check if artist exists (case-insensitive)
    const artistCheck = await client.query(
      `SELECT artist_id FROM artist WHERE name ILIKE $1 LIMIT 1`,
      [artist_name]
    );

    let artist_id;
    if (artistCheck.rows.length === 0) {
      const insertArtist = await client.query(
        `INSERT INTO artist (name, genre)
         VALUES ($1, $2)
         RETURNING artist_id`,
        [artist_name, genre]
      );
      artist_id = insertArtist.rows[0].artist_id;
    } else {
      artist_id = artistCheck.rows[0].artist_id;
    }

    // 2️⃣ Duplicate SONG check (same artist + same title)
    const songCheck = await client.query(
      `SELECT song_id
       FROM song
       WHERE artist_id = $1 AND title ILIKE $2
       LIMIT 1`,
      [artist_id, title]
    );

    if (songCheck.rows.length > 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({
        error: "❌ This song already exists for this artist."
      });
    }

    // 3️⃣ Insert new song
    const insertSong = await client.query(
      `INSERT INTO song (title, artist_id, release_year, genre)
       VALUES ($1, $2, $3, $4)
       RETURNING *`,
      [title, artist_id, yearInt, genre]
    );

    await client.query("COMMIT");

    res.status(201).json({
      message: "✅ Song and artist saved successfully",
      song: insertSong.rows[0],
    });
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Transaction failed:", err);
    res.status(500).json({ error: "Transaction failed" });
  } finally {
    client.release();
  }
});

/* -------------------------------------------------------------------------- */
/* ✏️ UPDATE SONG                                                             */
/* -------------------------------------------------------------------------- */
router.put("/:id", async (req, res) => {
  const songId = Number(req.params.id);
  const { title, genre, release_year } = req.body;

  try {
    // 1️⃣ Get the artist of this song
    const currentSong = await pool.query(
      `SELECT s.title, a.name AS artist_name
       FROM song s
       JOIN artist a ON s.artist_id = a.artist_id
       WHERE s.song_id = $1`,
      [songId]
    );

    if (currentSong.rows.length === 0)
      return res.status(404).json({ error: "Song not found" });

    const artistName = currentSong.rows[0].artist_name;

    // 2️⃣ Check if SAME ARTIST already has a song with the NEW title
    const duplicateCheck = await pool.query(
      `SELECT s.song_id
       FROM song s
       JOIN artist a ON s.artist_id = a.artist_id
       WHERE LOWER(s.title) = LOWER($1)
         AND LOWER(a.name) = LOWER($2)
         AND s.song_id <> $3
       LIMIT 1`,
      [title, artistName, songId]
    );

    if (duplicateCheck.rows.length > 0) {
      return res.status(400).json({
        error: `❌ This artist already has a song titled "${title}".`,
      });
    }

    // 3️⃣ Update the song safely
    const result = await pool.query(
      `UPDATE song
       SET title = $1, genre = $2, release_year = $3
       WHERE song_id = $4
       RETURNING *`,
      [title, genre, release_year, songId]
    );

    res.json(result.rows[0]);

  } catch (err) {
    console.error("Error updating song:", err);
    res.status(500).json({ error: "Error updating song" });
  }
});


/* -------------------------------------------------------------------------- */
/* 🗑️ DELETE SONG + DELETE SQL RATINGS + MongoDB Reviews                      */
/* -------------------------------------------------------------------------- */
router.delete("/:id", async (req, res) => {
  const songId = Number(req.params.id);

  try {
    // 1️⃣ Delete SQL ratings for this song
    await pool.query("DELETE FROM rating WHERE song_id = $1", [songId]);

    // 2️⃣ Delete SQL song
    await pool.query("DELETE FROM song WHERE song_id = $1", [songId]);

    // 3️⃣ Delete MongoDB reviews
    const mongo = db.collection("songs_reviews");
    const result = await mongo.deleteMany({ song_id: songId });

    res.json({
      message: "🗑️ Song, SQL ratings, and MongoDB reviews deleted successfully",
      deletedReviews: result.deletedCount,
    });
  } catch (err) {
    console.error("Error deleting song:", err);
    res.status(500).send("Error deleting song");
  }
});

/* -------------------------------------------------------------------------- */
/* 🔍 SEARCH SONGS USING VIEW: song_with_artist                                */
/* -------------------------------------------------------------------------- */
router.get("/search/:term", async (req, res) => {
  const term = `%${req.params.term}%`;
  try {
    const query = `
      SELECT
        song_id AS id,
        title AS name,
        artist_name,
        genre,
        release_year,
        'Song' AS type
      FROM song_with_artist
      WHERE title ILIKE $1 OR genre ILIKE $1 OR artist_name ILIKE $1
      ORDER BY title ASC
    `;

    const result = await pool.query(query, [term]);
    res.json(result.rows);
  } catch (err) {
    console.error("Error searching songs:", err);
    res.status(500).send("Error searching songs");
  }
});

/* -------------------------------------------------------------------------- */
/* ⭐ TOP 5 SONGS BY RATING USING VIEW: song_avg_rating                        */
/* -------------------------------------------------------------------------- */
router.get("/top/rated", async (req, res) => {
  try {
    // 1️⃣ Get global average rating (C)
    const globalAvgResult = await pool.query(`
      SELECT AVG(rating)::numeric(10,2) AS global_avg
      FROM rating;
    `);

    const C = Number(globalAvgResult.rows[0].global_avg) || 0;

    // Minimum reviews required before trusting ratings
    const m = 5;

    // 2️⃣ Get all songs with avg + rating_count
    const songsResult = await pool.query(`
      SELECT *
      FROM song_avg_rating;
    `);

    const songs = songsResult.rows;

    // 3️⃣ Compute Bayesian weighted rating for each song
    const rated = songs.map((song) => {
      const R = Number(song.avg_rating) || 0;
      const v = Number(song.rating_count) || 0;

      const weighted =
        (v / (v + m)) * R + (m / (v + m)) * C;

      return {
        ...song,
        weighted_rating: Number(weighted.toFixed(3))
      };
    });

    // 4️⃣ Sort by weighted rating
    rated.sort((a, b) => b.weighted_rating - a.weighted_rating);

    // 5️⃣ Return top 5
    res.json(rated.slice(0, 5));

  } catch (err) {
    console.error(err);
    res.status(500).send("Error fetching top songs");
  }
});


/* -------------------------------------------------------------------------- */
/* 🎓 ABOVE-AVERAGE ARTISTS USING VIEW: above_avg_artists                     */
/* -------------------------------------------------------------------------- */
router.get("/above-average", async (req, res) => {
  try {
    const result = await pool.query(`SELECT * FROM above_avg_artists`);
    res.json({
      message: "🎓 Artists with above-average ratings",
      artists: result.rows,
    });
  } catch (err) {
    console.error("Error running subquery:", err);
    res.status(500).json({ error: "Error running subquery" });
  }
});


/* -------------------------------------------------------------------------- */
/* 🎶 PLAYLIST BY GENRE                                                       */
/* -------------------------------------------------------------------------- */
router.get("/playlist/:genre", async (req, res) => {
  const genre = req.params.genre;
  try {
    const result = await pool.query(
      `
      SELECT
        s.song_id,
        s.title,
        a.name AS artist_name,
        s.genre,
        s.release_year,
        COALESCE(ROUND(AVG(r.rating), 2), 0) AS avg_rating
      FROM song s
      JOIN artist a ON s.artist_id = a.artist_id
      LEFT JOIN rating r ON s.song_id = r.song_id
      WHERE LOWER(s.genre) = LOWER($1)
      GROUP BY s.song_id, a.name, s.genre, s.release_year
      ORDER BY RANDOM()
      LIMIT 10
      `,
      [genre]
    );

    if (result.rows.length === 0)
      return res.status(404).json({ message: "No songs found for this genre" });

    res.json({
      genre,
      playlist: result.rows,
    });
  } catch (err) {
    console.error("Error creating playlist:", err);
    res.status(500).send("Error creating playlist");
  }
});

/* -------------------------------------------------------------------------- */
/* ⭐ FETCH SONGS BY IDS (for MongoDB recommendations)                         */
/* -------------------------------------------------------------------------- */
router.post("/by-ids", async (req, res) => {
  const { songIds } = req.body;

  if (!songIds || songIds.length === 0)
    return res.json({ songs: [] });

  try {
    const result = await pool.query(
      `SELECT song_id, title, artist_name
       FROM song_with_artist
       WHERE song_id = ANY ($1)`,
      [songIds]
    );

    res.json({ songs: result.rows });
  } catch (err) {
    console.error("❌ Error fetching songs by ids:", err);
    res.status(500).json({ error: "SQL fetch failed" });
  }
});

export default router;
