import { useState } from 'react';
import { socket } from '../../lib/realtime.js';
import { apiUrl } from '../../lib/config.js';
import RandomPicker from './RandomPicker.jsx';

/**
 * Search tab — type a song, paste a YouTube link, or pick from the saved
 * karaoke buffer. The search itself happens on the server (the YouTube key
 * never leaves it), and falls back to saved links when the free quota is hit.
 */
export default function SearchTab({ roomCode, onToast }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [addedId, setAddedId] = useState(null);
  const [showRandom, setShowRandom] = useState(false);

  const [link, setLink] = useState('');
  const [linkBusy, setLinkBusy] = useState(false);
  const [linkError, setLinkError] = useState('');

  const [showCatalog, setShowCatalog] = useState(false);
  const [catalog, setCatalog] = useState(null); // null = not loaded yet
  const [catalogFilter, setCatalogFilter] = useState('');
  const [catalogError, setCatalogError] = useState('');

  const search = async (event) => {
    event.preventDefault();
    if (!query.trim() || loading) return;

    setLoading(true);
    setError('');
    setNotice('');

    try {
      const response = await fetch(apiUrl(`/api/search?q=${encodeURIComponent(query.trim())}`));

      // A Vercel-style host answers unknown paths with index.html — that
      // means the API is not reachable from this deployment.
      const contentType = response.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        setResults([]);
        setError(
          'The song API is not reachable from this deployment — the host needs to set VITE_API_URL.',
        );
        return;
      }

      const data = await response.json();

      if (!response.ok) {
        setResults([]);
        setError(data.error || 'Search failed — try again.');
        return;
      }

      setResults(data.results || []);
      setNotice(data.source === 'local' ? data.notice || '' : '');
      if (!data.results?.length) {
        if (data.source === 'local') {
          setError('No saved karaoke match for that — browse the saved links or paste any YouTube link below.');
          setShowCatalog(true);
        } else {
          setError('No karaoke tracks found for that — try another spelling?');
        }
      }
    } catch {
      setError('Could not reach the party server — is the host still running?');
    } finally {
      setLoading(false);
    }
  };

  const add = (song) => {
    socket.emit('queue:add', { roomCode, song }, (ack) => {
      if (!ack?.ok) {
        onToast?.(ack?.error || 'Could not add that song', 'error');
        return;
      }
      setAddedId(song.videoId);
      setTimeout(() => setAddedId(null), 1600);
      onToast?.(`Added “${song.title}” 🎤`);
    });
  };

  /** Paste-a-link is always available, including after the API quota is gone. */
  const addLink = async (event) => {
    event.preventDefault();
    if (!link.trim() || linkBusy) return;

    setLinkBusy(true);
    setLinkError('');

    try {
      const response = await fetch(apiUrl('/api/link'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: link.trim() }),
      });
      const data = await response.json().catch(() => ({}));

      if (!response.ok || !data.song) {
        setLinkError(data.error || 'Could not read that link — check the URL and try again.');
        return;
      }

      add(data.song);
      if (data.song.metadataFallback) {
        onToast?.('Added link — title could not be fetched, so we used a placeholder 🎤');
      }
      setLink('');
    } catch {
      setLinkError('Could not reach the party server — is the host still running?');
    } finally {
      setLinkBusy(false);
    }
  };

  const toggleCatalog = async () => {
    if (showCatalog) {
      setShowCatalog(false);
      return;
    }
    setShowCatalog(true);
    if (catalog) return;

    setCatalogError('');
    try {
      const response = await fetch(apiUrl('/api/local-songs'));
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Could not load saved songs');
      setCatalog(data.results || []);
    } catch {
      setCatalogError('Saved songs could not be loaded right now.');
    }
  };

  const catalogMatches = (catalog || []).filter((song) => {
    const term = catalogFilter.trim().toLowerCase();
    if (!term) return true;
    return `${song.title} ${song.channel}`.toLowerCase().includes(term);
  });

  return (
    <div className="tab-content">
      {/* The random picker lives here now — no separate tab needed. */}
      <button
        type="button"
        className={`random-trigger ${showRandom ? 'open' : ''}`}
        onClick={() => setShowRandom((open) => !open)}
        aria-expanded={showRandom}
      >
        <span className="random-trigger-die" aria-hidden="true">
          🎲
        </span>
        <span className="random-trigger-copy">
          <strong>{showRandom ? 'Back to song search' : 'Surprise me'}</strong>
          <small>
            {showRandom
              ? 'Return to the search bar'
              : 'Pick a language, we’ll choose a karaoke hit'}
          </small>
        </span>
        <span className="random-trigger-arrow" aria-hidden="true">
          {showRandom ? '‹' : '›'}
        </span>
      </button>

      {showRandom ? (
        <RandomPicker roomCode={roomCode} onToast={onToast} />
      ) : (
        <>
          <form className="search-form" onSubmit={search}>
            <input
              className="neon-input"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search a song 🎵"
              aria-label="Search a song"
            />
            <button type="submit" className="btn btn-cyan big" disabled={loading || !query.trim()}>
              {loading ? 'Searching…' : 'Search'}
            </button>
          </form>

          {error && <p className="form-error">{error}</p>}
          {notice && <p className="local-notice">📀 {notice}</p>}

          <ul className="results">
            {results.map((song) => (
              <li key={song.videoId} className="result">
                <img className="result-thumb" src={song.thumbnail} alt="" />
                <div className="result-info">
                  <span className="result-title">{song.title}</span>
                  <span className="result-channel">{song.channel}</span>
                </div>
                <button
                  type="button"
                  className={`btn add-btn ${addedId === song.videoId ? 'added' : ''}`}
                  onClick={() => add(song)}
                >
                  {addedId === song.videoId ? 'Added ✓' : '＋ Add'}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {/* Always visible — add any specific YouTube song, quota or no quota. */}
      <div className="link-card card">
        <div className="link-card-head">
          <strong>🔗 Paste a YouTube link</strong>
          <button type="button" className="link-btn" onClick={toggleCatalog} aria-expanded={showCatalog}>
            {showCatalog ? 'Hide saved songs' : '📀 Saved karaoke links'}
          </button>
        </div>
        <form className="link-form" onSubmit={addLink}>
          <input
            className="neon-input"
            value={link}
            onChange={(event) => setLink(event.target.value)}
            placeholder="youtube.com/watch?v=… or youtu.be/…"
            aria-label="Paste a YouTube link"
            inputMode="url"
          />
          <button type="submit" className="btn btn-pink" disabled={linkBusy || !link.trim()}>
            {linkBusy ? 'Adding…' : '＋ Add'}
          </button>
        </form>
        {linkError && <p className="form-error">{linkError}</p>}

        {showCatalog && (
          <div className="catalog-panel">
            <input
              className="neon-input catalog-filter"
              value={catalogFilter}
              onChange={(event) => setCatalogFilter(event.target.value)}
              placeholder="Filter saved songs…"
              aria-label="Filter saved karaoke songs"
            />
            {catalogError && <p className="form-error">{catalogError}</p>}
            {catalog === null && !catalogError && <p className="catalog-note">Loading saved songs…</p>}
            {catalog && !catalogMatches.length && (
              <p className="catalog-note">No saved song matches — paste any YouTube link above!</p>
            )}
            <ul className="results catalog-results">
              {catalogMatches.map((song) => (
                <li key={song.videoId} className="result">
                  <img className="result-thumb" src={song.thumbnail} alt="" />
                  <div className="result-info">
                    <span className="result-title">{song.title}</span>
                    <span className="result-channel">{song.channel}</span>
                  </div>
                  <button
                    type="button"
                    className={`btn add-btn ${addedId === song.videoId ? 'added' : ''}`}
                    onClick={() => add(song)}
                  >
                    {addedId === song.videoId ? 'Added ✓' : '＋ Add'}
                  </button>
                </li>
              ))}
            </ul>
            <p className="catalog-note">
              Saved links need no YouTube API quota — they work even when search fills up.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
