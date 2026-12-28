/**
 * Ondu Karaoke — YouTube access inside a Durable Object / Worker.
 * Thin wrapper around shared/youtube.js: injects the key from the Worker
 * binding and the Cache-API backed 24h cache.
 */

import {
  searchKaraoke as sharedSearch,
  searchWithFallback as sharedSearchWithFallback,
  randomKaraokeSong as sharedRandom,
  resolveVideoLink as sharedResolveVideoLink,
} from '../shared/youtube.js';
import { workerCache } from './cache.js';

export async function searchKaraoke(rawQuery, env) {
  return sharedSearch(rawQuery, env.YOUTUBE_API_KEY, workerCache(env));
}

export async function searchWithFallback(rawQuery, env) {
  return sharedSearchWithFallback(rawQuery, {
    apiKey: env.YOUTUBE_API_KEY,
    cache: workerCache(env),
  });
}

export async function resolveVideoLink(rawUrl, env, fallbackTitle) {
  return sharedResolveVideoLink(rawUrl, fallbackTitle, workerCache(env));
}

export async function randomKaraokeSong(languageKey, env) {
  return sharedRandom(languageKey, env.YOUTUBE_API_KEY, workerCache(env));
}
