import React, { useState } from "react";
import "./App.css";

const API_BASE = "http://localhost:4000";

function App() {
  const [songs, setSongs] = useState([]);
  const [reviews, setReviews] = useState({});
  const [newSong, setNewSong] = useState({
    title: "",
    artist_name: "",
    genre: "",
    release_year: "",
  });

  const [newReview, setNewReview] = useState({
    username: "",
    rating: "",
    review_text: "",
    vibe: "",
    activity: "",
  });

  const [searchTerm, setSearchTerm] = useState("");
  const [searched, setSearched] = useState(false);
  const [showSongModal, setShowSongModal] = useState(false);

  // TOP SONGS
  const [topSongs, setTopSongs] = useState([]);
  const [showTopSongs, setShowTopSongs] = useState(false);

  // PLAYLIST
  const [showPlaylistModal, setShowPlaylistModal] = useState(false);
  const [playlistGenre, setPlaylistGenre] = useState("");
  const [playlist, setPlaylist] = useState([]);

  // ABOVE AVG ARTISTS
  const [aboveAvgArtists, setAboveAvgArtists] = useState([]);
  const [showAboveAvg, setShowAboveAvg] = useState(false);

  // Vibe + Activity recommendation system
  const [vibeOptions] = useState(["chill", "Energetic", "uplifting", "sad"]);
  const [activityOptions] = useState(["gym", "running", "studying", "Gaming"]);

  const [vibeSongs, setVibeSongs] = useState([]);
  const [activitySongs, setActivitySongs] = useState([]);

  const [showVibeModal, setShowVibeModal] = useState(false);
  const [showActivityModal, setShowActivityModal] = useState(false);

  // ⭐ Toggle states for recommendation result windows
  const [showVibeResults, setShowVibeResults] = useState(false);
  const [showActivityResults, setShowActivityResults] = useState(false);

  // ⭐ NEW: Track expanded review lists
  const [expandedReviews, setExpandedReviews] = useState({});

  const toggleReviews = (songId) => {
    setExpandedReviews((prev) => ({
      ...prev,
      [songId]: !prev[songId],
    }));
  };

  // ---------------------------------------------------------------------
  // LOAD REVIEWS
  // ---------------------------------------------------------------------
  const loadReviews = async (songId) => {
    try {
      const res = await fetch(`${API_BASE}/reviews/${songId}`);
      if (!res.ok) {
        setReviews((prev) => ({ ...prev, [songId]: [] }));
        return;
      }
      const data = await res.json();
      setReviews((prev) => ({ ...prev, [songId]: data.reviews || [] }));
    } catch (err) {
      console.error("Error loading reviews:", err);
    }
  };

  // ---------------------------------------------------------------------
  // SEARCH SONGS
  // ---------------------------------------------------------------------
  const searchSongs = async () => {
    if (!searchTerm.trim()) {
      setSongs([]);
      setSearched(false);
      return;
    }
    try {
      const res = await fetch(`${API_BASE}/songs/search/${searchTerm}`);
      const results = await res.json();

      const filtered = results.filter((r) => r.type !== "Artist");

      const normalized = filtered.map((item) => ({
        ...item,
        song_id: item.song_id || item.id || null,
        title: item.title || item.name || "Untitled",
        artist_name: item.artist_name || "",
      }));

      setSongs(normalized);
      setSearched(true);

      for (const song of normalized) await loadReviews(song.song_id);
    } catch (err) {
      console.error("Error searching songs:", err);
    }
  };

  // ---------------------------------------------------------------------
  // ADD SONG
  // ---------------------------------------------------------------------
  const addSong = async () => {
  const { title, artist_name, genre, release_year } = newSong;
  if (!title || !artist_name || !genre || !release_year)
    return alert("All fields must be filled!");

  try {
    const res = await fetch(`${API_BASE}/songs`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newSong),
    });

    const data = await res.json();

    if (!res.ok) {
      // 🔥 Show backend error to the user
      alert(data.error || "Error adding song");
      return;
    }

    // ✅ Success
    alert("✅ Song added!");
    setNewSong({
      title: "",
      artist_name: "",
      genre: "",
      release_year: "",
    });
    setShowSongModal(false);
    searchSongs();
  } catch (err) {
    console.error("Error adding song:", err);
    alert("Error adding song");
  }
};


  // ---------------------------------------------------------------------
  // Small helper to request admin password
  // ---------------------------------------------------------------------
  const requirePassword = () => {
    const password = prompt("🔒 Enter admin password:");

    const ADMIN_PASSWORD = "admin123"; // <-- set your own password

    if (password === ADMIN_PASSWORD) {
      return true;
    } else {
      alert("❌ Incorrect password");
      return false;
    }
  };

  // ---------------------------------------------------------------------
  // EDIT SONG (password protected)
  // ---------------------------------------------------------------------
  const editSong = async (songId) => {
  if (!requirePassword()) return;

  const title = prompt("Enter new title:");
  const genre = prompt("Enter new genre:");
  const release_year = prompt("Enter new release year:");

  if (!title || !genre || !release_year) return;

  try {
    const res = await fetch(`${API_BASE}/songs/${songId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, genre, release_year }),
    });

    const data = await res.json();

    // ⛔ NEW — show backend duplicate errors
    if (!res.ok) {
      alert(data.error || "Error updating song");
      return;
    }

    alert("✅ Song updated!");
    searchSongs();
  } catch (err) {
    console.error("Error updating song:", err);
    alert("Error updating song");
  }
};


  // ---------------------------------------------------------------------
  // DELETE SONG (password protected)
  // ---------------------------------------------------------------------
  const deleteSong = async (songId) => {
  if (!requirePassword()) return;

  if (!window.confirm("Are you sure you want to delete this song?")) return;

  try {
    const res = await fetch(`${API_BASE}/songs/${songId}`, {
      method: "DELETE",
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.error || "Error deleting song");
      return;
    }

    alert("🗑️ Song deleted!");
    searchSongs();
  } catch (err) {
    console.error("Error deleting song:", err);
    alert("Error deleting song");
  }
};


  // ---------------------------------------------------------------------
  // ⭐ ADD REVIEW (with vibe + activity)
  // ---------------------------------------------------------------------
  const addReview = async (songId) => {
  try {
    const res = await fetch(`${API_BASE}/reviews/${songId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newReview),
    });

    const data = await res.json();

    if (!res.ok) {
      alert(data.error || "Error adding review");
      return;
    }

    alert("✅ Review added!");
    setNewReview({
      username: "",
      rating: "",
      review_text: "",
      vibe: "",
      activity: "",
    });

    await loadReviews(songId);
  } catch (err) {
    console.error("Error adding review:", err);
    alert("Error adding review");
  }
};


  // ---------------------------------------------------------------------
  // TOP SONGS
  // ---------------------------------------------------------------------
  const loadTopSongs = async () => {
    try {
      if (!showTopSongs) {
        const res = await fetch(`${API_BASE}/songs/top/rated`);
        const data = await res.json();
        setTopSongs(data);
      }
      setShowTopSongs(!showTopSongs);
    } catch (err) {
      console.error("Error fetching top songs:", err);
    }
  };

  // ---------------------------------------------------------------------
  // PLAYLIST
  // ---------------------------------------------------------------------
  const createPlaylist = async () => {
    if (!playlistGenre.trim()) return alert("Enter a genre.");
    try {
      const res = await fetch(`${API_BASE}/songs/playlist/${playlistGenre}`);
      const data = await res.json();

      if (res.ok) {
        setPlaylist(data.playlist);
        setShowPlaylistModal(false);
      } else {
        alert("No songs found for this genre.");
      }
    } catch (err) {
      console.error("Error creating playlist:", err);
    }
  };

  // ---------------------------------------------------------------------
  // ABOVE AVG ARTISTS
  // ---------------------------------------------------------------------
  const loadAboveAverageArtists = async () => {
    try {
      if (!showAboveAvg) {
        const res = await fetch(`${API_BASE}/songs/above-average`);
        const data = await res.json();
        setAboveAvgArtists(data.artists || []);
      }
      setShowAboveAvg(!showAboveAvg);
    } catch (err) {
      console.error("Error loading artists:", err);
    }
  };

  // ---------------------------------------------------------------------
  // ⭐ LOAD VIBE-BASED SONGS
  // ---------------------------------------------------------------------
  const loadVibeSongs = async (vibe) => {
    try {
      const res = await fetch(`${API_BASE}/reviews/recommend/vibe/${vibe}`);
      const data = await res.json();

      const songIds = data.results.map((x) => x._id);

      const sqlRes = await fetch(`${API_BASE}/songs/by-ids`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songIds }),
      });

      const sqlSongs = await sqlRes.json();
      setVibeSongs(sqlSongs.songs || []);

      setShowVibeModal(false);
      setShowVibeResults(true);
    } catch (err) {
      console.error("Error loading vibe songs:", err);
    }
  };

  // ---------------------------------------------------------------------
  // ⭐ LOAD ACTIVITY-BASED SONGS
  // ---------------------------------------------------------------------
  const loadActivitySongs = async (activity) => {
    try {
      const res = await fetch(`${API_BASE}/reviews/recommend/activity/${activity}`);
      const data = await res.json();

      const songIds = data.results.map((x) => x._id);

      const sqlRes = await fetch(`${API_BASE}/songs/by-ids`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ songIds }),
      });

      const sqlSongs = await sqlRes.json();
      setActivitySongs(sqlSongs.songs || []);

      setShowActivityModal(false);
      setShowActivityResults(true);
    } catch (err) {
      console.error("Error loading activity songs:", err);
    }
  };

  // ---------------------------------------------------------------------
  // RENDER UI
  // ---------------------------------------------------------------------
  return (
    <div className="App">
      <h1>🎧 Discover New Music</h1>

      {/* SEARCH */}
      <div className="search-bar">
        <input
          type="text"
          placeholder="Search songs or artists..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <button onClick={searchSongs}>Search</button>
      </div>

      {/* ADD SONG */}
      <div className="add-song-box" onClick={() => setShowSongModal(true)}>
        ➕ Add New Song
      </div>

      {/* ADD SONG MODAL */}
      {showSongModal && (
        <div className="modal-overlay" onClick={() => setShowSongModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Add New Song</h2>

            <input
              placeholder="Title"
              value={newSong.title}
              onChange={(e) => setNewSong({ ...newSong, title: e.target.value })}
            />

            <input
              placeholder="Artist Name"
              value={newSong.artist_name}
              onChange={(e) =>
                setNewSong({ ...newSong, artist_name: e.target.value })
              }
            />

            <input
              placeholder="Genre"
              value={newSong.genre}
              onChange={(e) => setNewSong({ ...newSong, genre: e.target.value })}
            />

            <input
              placeholder="Release Year"
              value={newSong.release_year}
              onChange={(e) =>
                setNewSong({ ...newSong, release_year: e.target.value })
              }
            />

            <div className="modal-buttons">
              <button onClick={addSong}>Add Song</button>
              <button className="cancel-btn" onClick={() => setShowSongModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ⭐ TOP RATED */}
      <div className="top-rated-box" onClick={loadTopSongs}>
        ⭐ View Top 5 Songs by Rating
      </div>

      {showTopSongs && (
        <div className="top-songs-section">
          <h2>Top 5 Songs</h2>
          <ul>
            {topSongs.map((song, i) => (
              <li key={song.song_id}>
                <b>{i + 1}. {song.title}</b> — {song.genre} ({song.avg_rating}/5)
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ⭐ ABOVE AVG ARTISTS */}
      <div className="above-average-box" onClick={loadAboveAverageArtists}>
        🎓 View Artists Above Average
      </div>

      {showAboveAvg && (
  <div className="above-avg-section">
    <h2>Above-Average Artists</h2>

    {aboveAvgArtists.length === 0 ? (
      <p>No artists with ratings yet.</p>
    ) : (
      <ul>
        {aboveAvgArtists.map((a, i) => (
          <li key={i}>
            <b>{i + 1}. {a.artist_name}</b>{" "}
            — Rating:{" "}
            {a.weighted_rating !== null && a.weighted_rating !== undefined
              ? Number(a.weighted_rating).toFixed(2)
              : "N/A"}{" "}
            / 5{" "}
            ({a.rating_count} ratings)
          </li>
        ))}
      </ul>
    )}
  </div>
)}

      {/* ⭐ PLAYLIST */}
      <div
        className="playlist-box"
        onClick={() => {
          setShowPlaylistModal(true);
        }}
      >
        🎶 Create Playlist by Genre
      </div>

      {showPlaylistModal && (
        <div className="modal-overlay" onClick={() => setShowPlaylistModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Create Playlist</h2>
            <input
              placeholder="Enter genre"
              value={playlistGenre}
              onChange={(e) => setPlaylistGenre(e.target.value)}
            />
            <div className="modal-buttons">
              <button onClick={createPlaylist}>Generate</button>
              <button className="cancel-btn" onClick={() => setShowPlaylistModal(false)}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {playlist.length > 0 && (
        <div className="playlist-section">
          <h2>{playlistGenre} Playlist</h2>
          <ul>
            {playlist.map((song) => (
              <li key={song.song_id}>
                <b>{song.title}</b> — {song.artist_name}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ⭐ CHOOSE YOUR VIBE */}
      <div
        className="top-rated-box"
        onClick={() => {
          setShowVibeResults(false);
          setShowVibeModal(true);
        }}
      >
        🎧 Choose Your Vibe
      </div>

      {showVibeModal && (
        <div className="modal-overlay" onClick={() => setShowVibeModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Select a Vibe</h2>

            {vibeOptions.map((v) => (
              <button
                key={v}
                onClick={() => loadVibeSongs(v)}
                style={{ margin: "6px", padding: "8px 14px" }}
              >
                {v}
              </button>
            ))}

            <button className="cancel-btn" onClick={() => setShowVibeModal(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {showVibeResults && vibeSongs.length > 0 && (
        <div className="playlist-section">
          <h2>Your Vibe Recommendations 🎧</h2>
          <ul>
            {vibeSongs.map((song) => (
              <li key={song.song_id}>
                <b>{song.title}</b> — {song.artist_name}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ⭐ MUSIC FOR YOUR MOMENT */}
      <div
        className="playlist-box"
        onClick={() => {
          setShowActivityResults(false);
          setShowActivityModal(true);
        }}
      >
        🎵 Music for Your Moment
      </div>

      {showActivityModal && (
        <div className="modal-overlay" onClick={() => setShowActivityModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <h2>Select an Activity</h2>

            {activityOptions.map((a) => (
              <button
                key={a}
                onClick={() => loadActivitySongs(a)}
                style={{ margin: "6px", padding: "8px 14px" }}
              >
                {a}
              </button>
            ))}

            <button className="cancel-btn" onClick={() => setShowActivityModal(false)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {showActivityResults && activitySongs.length > 0 && (
        <div className="playlist-section">
          <h2>Music for Your Moment 🎵</h2>
          <ul>
            {activitySongs.map((song) => (
              <li key={song.song_id}>
                <b>{song.title}</b> — {song.artist_name}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* SEARCH RESULTS */}
      {searched && (
        <>
          <h2>Search Results</h2>
          {songs.length === 0 ? (
            <p>No songs found.</p>
          ) : (
            songs.map((song) => (
              <div className="song-card" key={song.song_id}>
                <h3>{song.title}</h3>
                <p>
                  <b>Artist:</b> {song.artist_name} | <b>Genre:</b>{" "}
                  {song.genre} | <b>Year:</b> {song.release_year}
                </p>

                <div className="song-actions">
                  <button onClick={() => editSong(song.song_id)}>Edit</button>
                  <button onClick={() => deleteSong(song.song_id)}>Delete</button>
                </div>

                {/* REVIEWS */}
                <div className="reviews">
                  <h4>Reviews</h4>

                  {reviews[song.song_id] && reviews[song.song_id].length > 0 ? (
                    <>
                      {(expandedReviews[song.song_id]
                        ? reviews[song.song_id]
                        : reviews[song.song_id].slice(0, 5)
                      ).map((r, i) => (
                        <div key={i} className="review-card">
                          <p>
                            <b>{r.username}</b> ({r.rating || "N/A"}/5):{" "}
                            {r.review_text}
                          </p>

                          {r.vibe && <p>🎧 Vibe: {r.vibe}</p>}
                          {r.activity && <p>🏃 Activity: {r.activity}</p>}

                          {r.date_posted && (
                            <small className="review-date">
                              Posted on{" "}
                              {new Date(r.date_posted).toLocaleString("en-GB", {
                                day: "numeric",
                                month: "short",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </small>
                          )}
                        </div>
                      ))}

                      {/* VIEW MORE / LESS BUTTON */}
                      {reviews[song.song_id].length > 5 && (
                        <button
                          onClick={() => toggleReviews(song.song_id)}
                          style={{
                            marginTop: "8px",
                            background: "#1db954",
                            color: "white",
                            padding: "6px 12px",
                            borderRadius: "6px",
                            border: "none",
                            cursor: "pointer",
                          }}
                        >
                          {expandedReviews[song.song_id]
                            ? "View Less"
                            : "View More"}
                        </button>
                      )}
                    </>
                  ) : (
                    <p>No reviews yet. Be the first!</p>
                  )}

                  {/* ADD REVIEW */}
                  <div className="form">
                    <input
                      placeholder="Username"
                      value={newReview.username}
                      onChange={(e) =>
                        setNewReview({ ...newReview, username: e.target.value })
                      }
                    />
                    <input
                      placeholder="Rating (1–5)"
                      value={newReview.rating}
                      onChange={(e) =>
                        setNewReview({ ...newReview, rating: e.target.value })
                      }
                    />
                    <input
                      placeholder="Your Review"
                      value={newReview.review_text}
                      onChange={(e) =>
                        setNewReview({
                          ...newReview,
                          review_text: e.target.value,
                        })
                      }
                    />

                    {/* NEW — Vibe + Activity */}
                    <input
                      placeholder="Vibe"
                      value={newReview.vibe}
                      onChange={(e) =>
                        setNewReview({ ...newReview, vibe: e.target.value })
                      }
                    />
                    <input
                      placeholder="Activity"
                      value={newReview.activity}
                      onChange={(e) =>
                        setNewReview({ ...newReview, activity: e.target.value })
                      }
                    />

                    <button onClick={() => addReview(song.song_id)}>
                      Add Review
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </>
      )}
    </div>
  );
}

export default App;
