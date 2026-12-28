/**
 * Ondu Karaoke — backend smoke test.
 *
 * Boots the real server on a spare port and exercises the whole room flow
 * over websockets: create → join → queue → fair rotation → playback →
 * reactions → sound cooldown → speed → skip → end party → summary.
 *
 *   npm run smoke      (from the project root, or: npm --prefix server run smoke)
 */

import { spawn } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';
import { cleanSongTitle, parseLrc, findLineIndex } from '../../shared/lyrics.js';
import { LOCAL_SONGS, findLocalSongs } from '../../shared/localSongs.js';
import { extractVideoId, searchWithFallback } from '../../shared/youtube.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = 3199;
const URL = `http://localhost:${PORT}`;

let failures = 0;

function check(label, condition, extra = '') {
  if (condition) {
    console.log(`  ✓ ${label}`);
  } else {
    failures += 1;
    console.log(`  ✗ ${label}${extra ? ` → ${extra}` : ''}`);
  }
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Pure parser checks — no network needed. */
function checkLyricsHelpers() {
  console.log('\n· lyrics parser');
  const title = cleanSongTitle('Bohemian Rhapsody (Karaoke Version) [HD Lyrics]');
  check('karaoke cruft is stripped from the title', title === 'Bohemian Rhapsody', title);

  const lines = parseLrc(
    '[ar:Queen]\n[00:01.50] Is this the real life?\n[00:03.00] Caught in a landslide\n',
  );
  check('LRC lines parse into seconds', lines.length === 2 && lines[0].time === 1.5, JSON.stringify(lines));
  check('the current line follows playback', findLineIndex(lines, 2) === 0 && findLineIndex(lines, 3.2) === 1);
  check('nothing is active before the first line', findLineIndex(lines, 0) === -1);
}

/** Pure checks for the quota-free link & local-catalogue buffer. */
async function checkQuotaHelpers() {
  console.log('\n· local buffer + pasted links');
  const expectedId = 'dQw4w9WgXcQ';
  check(
    'watch links parse',
    extractVideoId(`https://www.youtube.com/watch?v=${expectedId}&t=3s`) === expectedId,
  );
  check('youtu.be links parse', extractVideoId(`https://youtu.be/${expectedId}`) === expectedId);
  check('shorts links parse', extractVideoId(`https://www.youtube.com/shorts/${expectedId}`) === expectedId);
  check('embed links parse', extractVideoId(`https://www.youtube.com/embed/${expectedId}`) === expectedId);
  check('bare ids parse', extractVideoId(expectedId) === expectedId);
  check('other sites are rejected', extractVideoId('https://example.com/watch?v=abcdefghijk') === null);

  check('local catalogue has 50+ real karaoke links', LOCAL_SONGS.length >= 50, String(LOCAL_SONGS.length));
  const match = findLocalSongs('dancing queen');
  check('local songs match a search', match.length >= 1 && /dancing queen/i.test(match[0].title));
  check('local songs include a thumbnail', /^https:\/\/i\.ytimg\.com\//.test(match[0]?.thumbnail || ''));

  // Simulate Google's quotaExceeded response with no network call.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ error: { errors: [{ reason: 'quotaExceeded' }] } }), {
      status: 403,
      headers: { 'Content-Type': 'application/json' },
    });
  try {
    const fallback = await searchWithFallback('dancing', { apiKey: 'fake-key' });
    check(
      'Google quotaExceeded falls back to saved karaoke links',
      fallback.source === 'local' &&
        fallback.quotaReached === true &&
        fallback.results?.length >= 1,
      JSON.stringify(fallback),
    );
  } finally {
    globalThis.fetch = realFetch;
  }
}

/** Latest room state per socket (the server broadcasts it on every change). */
const latestState = new Map();

function track(socket) {
  socket.on('room:state', (state) => latestState.set(socket, state));
}

/** Wait until the tracked state satisfies the predicate. */
async function waitFor(socket, predicate, label = 'room state', timeout = 5000) {
  const started = Date.now();
  while (Date.now() - started < timeout) {
    const state = latestState.get(socket);
    if (state && predicate(state)) return state;
    await sleep(30);
  }
  throw new Error(`timed out waiting for ${label}`);
}

