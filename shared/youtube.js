/**
 * Ondu Karaoke — YouTube Data API v3 access (shared by every backend).
 *
 * This module is the ONLY place that talks to Google. The API key is
 * injected (never read from a global), every query is nudged toward
 * karaoke, and results are cached for 24 hours so a party full of people
 * searching the same song does not burn the daily quota.
 *
 * When Google's daily search quota is reached, search falls back to the local
 * 80-song karaoke catalogue — so guests can still find and queue real,
 * embeddable songs without any API calls.
 *
 * Pasting a YouTube link never uses the Data API at all: titles/channels
 * come from YouTube's keyless oEmbed endpoint, with a graceful fallback
 * if even that is unavailable. Because oEmbed is outside the Data API quota,
 * no local cap is needed — live search runs until Google's real limit.
 *
 * The cache is injected too, because the two runtimes store it differently:
 *   • Node   → an in-memory Map (server/youtube.js)
 *   • Worker → the Cache API (worker/youtube.js)
 */

import { languageByKey } from './randomSongs.js';
import { findLocalSongs, randomLocalSong } from './localSongs.js';

/** Cache lifetime — 24 hours (one YouTube quota "day"). */
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

/** Channels that reliably publish karaoke versions — they get bumped up. */
const KNOWN_KARAOKE_CHANNELS = /sing king|karafun|karaoke version/i;

/** Friendly, user-facing errors (never raw Google payloads). */
export class YouTubeError extends Error {
  constructor(message, status = 500) {
    super(message);
    this.name = 'YouTubeError';
    this.status = status;
  }
}

/** Raised when Google's daily search quota stops search. */
export class YouTubeQuotaError extends YouTubeError {
  constructor(message) {
    super(message, 429);
    this.name = 'YouTubeQuotaError';
  }
}

const QUOTA_MESSAGE =
  'YouTube’s free search quota is used up for today 😅 It resets at midnight (Pacific time). ' +
  'Saved karaoke links and pasted YouTube links still work — pick one below or paste any link!';

/* ------------------------------------------------------------------ */
/* Helpers                                                             */
/* ------------------------------------------------------------------ */

const ENTITIES = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', '#39': "'" };

