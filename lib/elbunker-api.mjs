/**
 * El Búnker API Client
 * Uses API key from elbunkerprod-juan branch for beats/catalog access
 * Replaces B2 dependency
 */

const API_KEY = process.env.ELBUNKER_API_KEY || 'ebk_live_hJgkbrEVTyE_gotopZUk6vs6tLtm_VRamvyu70UC04s';
const API_BASE = process.env.ELBUNKER_API_BASE || 'https://www.elbunker.com.ar/api';

const HEADERS = {
  'Authorization': `Bearer ${API_KEY}`,
  'Content-Type': 'application/json',
  'Accept': 'application/json',
};

async function fetchAPI(endpoint, options = {}) {
  const url = `${API_BASE}${endpoint}`;
  const response = await fetch(url, {
    ...options,
    headers: { ...HEADERS, ...options.headers },
    cache: 'no-store',
  });
  
  if (!response.ok) {
    const error = await response.text().catch(() => '');
    throw new Error(`ElBunker API ${response.status}: ${error || response.statusText}`);
  }
  
  return response.json();
}

// Beats catalog endpoints
export async function getBeatsCatalog(params = {}) {
  // GET /beats?published=true&limit=50&offset=0
  const searchParams = new URLSearchParams();
  if (params.published !== undefined) searchParams.set('published', params.published);
  if (params.limit) searchParams.set('limit', params.limit);
  if (params.offset) searchParams.set('offset', params.offset);
  if (params.genre) searchParams.set('genre', params.genre);
  if (params.bpm_min) searchParams.set('bpm_min', params.bpm_min);
  if (params.bpm_max) searchParams.set('bpm_max', params.bpm_max);
  if (params.key) searchParams.set('key', params.key);
  if (params.search) searchParams.set('search', params.search);
  
  return fetchAPI(`/beats?${searchParams.toString()}`);
}

export async function getBeatBySlug(slug) {
  // GET /beats/:slug
  return fetchAPI(`/beats/${encodeURIComponent(slug)}`);
}

export async function getBeatAudio(slug) {
  // GET /beats/:slug/audio - returns signed URL for preview
  return fetchAPI(`/beats/${encodeURIComponent(slug)}/audio`);
}

export async function getBeatCover(slug, options = {}) {
  // GET /beats/:slug/cover - returns cover image URL or proxied image
  const searchParams = new URLSearchParams();
  if (options.w) searchParams.set('w', options.w);
  if (options.h) searchParams.set('h', options.h);
  if (options.q) searchParams.set('q', options.q);
  const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
  return fetchAPI(`/beats/${encodeURIComponent(slug)}/cover${query}`);
}

export async function getBeatWav(slug) {
  // GET /beats/:slug/wav - returns signed download URL (requires beats:wav:read)
  return fetchAPI(`/beats/${encodeURIComponent(slug)}/wav`);
}

// Songs / Canciones endpoints (for album covers grid)
export async function getSongsCatalog(params = {}) {
  // GET /songs?published=true&limit=50
  const searchParams = new URLSearchParams();
  if (params.published !== undefined) searchParams.set('published', params.published);
  if (params.limit) searchParams.set('limit', params.limit);
  if (params.offset) searchParams.set('offset', params.offset);
  if (params.artist) searchParams.set('artist', params.artist);
  
  return fetchAPI(`/songs?${searchParams.toString()}`);
}

export async function getSongBySlug(slug) {
  return fetchAPI(`/songs/${encodeURIComponent(slug)}`);
}

export async function getSongCover(slug, options = {}) {
  const searchParams = new URLSearchParams();
  if (options.w) searchParams.set('w', options.w);
  if (options.h) searchParams.set('h', options.h);
  if (options.q) searchParams.set('q', options.q);
  const query = searchParams.toString() ? `?${searchParams.toString()}` : '';
  return fetchAPI(`/songs/${encodeURIComponent(slug)}/cover${query}`);
}

// Service catalog (studio services)
export async function getServicesCatalog(params = {}) {
  const searchParams = new URLSearchParams();
  if (params.published !== undefined) searchParams.set('published', params.published);
  return fetchAPI(`/services?${searchParams.toString()}`);
}

// Health check
export async function healthCheck() {
  return fetchAPI('/health');
}

// Helper: normalize beat from API to internal format
export function normalizeBeat(apiBeat) {
  return {
    id: apiBeat.id || apiBeat.slug,
    slug: apiBeat.slug,
    title: apiBeat.title || apiBeat.name,
    genre: apiBeat.genre,
    bpm: apiBeat.bpm,
    key: apiBeat.key || apiBeat.tonality,
    coverUrl: apiBeat.cover_url || apiBeat.coverUrl,
    coverPath: apiBeat.cover_path || apiBeat.coverPath,
    previewUrl: apiBeat.preview_url || apiBeat.previewUrl,
    price: apiBeat.price || apiBeat.license_price,
    licenses: apiBeat.licenses,
    authors: apiBeat.authors,
    tags: apiBeat.tags,
    published: apiBeat.published,
    publishedAt: apiBeat.published_at,
    createdAt: apiBeat.created_at,
    updatedAt: apiBeat.updated_at,
  };
}

// Helper: normalize song from API to internal format
export function normalizeSong(apiSong) {
  return {
    id: apiSong.id || apiSong.slug,
    slug: apiSong.slug,
    title: apiSong.title || apiSong.name,
    artist: apiSong.artist,
    coverUrl: apiSong.cover_url || apiSong.coverUrl,
    coverPath: apiSong.cover_path || apiSong.coverPath,
    audioUrl: apiSong.audio_url || apiSong.audioUrl,
    genre: apiSong.genre,
    releasedAt: apiSong.released_at,
    isrc: apiSong.isrc,
    published: apiSong.published,
  };
}

export { API_KEY, API_BASE };