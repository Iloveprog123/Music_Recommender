import express from "express";
import cors from "cors";
import songsRouter from "./routes/songs.js";
import reviewsRouter from "./routes/reviews.js";


const app = express();
app.use(cors());
app.use(express.json());

// Main route
app.get("/", (req, res) => {
  res.send("🎵 Music Recommender API running with routes!");
});

// Use routes
app.use("/songs", songsRouter);
app.use("/reviews", reviewsRouter);

const PORT = 4000;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
