/**
 * Ondu Karaoke — Cloudflare Worker (the whole app in one deployment).
 *
 *   /            → the React app (Static Assets, SPA fallback)
 *   /host        → the TV screen
 *   /join/CODE   → the phone controller
 *   /api/*       → song search, health, room creation
 *   /ws?room=CODE→ the WebSocket for one room (handled by a Durable Object)
 *
 * The YouTube key stays in a Worker secret and is never sent to a browser.
 */

import { Room } from './room.js';
import { searchWithFallback, resolveVideoLink } from './youtube.js';
import { fetchLyrics } from './lyrics.js';
import { randomRoomCode, randomHostPassword } from '../shared/room.js';
import { YouTubeError } from '../shared/youtube.js';
import { findLocalSongs, LOCAL_SONGS } from '../shared/localSongs.js';
import { LyricsError } from '../shared/lyrics.js';

export { Room };

/** Codes handed out recently (per isolate) so two parties rarely collide. */
const issuedCodes = new Set();

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    try {
      if (url.pathname.startsWith('/api/')) {
        return await handleApi(request, env, url);
      }

      if (url.pathname === '/ws') {
        return await handleSocket(request, env, url);
      }

      // Everything else is the React app (Static Assets handles the SPA
      // fallback for /host, /join/:code and friends).
      return env.ASSETS.fetch(request);
    } catch (err) {
      console.error('[worker]', err);
      return new Response('Something went wrong 🎤', { status: 500 });
    }
  },
};

/* ------------------------------------------------------------------ */
/* Realtime                                                            */
/* ------------------------------------------------------------------ */

async function handleSocket(request, env, url) {
  const roomCode = String(url.searchParams.get('room') || '')
    .trim()
    .toUpperCase();

  if (!/^[A-Z]{4}$/.test(roomCode)) {
    return new Response('Bad room code', { status: 400 });
  }

  // One Durable Object per room.
  const id = env.ROOMS.idFromName(roomCode);
  const stub = env.ROOMS.get(id);

  // Forward the upgrade request to the room object.
  return stub.fetch(request);
}

/* ------------------------------------------------------------------ */
/* REST                                                                */
/* ------------------------------------------------------------------ */

async function handleApi(request, env, url) {
  const path = url.pathname.replace('/api', '');

  /* --- create a room --- */
  if (path === '/rooms' && request.method === 'POST') {
    const code = await createRoomCode(env);
    const hostToken = crypto.randomUUID();
    const hostPassword = randomHostPassword();

    // The Durable Object claims both secrets when the host first connects.
    return Response.json({ roomCode: code, hostToken, hostPassword });
  }

  /* --- song search (falls back to the local karaoke links on quota) --- */
  if (path === '/search') {
    try {
      return Response.json(await searchWithFallback(url.searchParams.get('q'), env));
    } catch (err) {
      if (err instanceof YouTubeError) {
        return Response.json({ error: err.message }, { status: err.status });
      }
      console.error('[search]', err);
      return Response.json({ error: 'Search hit a snag — try again in a moment.' }, { status: 500 });
    }
  }

  /* --- browse the local karaoke buffer (zero YouTube API calls) --- */
  if (path === '/local-songs') {
    const limit = Math.min(
      LOCAL_SONGS.length,
      Math.max(1, Number(url.searchParams.get('limit')) || LOCAL_SONGS.length),
    );
    return Response.json({ results: findLocalSongs(url.searchParams.get('q'), limit), total: LOCAL_SONGS.length });
  }

  /* --- resolve a pasted YouTube link without spending Data API quota --- */
  if (path === '/link' && request.method === 'POST') {
    try {
      const body = await request.json().catch(() => ({}));
      const song = await resolveVideoLink(body?.url, env, body?.title);
      return Response.json({ song });
    } catch (err) {
      if (err instanceof YouTubeError) {
        return Response.json({ error: err.message }, { status: err.status });
      }
      console.error('[link]', err);
      return Response.json({ error: 'Could not read that link — try again in a moment.' }, { status: 500 });
    }
  }

  /* --- synced lyrics for the current song --- */
  if (path === '/lyrics') {
    try {
      const lyrics = await fetchLyrics(
        { title: url.searchParams.get('title'), artist: url.searchParams.get('artist') },
        env,
      );
      return Response.json(lyrics);
    } catch (err) {
      if (err instanceof LyricsError) {
        return Response.json({ error: err.message }, { status: err.status });
      }
      console.error('[lyrics]', err);
      return Response.json({ error: 'Lyrics hit a snag — try again in a moment.' }, { status: 500 });
    }
  }

  /* --- health --- */
  if (path === '/health') {
    return Response.json({
      ok: true,
      youtube: env.YOUTUBE_API_KEY ? 'configured' : 'missing',
      localSongs: LOCAL_SONGS.length,
      runtime: 'cloudflare-worker',
    });
  }

  /* --- room status (also re-reads the room from storage) --- */
  if (path === '/room-status') {
    const code = String(url.searchParams.get('room') || '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) {
      return Response.json({ error: 'Bad room code' }, { status: 400 });
    }
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    return stub.fetch('https://room/status');
  }

  /* --- full room snapshot over HTTP (resync safety net) --- */
  if (path === '/room-state') {
    const code = String(url.searchParams.get('code') || '')
      .trim()
      .toUpperCase();
    if (!/^[A-Z]{4}$/.test(code)) {
      return Response.json({ error: 'Bad room code' }, { status: 400 });
    }
    const stub = env.ROOMS.get(env.ROOMS.idFromName(code));
    return stub.fetch('https://room/state');
  }

  /* --- LAN address (only useful when running locally) --- */
  if (path === '/lan-url') {
    return Response.json({ ip: null });
  }

  return Response.json({ error: 'Not found' }, { status: 404 });
}

/**
 * Pick a room code that is not taken yet.
 * The Durable Object is asked whether it already has a host.
 */
async function createRoomCode(env) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const code = randomRoomCode();
    if (issuedCodes.has(code)) continue;

    const id = env.ROOMS.idFromName(code);
    const stub = env.ROOMS.get(id);

    let taken = false;
    try {
      const status = await stub.fetch('https://room/status');
      if (status.ok) {
        const info = await status.json();
        taken = Boolean(info.hasHost);
      }
    } catch {
      // Can't tell → assume it is free.
    }

    if (!taken) {
      issuedCodes.add(code);
      // Keep the set small.
      if (issuedCodes.size > 500) issuedCodes.delete(issuedCodes.values().next().value);
      return code;
    }
  }

  return randomRoomCode();
}
