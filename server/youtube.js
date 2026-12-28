/**
 * Ondu Karaoke — YouTube access for the Node server.
 * Thin wrapper around shared/youtube.js: injects the API key from .env and
 * an in-memory 24h cache.
 */

import {
  searchKaraoke as sharedSearch,
  searchWithFallback as sharedSearchWithFallback,
  randomKaraokeSong as sharedRandom,
  resolveVideoLink as sharedResolveVideoLink,
  memoryCache,
  YouTubeError,
  YouTubeQuotaError,
} from '../shared/youtube.js';

export { YouTubeError, YouTubeQuotaError };

const cache = memoryCache();
const apiKey = () => process.env.YOUTUBE_API_KEY;

export async function searchKaraoke(rawQuery) {
  return sharedSearch(rawQuery, apiKey(), cache);
}

export async function searchWithFallback(rawQuery) {
  return sharedSearchWithFallback(rawQuery, { apiKey: apiKey(), cache });
}

export async function resolveVideoLink(rawUrl, fallbackTitle) {
  return sharedResolveVideoLink(rawUrl, fallbackTitle, cache);
}

export async function randomKaraokeSong(languageKey) {
  return sharedRandom(languageKey, apiKey(), cache);
}