function decodeText(value) {
  return String(value || '').replace(/&(#39|amp|quot|apos|lt|gt);/g, (_, key) => ENTITIES[key]);
}

/**
 * Every query silently gets "karaoke" appended — unless the user already
 * typed it. Keeps results on-topic (and mostly embeddable).
 */
function normalizeQuery(rawQuery) {
  const query = String(rawQuery || '')
    .trim()
    .slice(0, 120);

  if (!query) {
    throw new YouTubeError('Type a song or artist name first 🙂', 400);
  }

  return /\bkaraoke\b/i.test(query) ? query.toLowerCase() : `${query} karaoke`.toLowerCase();
}

/** Static YouTube thumbnail — works for any videoId with zero API calls. */
export function videoThumbnail(videoId) {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
}

/**
 * Pull an 11-character YouTube video ID out of any common link format
 * (watch, youtu.be, embed, shorts, live, m./music. subdomains) or a bare ID.
 * Returns null for anything else.
 */
export function extractVideoId(raw) {
  const input = String(raw || '').trim();
  if (!input) return null;

  // Bare ID — convenient when someone copies just the code.
  if (/^[\w-]{11}$/.test(input)) return input;

  let url;
  try {
    url = new URL(/^https?:\/\//i.test(input) ? input : `https://${input}`);
  } catch {
    return null;
  }

  const host = url.hostname.toLowerCase().replace(/^www\./, '');
  const isYouTube =
    host === 'youtube.com' ||
    host === 'm.youtube.com' ||
    host === 'music.youtube.com' ||
    host === 'youtube-nocookie.com' ||
    host === 'youtu.be';
  if (!isYouTube) return null;

  let candidate = null;
  if (host === 'youtu.be') {
    candidate = url.pathname.split('/').filter(Boolean)[0] || null;
  } else {
    const parts = url.pathname.split('/').filter(Boolean);
    if (['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
      candidate = parts[1] || null;
    } else if (parts[0] === 'watch') {
      candidate = url.searchParams.get('v');
    }
  }

  return candidate && /^[\w-]{11}$/.test(candidate) ? candidate : null;
}

/** A simple in-memory cache (used by the Node server and as a fallback). */
export function memoryCache() {
  const store = new Map();

  return {
    async get(key) {
      const hit = store.get(key);
      if (!hit) return null;
      if (Date.now() - hit.at > CACHE_TTL_MS) {
        store.delete(key);
        return null;
      }
      return hit.value;
    },
    async set(key, value) {
      store.set(key, { at: Date.now(), value });

      // Drop the oldest quarter when we grow past the cap.
      if (store.size > 200) {
        const drop = Math.ceil(store.size / 4);
        let seen = 0;
        for (const k of store.keys()) {
          if (seen++ >= drop) break;
          store.delete(k);
        }
      }
    },
  };
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

async function fetchFromYouTube(query, apiKey) {
  if (!apiKey) {
    throw new YouTubeError(
      'Song search is not set up yet — the host needs to add YOUTUBE_API_KEY to the .env file (see README).',
      503,
    );
  }

  const params = new URLSearchParams({
    part: 'snippet',
    type: 'video',
    videoEmbeddable: 'true', // only videos that actually work in an iframe
    videoCategoryId: '10', // "Music"
    maxResults: '12',
    q: query,
    key: apiKey,
  });

  let response;
  try {
    response = await fetch(`https://www.googleapis.com/youtube/v3/search?${params.toString()}`);
  } catch (err) {
    console.error('[youtube] request failed:', err.message);
    throw new YouTubeError('YouTube is not answering right now — try again in a few seconds.', 502);
  }

  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    const reason = body?.error?.errors?.[0]?.reason;

    if (reason === 'quotaExceeded' || reason === 'rateLimitExceeded' || response.status === 403) {
      throw new YouTubeQuotaError(QUOTA_MESSAGE);
    }
    if (reason === 'keyInvalid' || reason === 'accessNotConfigured' || response.status === 400) {
      throw new YouTubeError(
        'That YouTube API key was rejected — double-check YOUTUBE_API_KEY and that "YouTube Data API v3" is enabled for it.',
        502,
      );
    }
    throw new YouTubeError('YouTube search is having a moment — try again in a few seconds.', 502);
  }

  const body = await response.json();

  const results = (body.items || [])
    .filter((item) => item?.id?.videoId)
    .map((item) => ({
      videoId: item.id.videoId,
      title: decodeText(item.snippet?.title),
      channel: decodeText(item.snippet?.channelTitle),
      thumbnail:
        item.snippet?.thumbnails?.medium?.url || item.snippet?.thumbnails?.default?.url || '',
    }));

  // Prefer the channels that actually publish karaoke versions.
  const trusted = results.filter((song) => KNOWN_KARAOKE_CHANNELS.test(song.channel));
  const rest = results.filter((song) => !KNOWN_KARAOKE_CHANNELS.test(song.channel));

  return [...trusted, ...rest];
}

/**
 * Search YouTube for a karaoke version of something.
 *
 * @param {string} rawQuery   user input (the word "karaoke" is added silently)
 * @param {string} apiKey     the YouTube key
 * @param {object} [cache]    { get(key), set(key, value) } — optional
 * @returns {Promise<Array>}  songs (or throws YouTubeQuotaError / YouTubeError)
 */
export async function searchKaraoke(rawQuery, apiKey, cache) {
  const query = normalizeQuery(rawQuery);

  if (cache) {
    const cached = await cache.get(query);
    if (cached) return cached;
  }

  const results = await fetchFromYouTube(query, apiKey);
  if (cache) await cache.set(query, results);
  return results;
}

/**
 * Search with an automatic local-catalogue fallback. Used by both /api/search
 * handlers so a quota hit is invisible to the party: guests still get real
 * karaoke links they can add to the queue.
 *
 * @returns {Promise<{results, source, quotaReached, notice?, reason?}>}
 */
export async function searchWithFallback(rawQuery, { apiKey, cache } = {}) {
  // Validate input first so an empty query still returns a 400.
  const query = normalizeQuery(rawQuery);
  const cached = cache ? await cache.get(query) : null;

  try {
    const results = cached || (await searchKaraoke(query, apiKey, cache));
    return { results, source: 'youtube', quotaReached: false, cached: Boolean(cached) };
  } catch (err) {
    if (err instanceof YouTubeError && err.status === 400) throw err;

    const reason =
      err instanceof YouTubeQuotaError ? 'quota' : err instanceof YouTubeError ? err.status : 'error';
    const notice =
      reason === 'quota'
        ? QUOTA_MESSAGE
        : 'YouTube search is unavailable right now — showing saved karaoke links instead. Paste any YouTube link to add any song!';

    const results = findLocalSongs(rawQuery);
    return {
      results,
      source: 'local',
      quotaReached: reason === 'quota',
      reason,
      notice,
    };
  }
}

/* ------------------------------------------------------------------ */
/* Paste-a-link metadata (no Data API quota)                           */
/* ------------------------------------------------------------------ */

/**
 * Look up a video's title/channel via YouTube's keyless oEmbed endpoint.
 * It costs zero YouTube Data API quota and works even after the search
 * limit is hit. If oEmbed fails (private or embedding-disabled video), we
 * still return a usable song object so the link can be queued.
 */
export async function resolveVideoLink(rawUrl, fallbackTitle = '', cache) {
  const videoId = extractVideoId(rawUrl);
  if (!videoId) {
    throw new YouTubeError('That doesn’t look like a YouTube link — try a youtube.com or youtu.be URL.', 400);
  }

  const cacheKey = `oembed:${videoId}`;
  let meta = cache ? await cache.get(cacheKey) : null;

  if (!meta) {
    try {
      const params = new URLSearchParams({
        url: `https://www.youtube.com/watch?v=${videoId}`,
        format: 'json',
      });
      const response = await fetch(`https://www.youtube.com/oembed?${params.toString()}`);
      if (response.ok) {
        const body = await response.json();
        meta = {
          title: decodeText(body.title),
          channel: decodeText(body.author_name),
          metadataFallback: false,
        };
      }
    } catch (err) {
      console.error('[youtube] oEmbed failed:', err.message);
    }
    if (meta && cache) await cache.set(cacheKey, meta);
  }

  if (!meta) {
    meta = {
      title: String(fallbackTitle || '').trim().slice(0, 140) || 'YouTube karaoke song',
      channel: 'Pasted link',
      metadataFallback: true,
    };
  }

  return {
    videoId,
    title: String(meta.title || 'YouTube karaoke song').slice(0, 140),
    channel: String(meta.channel || '').slice(0, 80),
    thumbnail: videoThumbnail(videoId),
    metadataFallback: Boolean(meta.metadataFallback),
  };
}

/* ------------------------------------------------------------------ */
/* Random pick                                                         */
/* ------------------------------------------------------------------ */

/**
 * Pick a random popular karaoke song in a language.
 * Random picks reuse the 24h cache, so they cost no extra quota; when the
 * quota is hit they fall back to the local 80-song catalogue.
 */
export async function randomKaraokeSong(languageKey, apiKey, cache) {
  const language = languageByKey(languageKey);
  if (!language) {
    throw new YouTubeError('Pick a language first 🎲', 400);
  }

  try {
    const results = await searchKaraoke(language.query, apiKey, cache);
    if (!results.length) throw new YouTubeError('No songs found.', 502);
    const pool = results.slice(0, Math.min(results.length, 10));
    return pool[Math.floor(Math.random() * pool.length)];
  } catch (err) {
    if (err instanceof YouTubeQuotaError || err instanceof YouTubeError) {
      return randomLocalSong(language.key);
    }
    throw err;
  }
}
