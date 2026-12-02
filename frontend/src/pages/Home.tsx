import { useEffect, useState } from "react"; // React tools
import { api } from "../api"; // backend calls
import { useAuth } from "../AuthContext"; // who is logged in
import { usePlayer } from "../PlayerContext";
import SongCard from "../components/SongCard"; // one song tile
import type { Playlist, Song, SongPage } from "../types"; // data shapes
import { errMsg } from "../utils"; // error helper

export default function Home() {
  const { user } = useAuth(); // login state
  const { updateSongArtwork } = usePlayer();
  const [search, setSearch] = useState(""); // what the user typed in the search box
  const [debounced, setDebounced] = useState(""); // search text after a short pause
  const [genre, setGenre] = useState(""); // genre filter
  const [sort, setSort] = useState("-createdAt"); // sort order
  const [page, setPage] = useState(1); // current page
  const [reload, setReload] = useState(0); // bump this number to refetch
  const [data, setData] = useState<SongPage | null>(null); // the songs on screen
  const [loading, setLoading] = useState(true); // are we fetching?
  const [error, setError] = useState(""); // fetch error message
  const [playlists, setPlaylists] = useState<Playlist[]>([]); // my playlists
  const [notice, setNotice] = useState(""); // small pop-up message

  useEffect(() => { // wait 400ms after typing before searching
    const t = setTimeout(() => { setDebounced(search); setPage(1); }, 400); // apply the search, go to page 1
    return () => clearTimeout(t); // cancel if the user keeps typing
  }, [search]);

  useEffect(() => { // fetch songs whenever a filter changes
    let ignore = false; // lets us ignore out-of-date replies
    setLoading(true); // show the loading state
    api.getSongs({ search: debounced, genre, sort, page, limit: 12 }) // ask the backend
      .then((d) => { if (!ignore) { setData(d); setError(""); } }) // show the songs
      .catch((e) => { if (!ignore) setError(errMsg(e)); }) // show the error
      .finally(() => { if (!ignore) setLoading(false); }); // done loading
    return () => { ignore = true; }; // a newer request replaced this one
  }, [debounced, genre, sort, page, reload]);

  useEffect(() => { // load my playlists for the "add" menu
    if (!user) { setPlaylists([]); return; } // logged out: none
    api.getPlaylists().then(setPlaylists).catch(() => setPlaylists([])); // load them
  }, [user]);

  const flash = (msg: string) => { // show a message for 2.5 seconds
    setNotice(msg); // show it
    setTimeout(() => setNotice(""), 2500); // hide it later
  };

  const addToPlaylist = async (playlistId: string, songId: string) => { // add a song to a playlist
    try { // try it
      await api.addSong(playlistId, songId); // call the backend
      flash("Added to playlist ✓"); // success message
    } catch (e) { // it failed
      flash(errMsg(e)); // show why
    }
  };

  const removeSong = async (song: Song) => { // delete a song
    if (!window.confirm(`Delete "${song.title}"?`)) return; // ask first
    try { // try it
      await api.deleteSong(song._id); // call the backend
      setReload((n) => n + 1); // refresh the list
    } catch (e) { // it failed
      flash(errMsg(e)); // show why
    }
  };

  const updateCover = async (song: Song, coverImage: string) => {
    try {
      const updated = await api.updateSong(song._id, { coverImage });
      setData((current) => current && ({
        ...current,
        songs: current.songs.map((item) => item._id === song._id ? { ...item, coverImage: updated.coverImage } : item),
      }));
      if (updated.coverImage) updateSongArtwork(song._id, updated.coverImage);
      flash("Artwork updated");
      return true;
    } catch (e) {
      flash(errMsg(e));
      return false;
    }
  };

  const songs = data?.songs ?? []; // the songs to display

  return ( // the home page
    <>
      {/* big headline area */}
      <section className="hero">
        {/* gradient headline */}
        <h1>Discover music <span className="grad-text">made by people</span></h1>
        {/* short description */}
        <p className="muted">Search, stream and collect songs from musicians around the world.</p>
      </section>
      {/* search and filter controls */}
      <div className="toolbar">
        {/* search by title */}
        <input className="input grow" placeholder="Search songs…" value={search} onChange={(e) => setSearch(e.target.value)} />
        {/* filter by genre */}
        <input className="input" placeholder="Genre" value={genre} onChange={(e) => { setGenre(e.target.value); setPage(1); }} />
        {/* choose the sort order */}
        <select className="input" value={sort} onChange={(e) => { setSort(e.target.value); setPage(1); }}>
          {/* newest first */}
          <option value="-createdAt">Newest</option>
          {/* oldest first */}
          <option value="createdAt">Oldest</option>
          {/* A to Z */}
          <option value="title">Title A–Z</option>
          {/* Z to A */}
          <option value="-title">Title Z–A</option>
        </select>
      </div>
      {/* show an error if the fetch failed */}
      {error && <p className="error">{error}</p>}
      {/* loading message */}
      {loading && <p className="empty">Loading songs…</p>}
      {/* nothing found */}
      {!loading && !error && songs.length === 0 && <p className="empty">No songs found.</p>}
      {/* the grid of song cards */}
      <div className="grid">
        {/* one card per song */}
        {songs.map((s) => <SongCard key={s._id} song={s} list={songs} playlists={playlists} onAdd={addToPlaylist} onDelete={removeSong} onUpdateCover={updateCover} />)}
      </div>
      {/* page buttons, only if there is more than one page */}
      {data && data.pages > 1 && (
        <div className="pager">
          {/* previous page */}
          <button className="btn ghost" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Prev</button>
          {/* "Page 2 of 5" */}
          <span className="muted">Page {data.page} of {data.pages}</span>
          {/* next page */}
          <button className="btn ghost" disabled={page >= data.pages} onClick={() => setPage(page + 1)}>Next →</button>
        </div>
      )}
      {/* small pop-up message */}
      {notice && <div className="toast">{notice}</div>}
    </>
  );
}