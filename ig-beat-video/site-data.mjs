/**
 * Lectura de datos públicos de El Búnker.
 *
 * No usa credenciales: toma el catálogo y el detalle desde la web publicada y
 * extrae los objetos de beat del payload RSC de Next.js. La URL base se toma
 * de las variables de entorno traídas de Vercel (NEXT_PUBLIC_BASE_URL /
 * BUNKER_PUBLIC_BASE_URL) o del .env local.
 */

const DEFAULT_SITE = "https://www.elbunker.com.ar";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 60_000;

/** @type {Map<string, { at: number, value: unknown }>} */
const memoryCache = new Map();

export function siteBase() {
  const raw =
    process.env.BUNKER_SITE_URL ||
    process.env.BUNKER_PUBLIC_BASE_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    DEFAULT_SITE;

  const value = raw.trim().replace(/\/+$/, "");
  return value || DEFAULT_SITE;
}

function cacheGet(key) {
  const hit = memoryCache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    memoryCache.delete(key);
    return null;
  }
  return hit.value;
}

function cacheSet(key, value) {
  memoryCache.set(key, { at: Date.now(), value });
}

async function fetchChecked(url, init = {}) {
  const response = await fetch(url, {
    ...init,
    redirect: "follow",
    signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    headers: {
      "user-agent": USER_AGENT,
      accept: "text/html,application/xhtml+xml",
      "accept-language": "es-AR,es;q=0.9,en;q=0.8",
      ...(init.headers ?? {}),
    },
  });

  if (!response.ok) {
    throw new Error(`La web respondió ${response.status} para ${url}`);
  }

  return response;
}

/**
 * Junta los strings que Next.js manda por `self.__next_f.push` y los decodifica.
 * Es el mismo payload que usa React para hidratar la página.
 */
export function decodeFlightPayload(html) {
  const chunks = [];
  const pattern = /self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g;

  for (const match of html.matchAll(pattern)) {
    try {
      chunks.push(JSON.parse(match[1]));
    } catch {
      // Un chunk incompleto no invalida el resto del payload.
    }
  }

  return chunks.join("");
}

/** Devuelve el índice del `}` que cierra el objeto que empieza en `start`. */
function findObjectEnd(text, start) {
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < text.length; index += 1) {
    const char = text[index];

    if (inString) {
      if (escaped) escaped = false;
      else if (char === "\\") escaped = true;
      else if (char === '"') inString = false;
      continue;
    }

    if (char === '"') inString = true;
    else if (char === "{") depth += 1;
    else if (char === "}") {
      depth -= 1;
      if (depth === 0) return index + 1;
    }
  }

  return -1;
}

function tryParseBeatAt(text, start, id) {
  const end = findObjectEnd(text, start);
  if (end < 0 || end - start > 20_000) return null;

  let parsed;
  try {
    parsed = JSON.parse(text.slice(start, end));
  } catch {
    return null;
  }

  if (parsed?.id !== id || !parsed.slug || typeof parsed.bpm !== "number") {
    return null;
  }

  return parsed;
}

/**
 * Extrae todos los objetos de beat del payload.
 *
 * Busca cada `"id":"<uuid>"` y prueba los `{` anteriores hasta encontrar el que
 * abre el objeto del beat. Así funciona igual en el catálogo y en el detalle,
 * donde las props vienen en distinto orden.
 */
export function extractBeatObjects(flight) {
  const idPattern = /"id":"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi;
  const found = new Map();

  for (const match of flight.matchAll(idPattern)) {
    const id = match[1];
    const position = match.index ?? 0;
    const windowStart = Math.max(0, position - 9000);

    let start = flight.lastIndexOf("{", position);
    let attempts = 0;

    while (start >= windowStart && attempts < 24) {
      const beat = tryParseBeatAt(flight, start, id);
      if (beat) {
        const current = found.get(id);
        const score = (candidate) =>
          (Array.isArray(candidate.authors) ? 4 : 0) +
          (Array.isArray(candidate.licenses) ? 4 : 0) +
          ("description" in candidate ? 2 : 0) +
          ("priceArs" in candidate ? 1 : 0);

        if (!current || score(beat) > score(current)) found.set(id, beat);
        break;
      }

      start = flight.lastIndexOf("{", start - 1);
      attempts += 1;
    }
  }

  return [...found.values()];
}

function normalizeDate(value) {
  if (!value || typeof value !== "string") return null;
  return value.startsWith("$D") ? value.slice(2) : value;
}

