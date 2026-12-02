import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import ArtworkImage from "../components/ArtworkImage";
import { usePlayer } from "../PlayerContext";
import type { Song, SongLyrics } from "../types";
import { activeLyricIndex, parseSyncedLyrics } from "../lyrics";
import { coverStyle, errMsg } from "../utils";

interface LyricsLocationState {
  returnTo?: string;
  followPlayback?: boolean;
}

interface LyricsPageResult {
  songId: string;
  song: Song | null;
  lyrics: SongLyrics | null;
  error: string;
}

export default function LyricsPage() {
  const { songId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState = location.state as LyricsLocationState | null;
  const { current, time } = usePlayer();
  const [result, setResult] = useState<LyricsPageResult | null>(null);
  const lyricsContainer = useRef<HTMLDivElement>(null);
  const activeLine = useRef<HTMLParagraphElement>(null);

  const followPlayback = locationState?.followPlayback === true;
  const returnTo = locationState?.returnTo ?? "/";
  const currentId = current?._id;

  useEffect(() => {
    if (!followPlayback || !currentId || currentId === songId) return;
    navigate(`/lyrics/${currentId}`, {
      replace: true,
      state: { followPlayback: true, returnTo },
    });
  }, [currentId, followPlayback, navigate, returnTo, songId]);

  useEffect(() => {
    if (!songId) return;
    let ignore = false;
    Promise.all([
      api.getSong(songId),
      api.getSongLyrics(songId)
        .then((lyrics) => ({ lyrics, error: "" }))
        .catch((error: unknown) => ({ lyrics: null, error: errMsg(error) })),
    ])
      .then(([song, lyricsResult]) => {
        if (!ignore) setResult({ songId, song, ...lyricsResult });
      })
      .catch((error: unknown) => {
        if (!ignore) setResult({ songId, song: null, lyrics: null, error: errMsg(error) });
      });
    return () => { ignore = true; };
  }, [songId]);

  const pageResult = result?.songId === songId ? result : null;
  const lyricLines = useMemo(
    () => pageResult?.lyrics?.available && pageResult.lyrics.synced
      ? parseSyncedLyrics(pageResult.lyrics.lyrics ?? "")
      : [],
    [pageResult],
  );
  const syncToAudio = currentId === songId;
  const activeIndex = syncToAudio ? activeLyricIndex(lyricLines, time) : -1;

  useEffect(() => {
    if (activeIndex < 0 || !lyricsContainer.current || !activeLine.current) return;
    const container = lyricsContainer.current;
    const line = activeLine.current;
    container.scrollTo({
      top: line.offsetTop - (container.clientHeight - line.clientHeight) / 2,
      behavior: "smooth",
    });
  }, [activeIndex]);

  const close = () => navigate(returnTo);

  return (
    <section className="lyrics-page">
      <section className="lyrics-panel">
        <div className="lyrics-topbar">
          <span className="grad-text">Wavelength Lyrics</span>
          <button className="btn ghost" onClick={close} aria-label="Close lyrics">Close</button>
        </div>

        {!pageResult && <p className="empty">Loading lyrics…</p>}
        {pageResult?.error && <p className="error">{pageResult.error}</p>}
        {pageResult?.song && (
          <>
            <header className="lyrics-song">
              <div className="lyrics-cover" style={coverStyle(pageResult.song.title)}>
                <ArtworkImage
                  key={`${pageResult.song._id}-${pageResult.song.coverImage}`}
                  src={pageResult.song.coverImage}
                  title={pageResult.song.title}
                />
              </div>
              <div className="lyrics-song-info">
                <h1>{pageResult.song.title}</h1>
                <p className="muted">{pageResult.song.artist}</p>
                {currentId !== songId && <p className="lyrics-hint">Play this song to follow synchronized lyrics.</p>}
              </div>
            </header>

            {pageResult.lyrics?.available ? (
              <>
                <div className={`lyrics-content${pageResult.lyrics.synced ? " synced" : ""}`} ref={lyricsContainer}>
                  {pageResult.lyrics.synced ? (
                    lyricLines.map((line, index) => (
                      <p
                        key={`${line.time}-${index}`}
                        ref={index === activeIndex ? activeLine : null}
                        className={`lyric-line${index === activeIndex ? " active" : ""}`}
                      >
                        {line.text || "\u00a0"}
                      </p>
                    ))
                  ) : (
                    (pageResult.lyrics.lyrics ?? "").split(/\r?\n/).map((line, index) => (
                      <p className="plain-lyric-line" key={`${index}-${line}`}>{line || "\u00a0"}</p>
                    ))
                  )}
                </div>
                <p className="lyrics-copyright">{pageResult.lyrics.copyright}</p>
                {pageResult.lyrics.pixelTrackingUrl && (
                  <img className="lyrics-tracking-pixel" src={pageResult.lyrics.pixelTrackingUrl} alt="" aria-hidden="true" />
                )}
              </>
            ) : !pageResult.error ? (
              <p className="lyrics-unavailable">Lyrics are not available for this song yet.</p>
            ) : null}
          </>
        )}
      </section>
    </section>
  );
}