/** Promise wrapper around a one-off socket event. */
function once(socket, event, predicate = () => true, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.off(event, handler);
      reject(new Error(`timed out waiting for "${event}"`));
    }, timeout);

    function handler(payload) {
      if (!predicate(payload)) return;
      clearTimeout(timer);
      socket.off(event, handler);
      resolve(payload);
    }

    socket.on(event, handler);
  });
}

/** Emit and wait for the acknowledgement. */
function ask(socket, event, payload) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`no ack for "${event}"`)), 5000);
    socket.emit(event, payload, (ack) => {
      clearTimeout(timer);
      resolve(ack);
    });
  });
}

async function waitForHealth() {
  for (let attempt = 0; attempt < 60; attempt += 1) {
    try {
      const response = await fetch(`${URL}/api/health`);
      if (response.ok) return true;
    } catch {
      // not up yet
    }
    await sleep(200);
  }
  return false;
}

const song = (videoId, title) => ({
  videoId,
  title,
  channel: 'Sing King Karaoke',
  thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
});

async function main() {
  checkLyricsHelpers();
  await checkQuotaHelpers();

  console.log('Booting the backend…');
  const server = spawn(process.execPath, ['index.js'], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, PORT: String(PORT) },
    stdio: 'ignore',
  });

  try {
    if (!(await waitForHealth())) throw new Error('server did not come up');

    console.log('\n· saved links + paste-link endpoints');
    const localResponse = await fetch(`${URL}/api/local-songs?q=dancing`);
    const localData = await localResponse.json();
    check(
      'local-songs serves matches without the API',
      localResponse.ok && localData.total >= 50 && localData.results?.length >= 1,
    );

    const linkResponse = await fetch(`${URL}/api/link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://youtu.be/dQw4w9WgXcQ' }),
    });
    const linkData = await linkResponse.json();
    check(
      'pasting a link returns a queue-ready song',
      linkResponse.ok && linkData.song?.videoId === 'dQw4w9WgXcQ' && Boolean(linkData.song.thumbnail),
      JSON.stringify(linkData),
    );

    const badLink = await fetch(`${URL}/api/link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://example.com/nope' }),
    });
    check('non-YouTube links are rejected', badLink.status === 400);

    console.log('\n· lyrics endpoint');
    try {
      const lyricsResponse = await fetch(`${URL}/api/lyrics?title=Bohemian%20Rhapsody`);
      const lyrics = await lyricsResponse.json();
      check('the lyrics endpoint answers', lyricsResponse.ok && typeof lyrics.found === 'boolean');
      if (lyrics.found) {
        check('synced lines come back for a known song', Boolean(lyrics.synced && lyrics.lines?.length));
      }
    } catch (err) {
      check('the lyrics endpoint answers', false, err.message);
    }

    const host = io(URL);
    const asha = io(URL);
    const ravi = io(URL);
    [host, asha, ravi].forEach(track);

    await Promise.all([once(host, 'connect'), once(asha, 'connect'), once(ravi, 'connect')]);

    console.log('\n· room + join');
    const created = await ask(host, 'host:create', {});
    check('host creates a room', Boolean(created?.roomCode), JSON.stringify(created));
    check('room code is 4 letters', /^[A-Z]{4}$/.test(created.roomCode || ''), created.roomCode);

    const ashaJoin = await ask(asha, 'guest:join', { roomCode: created.roomCode, name: 'Asha' });
    const raviJoin = await ask(ravi, 'guest:join', { roomCode: created.roomCode, name: 'Ravi' });
    check('guests join with a name', ashaJoin?.name === 'Asha' && raviJoin?.name === 'Ravi');
    check('guests get a guestId', Boolean(ashaJoin?.guestId) && Boolean(raviJoin?.guestId));

    console.log('\n· queue + fair rotation');
    await ask(asha, 'queue:add', { roomCode: created.roomCode, song: song('aaaaaaaaaaa', 'Asha song 1') });
    await ask(asha, 'queue:add', { roomCode: created.roomCode, song: song('bbbbbbbbbbb', 'Asha song 2') });
    await ask(asha, 'queue:add', { roomCode: created.roomCode, song: song('ccccccccccc', 'Asha song 3') });
    await ask(ravi, 'queue:add', { roomCode: created.roomCode, song: song('ddddddddddd', 'Ravi song 1') });

    const state = await waitFor(host, (s) => s.queue.length === 4, 'a queue of 4');
    const order = state.queue.map((item) => item.title);
    check(
      'singers rotate (snake draft)',
      order[0] === 'Asha song 1' && order[1] === 'Ravi song 1' && order[2] === 'Asha song 2',
      order.join(' | '),
    );
    check('singer name is stored on every item', state.queue.every((item) => item.singerName));

    console.log('\n· playback flow');
    await ask(host, 'party:start', { roomCode: created.roomCode });
    const intermission = await waitFor(host, (s) => s.phase === 'intermission', 'the intermission');
    check('party start opens the intermission', intermission.phase === 'intermission');
    check(
      'intermission counts down ~5s',
      intermission.playAt - Date.now() > 2000,
      `${intermission.playAt - Date.now()}ms`,
    );
    check('the next song is queued up', Boolean(intermission.current));

    await ask(host, 'song:started', { roomCode: created.roomCode });
    const playing = await waitFor(host, (s) => s.phase === 'playing', 'the song to play');
    check('song is playing', playing.phase === 'playing');
    check(
      'the singer is credited with the song',
      playing.singerStats.find((s) => s.name === 'Asha')?.songsSung === 1,
    );

    console.log('\n· reactions — emoji');
    const burst = once(host, 'reaction:burst');
    await ask(ravi, 'reaction:send', { roomCode: created.roomCode, emoji: '🔥' });
    check('reaction reaches the host screen', (await burst).emoji === '🔥');

    const reacted = await waitFor(
      host,
      (s) => s.singerStats.some((x) => x.reactionsReceived > 0),
      'reaction counters',
    );
    check(
      'reactions count for the current singer',
      reacted.singerStats.find((s) => s.name === 'Asha')?.reactionsReceived === 1,
    );
    check(
      'reactions count for the sender',
      reacted.singerStats.find((s) => s.name === 'Ravi')?.reactionsSent === 1,
    );

    // Custom emoji (or any emoji we don't know) travel the same path.
    const customBurst = once(host, 'reaction:burst');
    await ask(ravi, 'reaction:send', {
      roomCode: created.roomCode,
      emoji: '🪩',
    });
    check('a custom emoji reaches the host screen', (await customBurst).emoji === '🪩');

    console.log('\n· host controls');
    await ask(host, 'speed:set', { roomCode: created.roomCode, rate: 1.25 });
    const sped = await waitFor(host, (s) => s.speed === 1.25, 'the new speed');
    check('speed is shared with the room', sped.speed === 1.25);

    const target = sped.queue[0].id;
    await ask(host, 'queue:move', { roomCode: created.roomCode, songId: target, dir: 1 });
    const moved = await waitFor(host, (s) => s.queue[0].id !== target, 'the reordered queue');
    check('host can reorder the queue', moved.queue[0].id !== target);

    const raviRemove = await ask(ravi, 'queue:remove', {
      roomCode: created.roomCode,
      songId: moved.queue[0].id,
    });
    check('guests cannot remove other people’s songs', raviRemove?.ok === false);

    console.log('\n· song end → host picks next');
    // Whatever is first in the queue stays queued until the host starts it.
    const beforeEnd = latestState.get(host);
    const expectedNext = beforeEnd.queue[0]?.id;
    await ask(host, 'song:ended', { roomCode: created.roomCode, natural: true });
    const waiting = await waitFor(
      host,
      (s) => s.phase === 'idle' && !s.current,
      'the party waiting for the host',
    );
    check(
      'song end returns to idle without auto-playing',
      waiting.phase === 'idle' && waiting.current === null,
      JSON.stringify({ phase: waiting.phase, current: waiting.current }),
    );
    check(
      'the next song is still queued up for the host',
      waiting.queue[0]?.id === expectedNext,
      JSON.stringify(waiting.queue[0]),
    );

    await ask(host, 'party:start', { roomCode: created.roomCode });
    const next = await waitFor(
      host,
      (s) => s.phase === 'intermission' && Boolean(s.current),
      'the next singer',
    );
    check(
      'the host can start the next queued song',
      next.current?.id === expectedNext,
      JSON.stringify(next.current),
    );

    for (let round = 0; round < 3; round += 1) {
      const before = latestState.get(host);
      const expected = before.queue[0]?.id;

      await ask(host, 'song:skip', { roomCode: created.roomCode });

      const idle = await waitFor(
        host,
        (s) => s.phase === 'idle' && s.current === null,
        'an idle party after skip',
      );
      check(
        `skipping returns to idle for host choice (round ${round + 1})`,
        idle.phase === 'idle',
        JSON.stringify(idle),
      );

      if (!expected) {
        check('an empty queue idles the party', idle.queue.length === 0, JSON.stringify(idle.queue));
        break;
      }

      check(
        `the next song stays queued after skip (round ${round + 1})`,
        idle.queue[0]?.id === expected,
        JSON.stringify(idle.queue[0]),
      );

      await ask(host, 'party:start', { roomCode: created.roomCode });
      const after = await waitFor(
        host,
        (s) => s.phase === 'intermission' && s.current?.id === expected,
        'the singer after host starts next',
      );
      check(
        `host can start next singer after skip (round ${round + 1})`,
        after.current?.id === expected,
        JSON.stringify(after.current),
      );
    }

    console.log('\n· host password + coming back');
  check(
    'the host gets a 6-digit password',
    /^\d{6}$/.test(created.hostPassword || ''),
    created.hostPassword,
  );

  const wrong = await ask(host, 'host:reclaim', {
    roomCode: created.roomCode,
    password: '000000',
  });
  check('a wrong password is rejected', wrong?.ok === false, JSON.stringify(wrong));

  // A brand new connection (a different device) reclaims the room.
  const comeback = io(URL);
  await once(comeback, 'connect');
  const reclaimed = await ask(comeback, 'guest:join', {
    roomCode: created.roomCode,
    name: 'Host again',
    hostPassword: created.hostPassword,
  });
  check('the password gives you host rights', reclaimed?.isHost === true, JSON.stringify(reclaimed));

  const hostOnly = await ask(asha, 'song:skip', { roomCode: created.roomCode });
  check('a plain guest still cannot skip', hostOnly?.ok === false, JSON.stringify(hostOnly));

  console.log('\n· reconnect keeps the name');
    ravi.disconnect();
    const raviAgain = io(URL);
    track(raviAgain);
    await once(raviAgain, 'connect');
    const rejoin = await ask(raviAgain, 'guest:join', {
      roomCode: created.roomCode,
      name: 'Someone else',
      guestId: raviJoin.guestId,
    });
    check('the phone rejoins with the same name', rejoin?.name === 'Ravi', rejoin?.name);
    check('the guest id is stable', rejoin?.guestId === raviJoin.guestId);

    console.log('\n· end of night');
    await ask(host, 'party:end', { roomCode: created.roomCode });
    const ended = await waitFor(host, (s) => s.phase === 'ended', 'the night summary');
    const badges = (ended.summary?.badges || []).map((badge) => badge.title);
    check('summary has badges', badges.includes('Most Songs'), badges.join(', '));
    check(
      'summary has a leaderboard',
      (ended.summary?.leaderboard || []).length === 3,
      String((ended.summary?.leaderboard || []).length),
    );
    check('totals are counted', ended.summary?.totals?.songs >= 1);

    host.disconnect();
    asha.disconnect();
    raviAgain.disconnect();
    comeback.disconnect();
  } finally {
    server.kill();
  }

  console.log('');
  if (failures === 0) {
    console.log('✅  All smoke checks passed.');
  } else {
    console.log(`❌  ${failures} check(s) failed.`);
    process.exitCode = 1;
  }

  // The websocket clients keep the event loop alive — leave explicitly.
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error('\n💥  Smoke test crashed:', err.message);
  process.exitCode = 1;
});