function normalizeBeat(raw) {
  return {
    id: raw.id,
    title: raw.title ?? "Beat sin título",
    slug: raw.slug ?? "",
    genreSlug: raw.genreSlug ?? "",
    genreName: raw.genreName ?? raw.genreSlug ?? "",
    bpm: Number(raw.bpm) || 0,
    musicalKey: raw.musicalKey ?? "",
    coverPath: raw.coverPath ?? null,
    priceArs: typeof raw.priceArs === "number" ? raw.priceArs : null,
    licenseCount: Number(raw.licenseCount) || 0,
    previewDurationSeconds: Number(raw.previewDurationSeconds) || null,
    exclusiveAvailable: Boolean(raw.exclusiveAvailable),
    publishedAt: normalizeDate(raw.publishedAt),
    description: raw.description ?? null,
    authors: Array.isArray(raw.authors) ? raw.authors.filter(Boolean) : [],
    licenses: (Array.isArray(raw.licenses)
      ? raw.licenses
      : Array.isArray(raw.licenseOptions)
        ? raw.licenseOptions
        : []
    )
      .filter((license) => license && license.type)
      .map((license) => ({
        type: String(license.type),
        priceArs: Number(license.priceArs) || 0,
      })),
  };
}

function sortByPublished(beats) {
  return beats.sort((a, b) => {
    const left = a.publishedAt ? Date.parse(a.publishedAt) : 0;
    const right = b.publishedAt ? Date.parse(b.publishedAt) : 0;
    return right - left;
  });
}

/** Catálogo: la home es la página que renderiza la primera página del listado. */
export async function listBeats(query = "") {
  const cleanQuery = query.trim();
  const cacheKey = `list:${cleanQuery.toLowerCase()}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const url = new URL(siteBase() + "/");
  if (cleanQuery) url.searchParams.set("q", cleanQuery);

  const response = await fetchChecked(url.toString());
  const html = await response.text();
  const flight = decodeFlightPayload(html);
  const beats = sortByPublished(
    extractBeatObjects(flight).map(normalizeBeat).filter((beat) => beat.slug),
  );

  const value = { beats, siteUrl: siteBase(), query: cleanQuery };
  cacheSet(cacheKey, value);
  return value;
}

/** Detalle completo (incluye descripción, autores y licencias). */
export async function getBeatBySlug(slug) {
  const clean = String(slug ?? "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,120}$/.test(clean)) {
    const error = new Error("Slug inválido.");
    error.statusCode = 400;
    throw error;
  }

  const cacheKey = `beat:${clean}`;
  const cached = cacheGet(cacheKey);
  if (cached) return cached;

  const response = await fetchChecked(
    `${siteBase()}/beats/${encodeURIComponent(clean)}`,
  );
  const html = await response.text();
  const flight = decodeFlightPayload(html);
  const matches = extractBeatObjects(flight)
    .map(normalizeBeat)
    .filter((beat) => beat.slug === clean);

  if (matches.length === 0) {
    const error = new Error("El beat no existe o no está publicado.");
    error.statusCode = 404;
    throw error;
  }

  const beat = matches.sort(
    (a, b) =>
      (b.licenses.length > 0 ? 1 : 0) - (a.licenses.length > 0 ? 1 : 0) ||
      (b.authors.length > 0 ? 1 : 0) - (a.authors.length > 0 ? 1 : 0),
  )[0];

  // Si el detalle no trajo licencias, se completan con las opciones del catálogo.
  if (beat.licenses.length === 0) {
    try {
      const catalog = await listBeats();
      const summary = catalog.beats.find((item) => item.id === beat.id);
      if (summary?.licenses?.length) beat.licenses = summary.licenses;
    } catch {
      // Sin licencias el video sigue siendo válido: se oculta ese bloque.
    }
  }

  cacheSet(cacheKey, beat);
  return beat;
}

export function previewDuration(beat) {
  if (beat.previewDurationSeconds && beat.previewDurationSeconds > 0) {
    return beat.previewDurationSeconds;
  }
  return 180;
}

export function audioProxyUrl(beat) {
  return beat?.id ? `/api/audio?id=${encodeURIComponent(beat.id)}` : null;
}

export function coverProxyUrl(coverPath, { width = 1080, quality = 80 } = {}) {
  if (!coverPath) return "/beat-placeholder.svg";
  const params = new URLSearchParams({
    src: coverPath,
    w: String(width),
    q: String(quality),
  });
  return `/api/cover?${params.toString()}`;
}
