/**
 * Servidor unificado El Búnker - Video, Historias, Feed
 * Puerto 8770
 */

import { createServer } from "node:http";
import { createReadStream, existsSync } from "node:fs";
import {
  mkdir,
  readFile,
  stat,
  unlink,
  writeFile,
} from "node:fs/promises";
import { extname, join, normalize, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { getBeatsCatalog, normalizeBeat as normalizeApiBeat } from "./lib/elbunker-api.mjs";
import { SERVICIOS, generarTextoPrecios } from "./ig-story/services.config.js";

// Load .env
try {
  const { config } = await import("dotenv");
  config();
} catch {}

// --- Auth (shared session with elbunker.com.ar + Neon validation) ---
const ADMIN_SECRET = process.env.ADMIN_SECRET || "cambia-esto-en-produccion";
const ADMIN_COOKIE_NAME = "bunker_admin";
// Cookie name from main site (elbunker.com.ar) - configure in .env
const MAIN_SESSION_COOKIE = process.env.MAIN_SESSION_COOKIE || "session_id";

async function validateSessionInNeon(sessionId) {
  const cfg = dbSql();
  if (!cfg) return null; // DB not configured (local dev)
  try {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(cfg.url);
    // Check sessions table - adjust table/column names to match your schema
    const result = await sql`
      SELECT s.user_id, s.expires_at, u.email, u.role
      FROM bunker.sessions s
      JOIN bunker.users u ON u.id = s.user_id
      WHERE s.id = ${sessionId}
        AND s.expires_at > NOW()
        AND u.role IN ('admin', 'superadmin')
      LIMIT 1
    `;
    return result[0] || null;
  } catch (e) {
    console.warn("[Auth] Neon session validation failed:", e.message);
    return null;
  }
}

function checkAdmin(request) {
  const cookie = request.headers.cookie || "";
  console.log("[checkAdmin] Cookie header:", cookie);
  console.log("[checkAdmin] ADMIN_COOKIE_NAME:", ADMIN_COOKIE_NAME);
  console.log("[checkAdmin] ADMIN_SECRET:", ADMIN_SECRET);
  
  // 1. Check our own admin cookie (local dev fallback)
  const match = cookie.match(new RegExp(`${ADMIN_COOKIE_NAME}=([^;]+)`));
  console.log("[checkAdmin] match:", match);
  if (match && match[1] === ADMIN_SECRET) {
    console.log("[checkAdmin] Admin cookie matched!");
    return true;
  }
  
  // 2. Check main site session cookie + validate in Neon
  const mainMatch = cookie.match(new RegExp(`${MAIN_SESSION_COOKIE}=([^;]+)`));
  console.log("[checkAdmin] mainMatch:", mainMatch);
  if (mainMatch) {
    const sessionId = mainMatch[1];
    // Validate async - for sync checkAdmin we'll allow if cookie exists
    // Full validation happens in requireAdmin
    return true; // Will be validated in requireAdmin
  }
  
  // 3. Bearer token for API calls
  const authHeader = request.headers.authorization || "";
  console.log("[checkAdmin] authHeader:", authHeader);
  if (authHeader === `Bearer ${ADMIN_SECRET}`) return true;
  
  return false;
}

async function requireAdmin(request, response) {
  console.log("[requireAdmin] Called for dashboard/calendario");
  const cookie = request.headers.cookie || "";
  console.log("[requireAdmin] Cookie:", cookie);
  
  // Check our admin cookie (local dev)
  const match = cookie.match(new RegExp(`${ADMIN_COOKIE_NAME}=([^;]+)`));
  console.log("[requireAdmin] match:", match);
  if (match && match[1] === ADMIN_SECRET) {
    console.log("[requireAdmin] Admin cookie matched!");
    return true;
  }
  
  // Check main site session + validate in Neon
  const mainMatch = cookie.match(new RegExp(`${MAIN_SESSION_COOKIE}=([^;]+)`));
  console.log("[requireAdmin] mainMatch:", mainMatch);
  if (mainMatch) {
    const sessionId = mainMatch[1];
    const user = await validateSessionInNeon(sessionId);
    if (user) {
      // Attach user info to request for downstream use
      request.bunkerUser = user;
      return true;
    }
  }
  
  // Bearer token for API
  const authHeader = request.headers.authorization || "";
  console.log("[requireAdmin] authHeader:", authHeader);
  if (authHeader === `Bearer ${ADMIN_SECRET}`) return true;
  
  // Denied
  response.writeHead(403, { "content-type": "text/html; charset=utf-8" });
  response.end(`
    <!doctype html>
    <html lang="es"><head><meta charset="utf-8"><title>Acceso denegado</title>
    <style>body{font-family:system-ui;background:#070707;color:#fff;display:flex;align-items:center;justify-content:center;height:100vh;margin:0}
    .box{background:#0d0d0f;padding:40px;border-radius:16px;border:1px solid #333;text-align:center;max-width:400px}
    input{padding:10px 16px;border:1px solid #333;background:#1a1a1a;color:#fff;border-radius:8px;margin-right:8px;width:100%;box-sizing:border-box;margin-bottom:12px}
    button{padding:10px 16px;background:#ec4899;border:none;border-radius:8px;color:#fff;font-weight:600;cursor:pointer;width:100%}
    a{color:#5AA9FF;text-decoration:none}
    </style></head>
    <body><div class="box"><h2>🔒 Área de administración</h2>
    <p style="color:#888;margin:16px 0">Requiere sesión de admin en <strong>elbunker.com.ar</strong></p>
    <p style="color:#666;font-size:12px">Iniciá sesión en el sitio principal y volvé.</p>
    <form method="POST" action="/admin/login" style="margin-top:16px">
      <input type="password" name="secret" placeholder="ADMIN_SECRET (solo local dev)" autocomplete="current-password">
      <button type="submit">Entrar con secret local</button>
    </form>
    <p style="color:#666;font-size:12px;margin-top:16px">Configura MAIN_SESSION_COOKIE en .env para validar contra Neon</p></div></body></html>
  `);
  return false;
}

// Login endpoint (local dev fallback only)
async function handleAdminLogin(request, response, url) {
  if (request.method !== "POST") return sendError(response, 405, "Method not allowed");
  const body = await readBody(request);
  const params = new URLSearchParams(body);
  const secret = params.get("secret");
  if (secret === ADMIN_SECRET) {
    response.writeHead(302, {
      "set-cookie": `${ADMIN_COOKIE_NAME}=${ADMIN_SECRET}; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000`,
      "location": "/dashboard"
    });
    return response.end();
  }
  response.writeHead(401, { "content-type": "text/html; charset=utf-8" });
  response.end(`<html><body>Secret incorrecto. <a href="/dashboard">Volver</a></body></html>`);
}

// Logout endpoint
async function handleAdminLogout(request, response) {
  response.writeHead(302, {
    "set-cookie": `${ADMIN_COOKIE_NAME}=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0`,
    "location": "/"
  });
  response.end();
}

// --- Servicios desde Neon DB (con fallback a services.config.js) ---
let _neonSql = null;
function dbSql() {
  if (_neonSql) return _neonSql;
  const url = process.env.BUNKER_DATABASE_URL;
  if (!url || url.includes("SENSITIVE")) return null;
  return { url };
}

async function handleServices(request, response, url) {
  const debug = url.searchParams.get("debug") === "1";
  const cfg = dbSql();
  if (!cfg) {
    return sendJson(response, 200, {
      source: "config",
      services: SERVICIOS,
      note: "BUNKER_DATABASE_URL no configurada; usando services.config.js",
    });
  }
  try {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(cfg.url);
    if (debug) {
      const schemas = await sql`SELECT schema_name FROM information_schema.schemata ORDER BY 1`;
      const tables = await sql`SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('information_schema', 'pg_catalog') ORDER BY 1, 2`;
      const rls = await sql`SELECT relrowsecurity FROM pg_class WHERE relname = 'service_catalog'`;
      const count = await sql`SELECT COUNT(*)::int AS n FROM bunker.service_catalog`;
      const sample = await sql`SELECT slug, name, base_price_ars, is_published FROM bunker.service_catalog LIMIT 10`;
      const grants = await sql`SELECT has_table_privilege('bunker.service_catalog', 'SELECT') AS can_select`;
      const policies = await sql`SELECT policyname, cmd, roles, qual FROM pg_policies WHERE schemaname = 'bunker' AND tablename IN ('service_catalog', 'service_catalog_price_components')`;
      const currentUser = await sql`SELECT current_user, current_setting('role', true) AS effective_role`;
      return sendJson(response, 200, {
        debug: true,
        schemas: schemas.map((s) => s.schema_name),
        tables,
        serviceCatalog: {
          rlsEnabled: rls[0]?.relrowsecurity ?? null,
          rowCount: count[0]?.n ?? null,
          sample,
          canSelect: grants[0]?.can_select ?? null,
          policies,
          currentUser: currentUser[0] ?? null,
        },
      });
    }
    // Servicios reales: bunker.service_catalog + componentes de precio
    // ?all=1 incluye también los no publicados (útil para depurar)
    const all = url.searchParams.get("all") === "1";
    const catalog = all
      ? await sql`
          SELECT slug, name, base_price_ars, billing_unit, checkout_enabled, is_published,
                 included_hours, included_sessions, session_duration_minutes,
                 inclusions, exclusions, sort_order
          FROM bunker.service_catalog
          ORDER BY sort_order, name`
      : await sql`
          SELECT slug, name, base_price_ars, billing_unit, checkout_enabled, is_published,
                 included_hours, included_sessions, session_duration_minutes,
                 inclusions, exclusions, sort_order
          FROM bunker.service_catalog
          WHERE is_published = true
          ORDER BY sort_order, name`;
    const components = await sql`
      SELECT service_id, label, kind, amount_ars, sort_order
      FROM bunker.service_catalog_price_components
      WHERE is_active = true
      ORDER BY sort_order`;
    // los componentes vienen por service_id (uuid); mapeamos uuid -> slug
    const withIds = all
      ? await sql`SELECT id, slug FROM bunker.service_catalog`
      : await sql`SELECT id, slug FROM bunker.service_catalog WHERE is_published = true`;
    const slugById = new Map(withIds.map((r) => [String(r.id), r.slug]));
    const compsByService = new Map();
    for (const c of components) {
      const slug = slugById.get(String(c.service_id));
      if (!slug) continue;
      if (!compsByService.has(slug)) compsByService.set(slug, []);
      compsByService.get(slug).push({ label: c.label, kind: c.kind, amount: Number(c.amount_ars) || 0 });
    }
    const services = catalog.map((s) => ({
      id: s.slug,
      nombre: s.name,
      precio: Number(s.base_price_ars) || 0,
      publicado: Boolean(s.is_published),
      moneda: "ARS",
      billingUnit: s.billing_unit ?? null,
      checkoutEnabled: Boolean(s.checkout_enabled),
      includedHours: s.included_hours != null ? Number(s.included_hours) : null,
      includedSessions: s.included_sessions ?? null,
      sessionMinutes: s.session_duration_minutes ?? null,
      inclusions: Array.isArray(s.inclusions) ? s.inclusions : [],
      exclusions: Array.isArray(s.exclusions) ? s.exclusions : [],
      components: compsByService.get(s.slug) ?? [],
    }));
    return sendJson(response, 200, { source: "db", services });
  } catch (error) {
    return sendJson(response, 200, {
      source: "config",
      services: SERVICIOS,
      error: error.message ?? "Error consultando la base de datos",
    });
  }
}

async function handleCalendarEvents(request, response, url) {
  const debug = url.searchParams.get("debug") === "1";
  const cfg = dbSql();
  if (!cfg) {
    return sendJson(response, 200, {
      source: "config",
      events: [],
      note: "BUNKER_DATABASE_URL no configurada",
    });
  }
  try {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(cfg.url);
    if (debug) {
      const schemas = await sql`SELECT schema_name FROM information_schema.schemata ORDER BY 1`;
      const tables = await sql`SELECT table_schema, table_name FROM information_schema.tables WHERE table_schema NOT IN ('information_schema', 'pg_catalog') ORDER BY 1, 2`;
      return sendJson(response, 200, {
        debug: true,
        schemas: schemas.map((s) => s.schema_name),
        tables,
      });
    }
    const year = parseInt(url.searchParams.get("year")) || new Date().getFullYear();
    const posts = await sql`
      SELECT 
        p.id, p.titulo, p.caption, p.scheduled_at, p.servicio, p.off, p.estado,
        p.tipo, p.media_url, p.ig_media_id,
        s.name as servicio_nombre,
        s.inclusions, s.exclusions
      FROM bunker.posts p
      LEFT JOIN bunker.service_catalog s ON s.slug = p.servicio
      WHERE EXTRACT(YEAR FROM p.scheduled_at) = ${year}
      ORDER BY p.scheduled_at ASC
    `;
    const events = posts.map((p) => {
      const fecha = p.scheduled_at?.slice(0, 10);
      const hoy = new Date().toISOString().slice(0, 10);
      const manana = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
      const svc = { id: p.servicio, nombre: p.servicio_nombre };
      return {
        ...p,
        fecha,
        is_today: p.scheduled_at?.slice(0, 10) === new Date().toISOString().slice(0, 10),
        is_tomorrow: p.scheduled_at?.slice(0, 10) === new Date(Date.now() + 86400000).toISOString().slice(0, 10),
        is_past: p.scheduled_at?.slice(0, 10) < new Date().toISOString().slice(0, 10),
        servicio: svc,
        location: p.location || null,  // location/venue field from posts table
        venue: p.venue || null,  // venue field if exists
      };
    });
    return sendJson(response, 200, { source: "db", year, count: events.length, events });
  } catch (error) {
    console.error('[Calendar Events] Error:', error);
    return sendJson(response, 500, { ok: false, error: error.message ?? "Error interno" });
  }
}

async function handleTelegramSendPhoto(request, response, url) {
  const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
  const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
  
  if (!BOT_TOKEN || !CHAT_ID) {
    return sendJson(response, 500, { ok: false, error: 'Telegram not configured' });
  }
  
  if (request.method !== 'POST') {
    return sendJson(response, 405, { ok: false, error: 'Method not allowed' });
  }
  
  try {
    // Parse multipart form data
    const contentType = request.headers['content-type'] || '';
    if (!contentType.includes('multipart/form-data')) {
      return sendJson(response, 400, { ok: false, error: 'Expected multipart/form-data' });
    }
    
    const boundary = contentType.split('boundary=')[1];
    if (!boundary) {
      return sendJson(response, 400, { ok: false, error: 'Missing boundary' });
    }
    
    const chunks = [];
    for await (const chunk of request) {
      chunks.push(chunk);
    }
    const body = Buffer.concat(chunks);
    
    // Simple multipart parser for our specific case
    const boundaryBuffer = Buffer.from(`--${boundary}`);
    const parts = [];
    let start = 0;
    while (true) {
      const idx = body.indexOf(boundaryBuffer, start);
      if (idx === -1) break;
      if (idx > start) {
        const part = body.slice(start, idx);
        parts.push(part);
      }
      start = idx + boundaryBuffer.length;
      if (body.slice(start, start + 2).toString() === '--') break;
    }
    
    let photoBlob = null;
    let photoFilename = 'image.png';
    let caption = '';
    let parseMode = 'HTML';
    
    for (const part of parts) {
      const headerEnd = part.indexOf('\r\n\r\n');
      if (headerEnd === -1) continue;
      const headers = part.slice(0, headerEnd).toString('latin1');
      const content = part.slice(headerEnd + 4);
      
      if (headers.includes('name="photo"')) {
        const filenameMatch = headers.match(/filename="([^"]+)"/);
        if (filenameMatch) photoFilename = filenameMatch[1];
        photoBlob = content.slice(0, -2); // Remove trailing \r\n
      } else if (headers.includes('name="caption"')) {
        caption = content.slice(0, -2).toString('utf8');
      } else if (headers.includes('name="parse_mode"')) {
        parseMode = content.slice(0, -2).toString('utf8');
      }
    }
    
    if (!photoBlob) {
      return sendJson(response, 400, { ok: false, error: 'No photo provided' });
    }
    
    // Upload to Telegram
    const formData = new FormData();
    formData.append('chat_id', CHAT_ID);
    formData.append('photo', new Blob([photoBlob]), photoFilename);
    formData.append('caption', caption);
    formData.append('parse_mode', parseMode);
    
    const tgRes = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendPhoto`, {
      method: 'POST',
      body: formData
    });
    
    const result = await tgRes.json();
    return sendJson(response, tgRes.ok ? 200 : 500, result);
  } catch (e) {
    console.error('[Telegram SendPhoto] Error:', e);
    return sendJson(response, 500, { ok: false, error: e.message });
  }
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = resolve(__filename, "..");
// En Vercel el archivo se bundlea dentro de /var/task/api, así que la raíz real
// del proyecto es el cwd (contiene los archivos estáticos trazados).
const ROOT = existsSync(join(process.cwd(), "server-unified.mjs"))
  ? process.cwd()
  : __dirname;
const OUTPUT_DIR = process.env.VERCEL
  ? join("/tmp", "ig-beat-video-output")
  : join(ROOT, "ig-beat-video", "output");
const MAX_BODY_BYTES = 400 * 1024 * 1024;

function loadEnvFileIfPresent(fileName) {
  // Parseo manual: ignoramos las vars del CLI de Vercel (VERCEL=1 engañaría al server
  // en desarrollo local y lo mandaría a /tmp). process.env ya puesto gana siempre.
  let raw;
  try {
    raw = readFileSync(join(ROOT, fileName), "utf8");
  } catch {
    return;
  }
  for (const line of raw.split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m) continue;
    const [, key, valueRaw] = m;
    if (/^VERCEL/.test(key)) continue;
    if (process.env[key] !== undefined) continue;
    process.env[key] = valueRaw.replace(/^["']|["']$/g, "");
  }
}
loadEnvFileIfPresent(".env");
loadEnvFileIfPresent(".env.local");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

const PROJECTS = {
  video: {
    name: "Crear Video",
    short: "Video",
    icon: "🎬",
    path: "ig-beat-video",
    index: "index.html",
    script: "app.js",
    aspect: "9:16",
    description: "Reels 9:16 · WebCodecs · MP4 offline",
  },
  historia: {
    name: "Crear Historia",
    short: "Historia",
    icon: "📱",
    path: "ig-story",
    index: "index.html",
    script: "ig-story.js",
    aspect: "9:16",
    description: "Stories 9:16 · PNG export",
  },
  feed: {
    name: "Crear Feed",
    short: "Feed",
    icon: "🖼️",
    path: "ig-carousel",
    index: "index.html",
    script: "ig-carousel.js",
    aspect: "4:5",
    description: "Carousel 4:5 · PNG por slide",
  },
  calendario: {
    name: "Calendario",
    short: "Calendario",
    icon: "📅",
    path: "ig-calendar",
    index: "index.html",
    script: "ig-calendar.js",
    aspect: "4:5",
    description: "Calendario comercial · promos por fecha",
  },
  dashboard: {
    name: "Dashboard",
    short: "Dashboard",
    icon: "📊",
    path: "ig-dashboard",
    index: "index.html",
    script: "ig-dashboard.js",
    aspect: "4:5",
    description: "Métricas, conexiones, atribución de ventas y campañas",
  },
};

// Simulador de Instagram: build estático (Vite) commiteado en simulador-dist/.
// No usa el mecanismo de PROJECTS porque es una SPA con assets relativos:
// se sirve bajo /simulador/ con redirect desde /simulador.
const SIMULADOR = {
  name: "Simulador Instagram",
  short: "Simulador",
  icon: "📸",
  description: "Previsualizá tu feed como en el perfil",
};

const DEFAULT_SITE = "https://www.elbunker.com.ar";
const USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";

const CACHE_TTL_MS = 5 * 60 * 1000;
const FETCH_TIMEOUT_MS = 60_000;

const memoryCache = new Map();

function siteBase() {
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
  if (Date.now() - hit.at > 5 * 60 * 1000) {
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
    signal: AbortSignal.timeout(60_000),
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

// Direct Neon query disabled - using scraping + B2 cache instead
// To enable: provide correct BUNKER_DATABASE_URL from elbunkerprod project
// (host: ep-aged-brook-amh1z628-pooler.c-5.us-east-1.aws.neon.tech, role: bunker_app)

function decodeFlightPayload(html) {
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

function extractBeatObjects(flight) {
  const idPattern = /"id":"([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})"/gi;
  const found = new Map();

  for (const match of flight.matchAll(idPattern)) {
    const id = match[1];
    const position = match.index ?? 0;
    const windowStart = Math.max(0, position - 9000);

    let start = flight.lastIndexOf("{", position);
    let attempts = 0;

    while (start >= Math.max(0, position - 9000) && attempts < 24) {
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

/**
 * Lee los beats publicados directamente de Neon (bunker.beats + beat_licenses + genres).
 * Es la fuente más fresca: el scraping del site solo trae la primera página (8 de 10,
 * el resto viene paginado con nextCursor), y la caché B2 puede quedar vieja.
 * Devuelve null si la DB no responde o no tiene filas visibles.
 */
async function listBeatsFromDb() {
  const cfg = dbSql();
  if (!cfg) return null;
  try {
    const { neon } = await import("@neondatabase/serverless");
    const sql = neon(cfg.url);
    const rows = await sql`
      SELECT b.id, b.title, b.slug, b.description, b.genre_slug, b.bpm, b.musical_key,
             b.cover_path, b.preview_seconds, b.status, b.exclusive_available, b.published_at,
             g.name AS genre_name
      FROM bunker.beats b
      LEFT JOIN bunker.genres g ON g.slug = b.genre_slug
      ORDER BY b.published_at DESC NULLS LAST
      LIMIT 200`;
    if (!rows.length) return null;
    const lic = await sql`
      SELECT beat_id, license_type, price_ars FROM bunker.beat_licenses WHERE is_active = true`;
    const byBeat = new Map();
    for (const l of lic) {
      const key = String(l.beat_id);
      if (!byBeat.has(key)) byBeat.set(key, []);
      byBeat.get(key).push({ type: String(l.license_type), priceArs: Number(l.price_ars) || 0 });
    }
    // Filtra borradores por status; si ningún valor coincide, deja pasar todo
    const published = rows.filter((r) => !r.status || /publish|live|active|ready/i.test(String(r.status)));
    const list = (published.length ? published : rows)
      .map((r) => {
        const licenses = byBeat.get(String(r.id)) || [];
        return {
          id: String(r.id),
          title: r.title ?? "Beat sin título",
          slug: r.slug ?? "",
          genreSlug: r.genre_slug ?? "",
          genreName: r.genre_name ?? r.genre_slug ?? "",
          bpm: Number(r.bpm) || 0,
          musicalKey: r.musical_key ?? "",
          coverPath: r.cover_path ?? null,
          priceArs: licenses.length ? Math.min(...licenses.map((l) => l.priceArs)) : null,
          licenseCount: licenses.length,
          previewDurationSeconds: r.preview_seconds ?? null,
          exclusiveAvailable: Boolean(r.exclusive_available),
          publishedAt: r.published_at ? new Date(r.published_at).toISOString() : null,
          description: r.description ?? null,
          authors: [],
          licenses,
        };
      })
      .filter((b) => b.slug);
    return list.length ? sortByPublished(list) : null;
  } catch (error) {
    console.warn("[beats] consulta DB falló:", error.message);
    return null;
  }
}

async function listBeats(query = "", { force = false } = {}) {
  const cleanQuery = query.trim();
  const cacheKey = `list:${cleanQuery.toLowerCase()}`;
  if (!force) {
    const cached = cacheGet(cacheKey);
    if (cached) return cached;
  }

  // 1) El Búnker API (fuente principal con API key)
  try {
    const { getBeatsCatalog } = await import("./lib/elbunker-api.mjs");
    const apiResult = await getBeatsCatalog({ 
      published: true, 
      limit: 100,
      search: cleanQuery || undefined 
    });
    const beats = (apiResult.beats || []).map(normalizeApiBeat).filter((beat) => beat.slug);
    if (beats.length) {
      const value = { beats, siteUrl: siteBase(), query: cleanQuery, source: "elbunker-api" };
      cacheSet(cacheKey, value);
      return value;
    }
  } catch (e) {
    console.warn("[beats] El Búnker API falló:", e.message);
  }

  // 2) Base de datos: fallback
  if (!cleanQuery) {
    const db = await listBeatsFromDb();
    if (db?.length) {
      const value = { beats: db, siteUrl: siteBase(), query: "", source: "db" };
      cacheSet(cacheKey, value);
      return value;
    }
  }

  // 3) Scraping del site (última instancia)
  const url = new URL(siteBase() + "/");
  if (cleanQuery) url.searchParams.set("q", cleanQuery);

  const response = await fetchChecked(url.toString());
  const html = await response.text();
  const flight = decodeFlightPayload(html);
  const beats = sortByPublished(
    extractBeatObjects(flight).map(normalizeBeat).filter((beat) => beat.slug),
  );

  const value = { beats, siteUrl: siteBase(), query: cleanQuery, source: "scrape" };
  cacheSet(cacheKey, value);
  return value;
}

async function getBeatBySlug(slug) {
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

function previewDuration(beat) {
  if (beat.previewDurationSeconds && beat.previewDurationSeconds > 0) {
    return beat.previewDurationSeconds;
  }
  return 180;
}

function coverProxyUrl(coverPath, { width = 1080, quality = 80 } = {}) {
  if (!coverPath) return "/beat-placeholder.svg";
  const params = new URLSearchParams({
    src: coverPath,
    w: String(width),
    q: String(quality),
  });
  return `/api/cover?${params.toString()}`;
}

function audioProxyUrl(beat) {
  return beat?.id ? `/api/audio?id=${encodeURIComponent(beat.id)}` : null;
}

function sendHtml(response, html) {
  response.writeHead(200, {
    "content-type": "text/html; charset=utf-8",
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
  });
  response.end(html);
}

function sendJson(response, status, payload) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
  });
  response.end(body);
}

function sendError(response, status, message) {
  sendJson(response, status, { error: message });
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function safeFilename(value, fallback = "beat") {
  const clean = String(value ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return clean || fallback;
}

function timestamp() {
  const now = new Date();
  const pad = (value) => String(value).padStart(2, "0");
  return `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}-${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
}

async function readBody(request, limit = 400 * 1024 * 1024) {
  const chunks = [];
  let total = 0;

  for await (const chunk of request) {
    total += chunk.length;
    if (total > limit) {
      const error = new Error("La grabación supera el límite permitido.");
      error.statusCode = 413;
      throw error;
    }
    chunks.push(chunk);
  }

  return Buffer.concat(chunks);
}

async function serveStatic(request, response, targetPath) {
  const cleanPath = normalize(targetPath).replace(/^(\.\.)?[/\\]+/, "");
  const target = resolve(ROOT, cleanPath);

  if (!target.startsWith(ROOT) || target.includes(`${sep}.env`)) {
    return sendError(response, 403, "Acceso denegado.");
  }

  try {
    const info = await stat(target);
    if (!info.isFile()) return sendError(response, 404, "No encontrado.");

    const type = MIME[extname(target).toLowerCase()] ?? "application/octet-stream";
    const fileBuffer = await readFile(target);
    response.writeHead(200, {
      "content-type": type,
      "content-length": fileBuffer.length,
      "cache-control": /\.(html|js|mjs|css)$/i.test(target) ? "no-store" : "public, max-age=300",
      "access-control-allow-origin": "*",
    });
    response.end(fileBuffer);
  } catch (e) {
    console.log(`[STATIC ERROR] ${e.message} for ${target}`);
    sendError(response, 404, "No encontrado.");
  }
}

/** Sirve un archivo bajo un directorio base con path-traversal protection. */
async function serveFileUnder(response, baseDir, relPath, typeOverride, extraHeaders) {
  const rootDir = resolve(baseDir);
  const clean = normalize(relPath).replace(/^(\.\.)?[/\\]+/, "");
  const target = resolve(rootDir, clean);
  if (!target.startsWith(rootDir) || target.includes(`${sep}.env`)) {
    return sendError(response, 403, "Acceso denegado.");
  }
  try {
    const info = await stat(target);
    if (!info.isFile()) return sendError(response, 404, "No encontrado.");
    const type = typeOverride ?? MIME[extname(target).toLowerCase()] ?? "application/octet-stream";
    const buffer = await readFile(target);
    response.writeHead(200, {
      "content-type": type,
      "content-length": buffer.length,
      "cache-control": /\.(html|js|mjs|css)$/i.test(target) ? "no-store" : "public, max-age=300",
      "access-control-allow-origin": "*",
      ...(extraHeaders ?? {}),
    });
    response.end(buffer);
  } catch {
    sendError(response, 404, "No encontrado.");
  }
}

function runFfmpegArgs(args, output) {
  return new Promise((resolvePromise, reject) => {
    const ffmpeg = process.env.FFMPEG_PATH || "ffmpeg";
    const child = spawn(ffmpeg, args, { windowsHide: true });
    let stderr = "";

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
      if (stderr.length > 8000) stderr = stderr.slice(-8000);
    });

    child.on("error", (error) => reject(error));
    child.on("close", (code) => {
      if (code === 0 && existsSync(output)) resolvePromise();
      else reject(new Error(stderr.trim() || `ffmpeg terminó con código ${code}`));
    });
  });
}

function runFfmpeg(input, output) {
  return runFfmpegArgs(
    [
      "-y",
      "-hide_banner",
      "-loglevel",
      "error",
      "-i",
      input,
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "19",
      "-pix_fmt",
      "yuv420p",
      "-r",
      "30",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      "-shortest",
      output,
    ],
    output,
  );
}

/** Muxea H.264 Annex B + WAV sin reencodear el video (fallback si falla). */
async function muxAnnexB(h264Path, wavPath, output, fps, duration) {
  const input = [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-probesize",
    "32M",
    "-analyzeduration",
    "32M",
    "-fflags",
    "+genpts",
    "-r",
    String(fps),
    "-f",
    "h264",
    "-i",
    h264Path,
    "-i",
    wavPath,
    "-map",
    "0:v:0",
    "-map",
    "1:a:0",
    "-movflags",
    "+faststart",
    "-vsync",
    "cfr",
    "-avoid_negative_ts",
    "make_zero",
  ];
  const trim = duration > 0 ? ["-t", Number(duration).toFixed(3)] : [];
  const audio = ["-c:a", "aac", "-b:a", "192k"];

  // Validar resultado final
  async function validateOutput(path) {
    const stats = await stat(path);
    if (stats.size < 50 * 1024) {
      throw new Error(`Archivo de salida muy pequeño (${stats.size} bytes), posible stream vacío`);
    }
    const probeDuration = await probeDurationFfprobe(path);
    if (probeDuration === null || probeDuration < 0.5) {
      throw new Error(`Duración inválida detectada: ${probeDuration}s`);
    }
    // Verificar que la duración coincide con la esperada (tolerancia 10%)
    if (duration > 0 && Math.abs(probeDuration - duration) > duration * 0.1) {
      console.warn(`Duración no coincide: esperada ${duration}s, obtenida ${probeDuration}s`);
    }
    return probeDuration;
  }

  // Intento 1: copy (rápido, sin pérdida de calidad)
  try {
    await runFfmpegArgs(
      [...input, "-c:v", "copy", ...audio, ...trim, output],
      output,
    );
    await validateOutput(output);
    return;
  } catch (copyError) {
    console.warn("FFmpeg copy failed, trying re-encode:", copyError.message);
  }

  // Intento 2: re-encode con libx264 (más robusto, maneja streams problemáticos)
  try {
    await runFfmpegArgs(
      [
        ...input,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "19",
        "-pix_fmt",
        "yuv420p",
        "-r",
        String(fps),
        ...audio,
        ...trim,
        output,
      ],
      output,
    );
    await validateOutput(output);
    return;
  } catch (reencodeError) {
    console.error("FFmpeg re-encode also failed:", reencodeError.message);
  }

  // Intento 3: re-encode forzando detección de SPS/PPS con h264_mp4toannexb bitstream filter
  try {
    await runFfmpegArgs(
      [
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-probesize",
        "32M",
        "-analyzeduration",
        "32M",
        "-fflags",
        "+genpts",
        "-r",
        String(fps),
        "-f",
        "h264",
        "-i",
        h264Path,
        "-i",
        wavPath,
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "19",
        "-pix_fmt",
        "yuv420p",
        "-r",
        String(fps),
        ...audio,
        ...trim,
        "-movflags",
        "+faststart",
        output,
      ],
      output,
    );
    await validateOutput(output);
    return;
  } catch (finalError) {
    throw new Error(`Todos los intentos de muxeo fallaron. Último error: ${finalError.message}`);
  }
}

/** Usa ffprobe para obtener la duración real del archivo de video. */
async function probeDurationFfprobe(filePath) {
  return new Promise((resolve) => {
    const ffprobe = process.env.FFPROBE_PATH || "ffprobe";
    const child = spawn(ffprobe, [
      "-v", "error",
      "-select_streams", "v:0",
      "-show_entries", "stream=duration",
      "-of", "default=noprint_wrappers=1:nokey=1",
      filePath
    ], { windowsHide: true });
    let stdout = "";
    child.stdout.on("data", (chunk) => { stdout += chunk.toString(); });
    child.on("close", (code) => {
      if (code === 0) {
        const dur = parseFloat(stdout.trim());
        resolve(isNaN(dur) ? null : dur);
      } else {
        resolve(null);
      }
    });
    child.on("error", () => resolve(null));
  });
}

async function handleAudio(request, response, url) {
  const id = url.searchParams.get("id");

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id ?? "")) {
    return sendError(response, 400, "Identificador de beat inválido.");
  }

  const headers = { "user-agent": "ig-beat-video/1.0" };
  if (request.headers.range) headers.range = request.headers.range;

  const controller = new AbortController();
  const headerTimer = setTimeout(() => controller.abort(), 30_000);
  const abort = () => {
    if (!response.writableEnded) controller.abort();
  };
  response.on("close", abort);

  try {
    const upstream = await fetch(`${siteBase()}/api/beats/${id}/play`, {
      headers,
      signal: controller.signal,
    });
    clearTimeout(headerTimer);

    if (!upstream.ok || !upstream.body) {
      response.destroy();
      return;
    }

    const outgoing = {
      "content-type": upstream.headers.get("content-type") ?? "audio/mpeg",
      "accept-ranges": "bytes",
      "cache-control": "no-store",
      "access-control-allow-origin": "*",
    };

    const contentLength = upstream.headers.get("content-length");
    const contentRange = upstream.headers.get("content-range");
    if (contentLength) outgoing["content-length"] = contentLength;
    if (contentRange) outgoing["content-range"] = contentRange;

    const stream = Readable.fromWeb(upstream.body);
    stream.on("error", () => {
      controller.abort();
      response.destroy();
    });
    response.on("close", () => stream.destroy());

    response.writeHead(upstream.status, outgoing);
    stream.pipe(response);
  } catch (error) {
    clearTimeout(headerTimer);
    if (!response.headersSent && !response.destroyed) {
      sendError(response, 502, error.message ?? "No se pudo obtener el audio.");
    } else {
      response.destroy();
    }
  } finally {
    response.off("close", abort);
  }
}

async function handleRender(request, response, url) {
  const slug = safeFilename(
    request.headers["x-beat-slug"] ?? url.searchParams.get("slug"),
  );

  await mkdir(OUTPUT_DIR, { recursive: true });

  let body;
  try {
    body = await readBody(request);
  } catch (error) {
    return sendError(response, error.statusCode ?? 400, error.message);
  }

  if (body.length === 0) {
    return sendError(response, 400, "La grabación está vacía.");
  }

  const id = randomUUID();
  const baseName = `beat-${slug}-${timestamp()}-${id.slice(0, 6)}`;
  const webmPath = join(OUTPUT_DIR, `${baseName}.webm`);
  const mp4Path = join(OUTPUT_DIR, `${baseName}.mp4`);

  await writeFile(webmPath, body);

  const wantsMp4 = (url.searchParams.get("format") ?? "mp4") !== "webm";
  let outputPath = webmPath;
  let format = "webm";
  let warning = null;

  if (wantsMp4) {
    try {
      await runFfmpeg(webmPath, mp4Path);
      outputPath = mp4Path;
      format = "mp4";
      await unlink(webmPath).catch(() => {});
    } catch (error) {
      warning = `No se pudo convertir a MP4: ${error.message}`;
    }
  }

  const info = await stat(outputPath);
  const filename = outputPath.split(sep).pop();

  sendJson(response, 200, {
    ok: true,
    format,
    warning,
    file: outputPath,
    filename,
    url: `/output/${encodeURIComponent(filename)}`,
    size: info.size,
  });
}

/**
 * Render offline: el navegador manda H.264 Annex B + WAV en un solo cuerpo:
 * una línea JSON con los tamaños y después los dos bloques binarios.
 */
async function handleRenderOffline(request, response, url) {
  await mkdir(OUTPUT_DIR, { recursive: true });

  let body;
  try {
    body = await readBody(request);
  } catch (error) {
    return sendError(response, error.statusCode ?? 400, error.message);
  }

  const newline = body.indexOf(0x0a);
  if (newline < 1 || newline > 4096) {
    return sendError(response, 400, "Cabecera del render inválida.");
  }

  let header;
  try {
    header = JSON.parse(body.subarray(0, newline).toString("utf8"));
  } catch {
    return sendError(response, 400, "Cabecera del render ilegible.");
  }

  const videoBytes = Number(header.video) || 0;
  const audioBytes = Number(header.audio) || 0;
  const fps = clampNumber(Number(header.fps) || 30, 10, 60);
  const duration = clampNumber(Number(header.duration) || 0, 0, 3600);

  if (
    videoBytes <= 0 ||
    audioBytes <= 0 ||
    newline + 1 + videoBytes + audioBytes !== body.length
  ) {
    return sendError(response, 400, "El cuerpo no coincide con la cabecera.");
  }

  const slug = safeFilename(header.slug ?? url.searchParams.get("slug"));
  const id = randomUUID();
  const baseName = `beat-${slug}-${timestamp()}-${id.slice(0, 6)}`;
  const h264Path = join(OUTPUT_DIR, `${baseName}.h264`);
  const wavPath = join(OUTPUT_DIR, `${baseName}.wav`);
  const mp4Path = join(OUTPUT_DIR, `${baseName}.mp4`);

  await writeFile(h264Path, body.subarray(newline + 1, newline + 1 + videoBytes));
  await writeFile(wavPath, body.subarray(newline + 1 + videoBytes));

  const startedAt = Date.now();
  let warning = null;

  try {
    await muxAnnexB(h264Path, wavPath, mp4Path, fps, duration);
  } catch (error) {
    await unlink(mp4Path).catch(() => {});
    return sendError(response, 500, `No se pudo armar el MP4: ${error.message}`);
  }

  await Promise.all([
    unlink(h264Path).catch(() => {}),
    unlink(wavPath).catch(() => {}),
  ]);

  const info = await stat(mp4Path);
  const filename = mp4Path.split(sep).pop();

  sendJson(response, 200, {
    ok: true,
    format: "mp4",
    warning,
    file: mp4Path,
    filename,
    url: `/output/${encodeURIComponent(filename)}`,
    size: info.size,
    duration,
    fps,
    elapsedMs: Date.now() - startedAt,
  });
}

/** Devuelve el PNG como descarga directa (no guarda en disco - Vercel es read-only). */
async function handleSaveImage(request, response, url) {
  let body;
  try {
    body = await readBody(request, 40 * 1024 * 1024);
  } catch (error) {
    return sendError(response, error.statusCode ?? 400, error.message);
  }

  if (body.length === 0) {
    return sendError(response, 400, "La imagen está vacía.");
  }

  const slug = safeFilename(
    request.headers["x-beat-slug"] ?? url.searchParams.get("slug"),
  );
  const aspect = safeFilename(url.searchParams.get("aspect") ?? "9x16", "9x16");
  const id = randomUUID();
  const baseName = `beat-${slug}-${aspect}-${timestamp()}-${id.slice(0, 6)}`;
  const filename = `${baseName}.png`;

  // Devolver directamente como descarga (no guardar en disco)
  response.writeHead(200, {
    "content-type": "image/png",
    "content-length": body.length,
    "content-disposition": `attachment; filename="${encodeURIComponent(filename)}"`,
    "cache-control": "no-store",
    "access-control-allow-origin": "*",
  });
  response.end(body);
}

function buildNav(current, isAdmin = false) {
  let items = "";
  for (const [key, proj] of Object.entries(PROJECTS)) {
    // Skip admin-only projects for non-admins
    if ((key === "dashboard" || key === "calendario") && !isAdmin) continue;
    const active = key === current ? ' class="active"' : "";
    items += `<a href="/${key}"${active}>${proj.icon} <span>${proj.short}</span></a>`;
  }
  const activeSim = current === "simulador" ? ' class="active"' : "";
  items += `<a href="/simulador"${activeSim}>${SIMULADOR.icon} <span>${SIMULADOR.short}</span></a>`;
  return items;
}

function buildHomePage(navItems, isAdmin = false) {
  // Main tools - always visible
  const videoCard = `<div style="display:inline-block;width:280px;margin:20px;padding:30px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.025),transparent 22%),#0d0d0f;text-align:left;vertical-align:top;"><div style="font-size:48px;margin-bottom:12px;">🎬</div><h2>Crear Video (Reels)</h2><p>Generá Reels 9:16 con portada, waveform, progreso y marca. Export MP4 H.264/AAC offline via WebCodecs.</p><a style="display:inline-block;padding:10px 16px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:#fafafa;color:#090909;font-weight:700;text-decoration:none;" href="/video">Abrir</a></div>`;
  
  const historiaCard = `<div style="display:inline-block;width:280px;margin:20px;padding:30px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.025),transparent 22%),#0d0d0f;text-align:left;vertical-align:top;"><div style="font-size:48px;margin-bottom:12px;">📖</div><h2>Crear Historia</h2><p>Stories 9:16 con plantillas: servicio+precio, editorial, grid canciones, impacto, minimal, agenda. Export PNG.</p><a style="display:inline-block;padding:10px 16px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:#fafafa;color:#090909;font-weight:700;text-decoration:none;" href="/historia">Abrir</a></div>`;
  
  const feedCard = `<div style="display:inline-block;width:280px;margin:20px;padding:30px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.025),transparent 22%),#0d0d0f;text-align:left;vertical-align:top;"><div style="font-size:48px;margin-bottom:12px;">🖼️</div><h2>Crear Feed (Carousel)</h2><p>Posts 4:5 multi-slide. Mismo sistema de plantillas que historias. Export PNG por slide.</p><a style="display:inline-block;padding:10px 16px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:#fafafa;color:#090909;font-weight:700;text-decoration:none;" href="/feed">Abrir</a></div>`;

  // Admin-only tools
  const calendarCard = isAdmin
    ? `<div style="display:inline-block;width:280px;margin:20px;padding:30px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.025),transparent 22%),#0d0d0f;text-align:left;vertical-align:top;"><div style="font-size:48px;margin-bottom:12px;">📅</div><h2>Calendario Comercial</h2><p>Planificá promos y fechas clave. Cargá servicios, variantes de precio y abrí la plantilla en historias.</p><a style="display:inline-block;padding:10px 16px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:#fafafa;color:#090909;font-weight:700;text-decoration:none;" href="/calendario">Abrir</a></div>`
    : "";
  const dashboardCard = isAdmin
    ? `<div style="display:inline-block;width:280px;margin:20px;padding:30px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:linear-gradient(180deg,rgba(255,255,255,.025),transparent 22%),#0d0d0f;text-align:left;vertical-align:top;"><div style="font-size:48px;margin-bottom:12px;">📊</div><h2>Dashboard</h2><p>Métricas de Instagram (CSV manual), atribución de ventas, campañas y conexiones.</p><a style="display:inline-block;padding:10px 16px;border-radius:9px;border:1px solid rgba(255,255,255,.18);background:#fafafa;color:#090909;font-weight:700;text-decoration:none;" href="/dashboard">Abrir</a></div>`
    : "";
  
  return `<!doctype html>
<html lang="es-AR">
<head>
  <meta charset="utf-8" /><meta name="viewport" content="width=device-width, initial-scale=1" /><title>El Búnker Tools</title>
  <link rel="icon" href="/favicon.ico" sizes="any" />
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="apple-touch-icon" href="/pwa/icons/icon-192.png" />
  <meta name="theme-color" content="#090909" />
  <link rel="stylesheet" href="/shared/motion.css" />
  <link rel="preload" href="/ig-story/fonts/VertigoFLF-Bold.woff2" as="font" type="font/woff2" crossorigin />
  <style>
    @font-face { font-family: "VertigoFLF"; src: url("/ig-story/fonts/VertigoFLF-Bold.woff2") format("woff2"); font-weight: 700; font-display: swap; }

    * { box-sizing: border-box; }
    :root { --bg: #070707; --panel: #0d0d0f; --line: rgba(255,255,255,.08); --white: #fafafa; --light: #a3a3a3; --accent: #ec4899; }
    html, body { margin: 0; min-height: 100%; background: var(--bg); color: var(--white); font-family: "Segoe UI", system-ui, sans-serif; font-size: 14px; }
    body { background: radial-gradient(900px 500px at 80% -10%, rgba(236,72,153,.08), transparent 60%), radial-gradient(700px 500px at 0% 100%, rgba(93,63,211,.07), transparent 60%), var(--bg); }
    .topbar { display: flex; align-items: center; justify-content: space-between; gap: 16px; padding: 18px 26px; border-bottom: 1px solid rgba(255,255,255,.08); background: rgba(9,9,9,.78); backdrop-filter: blur(12px); position: sticky; top: 0; z-index: 20; }
    .brand { display: flex; align-items: baseline; gap: 14px; min-width: 0; }
    .brand strong { font-family: "VertigoFLF", "Segoe UI", sans-serif; font-size: 28px; font-weight: 700; letter-spacing: 0.02em; white-space: nowrap; }
    .brand span { color: var(--light); font-size: 10px; font-weight: 600; letter-spacing: 0.26em; text-transform: uppercase; }
    .top-right { display: flex; align-items: center; gap: 16px; color: var(--light); font-size: 12px; }
    .top-right a { text-decoration: none; border: 1px solid rgba(255,255,255,.08); border-radius: 999px; padding: 7px 13px; color: var(--white); transition: border-color 0.18s ease; }
    .top-right a:hover { border-color: rgba(255,255,255,.18); }
    .menu-btn { display: flex; flex-direction: column; gap: 5px; width: 40px; height: 40px; padding: 8px; justify-content: center; align-items: center; background: transparent; border: 1px solid rgba(255,255,255,.08); border-radius: 10px; cursor: pointer; transition: border-color .18s, background .18s; }
    .menu-btn span { display: block; width: 20px; height: 2px; background: var(--white); border-radius: 2px; transition: transform .2s, opacity .2s; }
    .menu-btn[aria-expanded="true"] span:nth-child(1) { transform: translateY(7px) rotate(45deg); }
    .menu-btn[aria-expanded="true"] span:nth-child(2) { opacity: 0; }
    .menu-btn[aria-expanded="true"] span:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }
    .menu-panel { position: fixed; top: 56px; right: 12px; z-index: 200; background: var(--panel); border: 1px solid rgba(255,255,255,.08); border-radius: 14px; padding: 8px; min-width: 200px; box-shadow: 0 20px 60px rgba(0,0,0,.6); transform: translateX(120%); opacity: 0; visibility: hidden; transition: transform .25s cubic-bezier(.2,.8,.2,1), opacity .2s, visibility .2s; }
    .menu-panel.open { transform: translateX(0); opacity: 1; visibility: visible; }
    .menu-panel a { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 10px; color: var(--white); text-decoration: none; font-size: 14px; font-weight: 500; white-space: nowrap; transition: background .15s, color .15s; }
    .menu-panel a:hover { background: rgba(236,72,153,.12); color: var(--accent); }
    .menu-panel a.active { background: rgba(236,72,153,.18); color: var(--accent); }
    .menu-panel a span { flex: 1; }
    main { max-width: 800px; margin: 60px auto; padding: 0 20px; text-align: center; }
    .card { display: inline-block; width: 280px; margin: 20px; padding: 30px; border: 1px solid rgba(255,255,255,.08); border-radius: 14px; background: linear-gradient(180deg, rgba(255,255,255,.025), transparent 22%), #0d0d0f; text-align: left; vertical-align: top; }
    .card h2 { margin: 0 0 8px; font-size: 18px; }
    .card p { margin: 0 0 20px; color: #a3a3a3; font-size: 13px; line-height: 1.5; }
    .card .btn { display: inline-block; padding: 10px 16px; border-radius: 9px; border: 1px solid rgba(255,255,255,.18); background: #fafafa; color: #090909; font-weight: 700; text-decoration: none; }
  </style>
</head>
<body>
  <header class="topbar"><div class="brand"><strong>El Búnker</strong><span>Tools</span></div><button class="menu-btn" id="menuBtn" data-morph-open="#menuPanel" aria-label="Menú" aria-expanded="false" aria-controls="menuPanel"><span></span><span></span><span></span></button><nav class="menu-panel" id="menuPanel" role="menu">${navItems}</nav></header>
  <main>
    <h1 style="font-size:28px;margin:0 0 8px;">El Búnker Tools</h1>
    <p style="color:var(--light);margin:0 0 40px;">Herramientas para crear contenido de Instagram: Reels, Stories y Feed posts.</p>
    <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:20px;">
            ${videoCard}
            ${historiaCard}
            ${feedCard}
            ${calendarCard}
            ${dashboardCard}
    </div>
  </main>
  <script>
    const btn = document.getElementById('menuBtn'); const panel = document.getElementById('menuPanel');
    btn?.addEventListener('click', () => { const open = panel.classList.toggle('open'); btn.setAttribute('aria-expanded', open); });
    document.addEventListener('click', e => { if (!btn.contains(e.target) && !panel.contains(e.target)) { panel.classList.remove('open'); btn.setAttribute('aria-expanded', 'false'); } });
  </script>
  <script type="module" src="/pwa/pwa-register.js"></script>
  <script type="module" src="/shared/motion.js"></script>
</body>
</html>`;
}

async function serveProjectIndex(project, current) {
  const indexPath = join(ROOT, project.path, project.index);
  try {
    let html = await readFile(indexPath, "utf-8");
    // Fix relative import paths in the HTML before serving
    // Replace relative module imports with absolute paths
    html = html.replace(/src=["']\.\/([^"']+\.js)["']/g, `src="/${project.path}/$1"`);
    html = html.replace(/import\s+["']\.\/([^"']+\.js)["']/g, `import "/${project.path}/$1"`);
    html = html.replace(/from\s+["']\.\/([^"']+\.js)["']/g, `from "/${project.path}/$1"`);
    // Fix relative font/image URLs inside CSS (url("./fonts/x.woff2")) so they work
    // también cuando la página se sirve en /video y no bajo /ig-beat-video/
    html = html.replace(/url\((\s*["']?)\.\/([^"')]+)(["']?\s*)\)/g, `url($1/${project.path}/$2$3)`);
    // Inject custom element upgrade script after <body> tag
    const upgradeScript = `
      <script>
        // Force upgrade custom elements (fix for elements created before module loaded)
        function upgradeCustomElements() {
          if (window.customElements && window.customElements.upgrade) {
            document.querySelectorAll('ig-beat-video, ig-story-composer, ig-carousel-composer').forEach(el => {
              try {
                window.customElements.upgrade(el);
                console.log('Upgraded:', el.tagName, el.id);
              } catch (e) { console.warn('Upgrade failed for', el, e); }
            });
          }
        }
        upgradeCustomElements();
        setTimeout(upgradeCustomElements, 100);
        setTimeout(upgradeCustomElements, 500);
        setTimeout(upgradeCustomElements, 1000);
        setTimeout(upgradeCustomElements, 2000);
        document.querySelectorAll('script[type="module"]').forEach(script => {
          script.addEventListener('load', () => { console.log('Module loaded:', script.src); upgradeCustomElements(); });
          script.addEventListener('error', e => console.error('Module error:', e));
        });
        if (window.customElements && window.customElements.whenDefined) {
          ['ig-beat-video', 'ig-story-composer', 'ig-carousel-composer'].forEach(tag => {
            customElements.whenDefined(tag).then(() => {
              console.log('Custom element defined:', tag);
              upgradeCustomElements();
              const oldComposer = document.getElementById('composer');
              if (oldComposer && !oldComposer.shadowRoot) {
                const newComposer = document.createElement(oldComposer.tagName.toLowerCase());
                newComposer.id = 'composer';
                oldComposer.replaceWith(newComposer);
                console.log('Replaced composer with fresh instance');
              }
            }).catch(() => {});
          });
        }
      </script>
    `;
    // Insert after <body> tag
    // PWA + micro-interacciones: manifest, motion.css, registro y motion.js
    const pwaHead = `
  <link rel="manifest" href="/manifest.webmanifest" />
  <link rel="apple-touch-icon" href="/pwa/icons/icon-192.png" />
  <meta name="theme-color" content="#090909" />
  <link rel="stylesheet" href="/shared/motion.css" />`;
    const pwaBody = `
  <script type="module" src="/pwa/pwa-register.js"></script>
  <script type="module" src="/shared/motion.js"></script>`;
    html = html.replace(/<\/head>/i, (m) => pwaHead + m);
    html = html.replace(/<\/body>/i, (m) => pwaBody + m);
    html = html.replace(/class="menu-btn"/i, 'class="menu-btn" data-morph-open="#menuPanel"');
    return html.replace(/<body[^>]*>/, (match) => match + "\n" + upgradeScript);
  } catch (e) {
    return `<html><body>Error loading project: ${e.message}</body></html>`;
  }
}

async function route(request, response) {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type",
    });
    return response.end();
  }

  // Admin login/logout
  if (pathname === "/admin/login" && request.method === "POST") {
    return handleAdminLogin(request, response, url);
  }
  if (pathname === "/admin/logout" && request.method === "GET") {
    return handleAdminLogout(request, response);
  }

  // Main page with nav - pass admin status for conditional rendering
  if (pathname === "/" || pathname === "/index.html") {
    const isAdmin = checkAdmin(request);
    return sendHtml(response, buildHomePage(buildNav(null, isAdmin), isAdmin));
  }

  // Favicon (traído de elbunker.com.ar)
  if (pathname === "/favicon.ico") {
    return serveStatic(request, response, "favicon.ico");
  }

  // Simulador de Instagram (SPA estática en simulador-dist/ con assets relativos).
  // Redirect a /simulador/ para que las rutas relativas ./assets/… y covers/… resuelvan bien.
  if (pathname === "/simulador") {
    response.writeHead(302, { location: `/simulador/${url.search}` });
    return response.end();
  }
  if (pathname.startsWith("/simulador/")) {
    const rel = pathname.slice("/simulador/".length);
    if (!rel || rel.endsWith("/")) {
      return serveFileUnder(response, join(ROOT, "simulador-dist"), "index.html");
    }
    return serveFileUnder(response, join(ROOT, "simulador-dist"), rel);
  }

  // Project routes
  for (const [key, proj] of Object.entries(PROJECTS)) {
    if (pathname === `/${key}` || pathname === `/${key}/`) {
      // Protect admin-only projects
      if ((key === "dashboard" || key === "calendario") && !(await requireAdmin(request, response))) {
        return; // requireAdmin already sent response
      }
      const html = await serveProjectIndex(proj, key);
      return sendHtml(response, html);
    }
    // Serve project static files
    if (pathname.startsWith(`/${proj.path}/`)) {
      const filePath = pathname.slice(1);
      console.log(`[STATIC] Serving: ${filePath}`);
      return serveStatic(request, response, filePath);
    }
    // Serve project script files (e.g., /app.js, /ig-carousel.js)
    if (proj.script && pathname === `/${proj.script}`) {
      const filePath = join(proj.path, proj.script);
      console.log(`[STATIC] Serving script: ${filePath}`);
      return serveStatic(request, response, filePath);
    }
  }

  // Legacy /ig-beat-video routes (redirect)
  if (pathname.startsWith("/ig-beat-video/")) {
    console.log(`[LEGACY] Serving: ${pathname.slice(1)}`);
    return serveStatic(request, response, pathname.slice(1));
  }
  if (pathname.startsWith("/ig-story/")) {
    console.log(`[LEGACY] Serving: ${pathname.slice(1)}`);
    return serveStatic(request, response, pathname.slice(1));
  }
  if (pathname.startsWith("/ig-carousel/")) {
    console.log(`[LEGACY] Serving: ${pathname.slice(1)}`);
    return serveStatic(request, response, pathname.slice(1));
  }

  // API routes
  if (pathname === "/api/config") {
    return sendJson(response, 200, {
      siteUrl: siteBase(),
      brand: process.env.BUNKER_BRAND || "El Búnker",
      handle: process.env.BUNKER_HANDLE || "@elbunkerprod",
      web: process.env.BUNKER_WEB || "www.elbunker.com.ar",
    });
  }

  if (pathname === "/api/beats" && request.method === "GET") {
    try {
      const result = await listBeats(url.searchParams.get("q") ?? "");
      return sendJson(response, 200, result);
    } catch (error) {
      return sendError(response, 502, error.message ?? "No se pudo leer el catálogo.");
    }
  }

  if (pathname === "/api/beat" && request.method === "GET") {
    try {
      const beat = await getBeatBySlug(url.searchParams.get("slug") ?? "");
      const beatId = beat.id;
      const beatSlug = beat.slug;
      return sendJson(response, 200, {
        ...beat,
        previewDurationSeconds: previewDuration(beat),
        coverUrl: coverProxyUrl(beat.coverPath, { width: 1080, quality: 80 }),
        audioUrl: beatId ? `/api/audio?id=${encodeURIComponent(beatId)}` : null,
        pageUrl: `${siteBase()}/beats/${beatSlug}`,
      });
    } catch (error) {
      return sendError(response, error.statusCode ?? 502, error.message);
    }
  }

  // El Búnker API endpoints (using API key from elbunkerprod-juan)
  if (pathname === "/api/elbunker/beats" && request.method === "GET") {
    try {
      const { getBeatsCatalog } = await import("./lib/elbunker-api.mjs");
      const result = await getBeatsCatalog({
        published: true,
        limit: parseInt(url.searchParams.get("limit")) || 50,
        offset: parseInt(url.searchParams.get("offset")) || 0,
        search: url.searchParams.get("q") || undefined,
      });
      return sendJson(response, 200, result);
    } catch (error) {
      return sendError(response, 502, error.message ?? "No se pudo leer catálogo de beats.");
    }
  }

  if (pathname === "/api/elbunker/songs" && request.method === "GET") {
    try {
      const { getSongsCatalog } = await import("./lib/elbunker-api.mjs");
      const result = await getSongsCatalog({
        published: true,
        limit: parseInt(url.searchParams.get("limit")) || 50,
        offset: parseInt(url.searchParams.get("offset")) || 0,
      });
      return sendJson(response, 200, result);
    } catch (error) {
      return sendError(response, 502, error.message ?? "No se pudo leer catálogo de canciones.");
    }
  }

  if (pathname === "/api/elbunker/services" && request.method === "GET") {
    try {
      const { getServicesCatalog } = await import("./lib/elbunker-api.mjs");
      const result = await getServicesCatalog({ published: true });
      return sendJson(response, 200, result);
    } catch (error) {
      return sendError(response, 502, error.message ?? "No se pudo leer catálogo de servicios.");
    }
  }

  if (pathname === "/api/cover" && request.method === "GET") {
    return handleCover(request, response, url);
  }

  if (pathname === "/api/audio" && request.method === "GET") {
    return handleAudio(request, response, url);
  }

  if (pathname === "/api/mercadopago-logo" && request.method === "GET") {
    return handleMercadoPagoLogo(request, response, url);
  }

  if (pathname.startsWith("/lib/mp4-muxer.esm.js") && request.method === "GET") {
    const muxerPath = join(ROOT, "ig-beat-video", "mp4-muxer.esm.js");
    try {
      const info = await stat(muxerPath);
      if (!info.isFile()) return sendError(response, 404, "MP4 Muxer no encontrado.");
      const buffer = await readFile(muxerPath);
      response.writeHead(200, {
        "content-type": "application/javascript; charset=utf-8",
        "content-length": buffer.length,
        "cache-control": "no-cache, no-store, must-revalidate",
        "access-control-allow-origin": "*",
      });
      response.end(buffer);
    } catch {
      sendError(response, 404, "MP4 Muxer no encontrado.");
    }
    return;
  }

  if (pathname.startsWith("/output/") && request.method === "GET") {
    const filename = pathname.slice("/output/".length);
    if (!filename || filename.includes("..") || filename.includes("/") || filename.includes("\\")) {
      return sendError(response, 400, "Ruta inválida.");
    }
    const target = join(OUTPUT_DIR, filename);
    try {
      const info = await stat(target);
      if (!info.isFile()) return sendError(response, 404, "No encontrado.");
      const type = MIME[extname(target).toLowerCase()] ?? "application/octet-stream";
      const buffer = await readFile(target);
      response.writeHead(200, {
        "content-type": type,
        "content-length": buffer.length,
        "cache-control": "no-store",
        "content-disposition": `attachment; filename="${encodeURIComponent(filename)}"`,
        "access-control-allow-origin": "*",
      });
      return response.end(buffer);
    } catch {
      return sendError(response, 404, "No encontrado.");
    }
  }

  if (pathname === "/api/render-offline" && request.method === "POST") {
    return handleRenderOffline(request, response, url);
  }

  if (pathname === "/api/render" && request.method === "POST") {
    return handleRender(request, response, url);
  }

  if (pathname === "/api/save-image" && request.method === "POST") {
    return handleSaveImage(request, response, url);
  }

  if (pathname === "/api/services" && request.method === "GET") {
    return handleServices(request, response, url);
  }

  if (pathname === "/api/calendar-events" && request.method === "GET") {
    if (!(await requireAdmin(request, response))) return;
    return handleCalendarEvents(request, response, url);
  }
  if (pathname === "/api/telegram/send-photo" && request.method === "POST") {
    return handleTelegramSendPhoto(request, response, url);
  }

  if (pathname === "/api/telegram/status" && request.method === "GET") {
    const token = process.env.TELEGRAM_BOT_TOKEN;
    const chatId = process.env.TELEGRAM_CHAT_ID;
    if (!token || !chatId) return sendJson(response, 200, { ok: false, error: "Not configured" });
    try {
      const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
      const data = await res.json();
      return sendJson(response, 200, { ok: data.ok, bot: data.result });
    } catch (e) {
      return sendJson(response, 200, { ok: false, error: e.message });
    }
  }

  // Instagram Graph API routes
  if (pathname === "/api/ig/auth" && request.method === "GET") {
    const { getAuthUrl } = await import("./lib/ig-api.mjs");
    const state = url.searchParams.get("state") || "default";
    const authUrl = getAuthUrl(state);
    response.writeHead(302, { location: authUrl });
    return response.end();
  }

  if (pathname === "/api/ig/callback" && request.method === "GET") {
    const { setTokensFromAuth } = await import("./lib/ig-api.mjs");
    const code = url.searchParams.get("code");
    const error = url.searchParams.get("error");
    if (error) {
      return sendHtml(response, `<html><body>Error: ${error}</body></html>`);
    }
    if (!code) {
      return sendError(response, 400, "Missing code");
    }
    try {
      await setTokensFromAuth(code);
      return sendHtml(response, `
        <html><body style="font-family:system-ui;padding:40px;text-align:center">
          <h1>✅ Instagram conectado</h1>
          <p>Podés cerrar esta ventana y volver al <a href="/calendario">calendario</a>.</p>
          <script>setTimeout(()=>window.close(),2000)</script>
        </body></html>
      `);
    } catch (e) {
      return sendHtml(response, `<html><body>Error: ${e.message}</body></html>`);
    }
  }

  // Instagram Graph API endpoints (OAuth + Webhook) - kept for future use
  // Admin-only endpoints (status, schedule, scheduled, reciprocity) removed - using manual CSV instead

  // Webhook verification (GET) and events (POST) - kept for future Instagram connection
  if (pathname === "/api/ig/webhook" && request.method === "GET") {
    const { verifyWebhook } = await import("./lib/ig-api.mjs");
    const mode = url.searchParams.get("hub.mode");
    const token = url.searchParams.get("hub.verify_token");
    const challenge = url.searchParams.get("hub.challenge");
    const verified = verifyWebhook(mode, token, challenge);
    if (verified) {
      response.writeHead(200, { "Content-Type": "text/plain" });
      return response.end(verified);
    }
    return sendError(response, 403, "Webhook verification failed");
  }

  if (pathname === "/api/ig/webhook" && request.method === "POST") {
    const { handleWebhookEvent } = await import("./lib/ig-api.mjs");
    const body = await readBody(request);
    const payload = JSON.parse(body);
    const events = await handleWebhookEvent(payload.entry || []);
    console.log("[IG Webhook]", JSON.stringify(events));
    return sendJson(response, 200, { received: true, events });
  }

  // Sales summary - usa tablas reales que existen: posts + services (admin only)
  if (pathname === "/api/sales/summary" && request.method === "GET") {
    if (!(await requireAdmin(request, response))) return;
    try {
      const cfg = dbSql();
      if (!cfg) throw new Error("DB not configured");
      const { neon } = await import("@neondatabase/serverless");
      const sql = neon(cfg.url);
      
      // Posts con servicio (de bunker.posts)
      const posts = await sql`
        SELECT p.id, p.titulo, p.scheduled_at, p.servicio, p.ig_media_id, p.estado,
               s.name as servicio_nombre, s.base_price_ars
        FROM bunker.posts p
        LEFT JOIN bunker.service_catalog s ON s.slug = p.servicio
        WHERE p.servicio IS NOT NULL
        ORDER BY p.scheduled_at DESC
        LIMIT 200
      `;
      
      const byService = {};
      for (const p of posts) {
        const key = p.servicio;
        if (!byService[key]) byService[key] = { serviceName: p.servicio_nombre || key, posts: 0, published: 0, price: Number(p.base_price_ars) || 0 };
        byService[key].posts++;
        if (p.ig_media_id) byService[key].published++;
      }
      
      return sendJson(response, 200, { source: "db", byService: Object.entries(byService).map(([id, d]) => ({ serviceId: id, ...d })) });
    } catch (e) {
      return sendJson(response, 200, { source: "error", error: e.message });
    }
  }



  // PWA: manifest + service worker en la raíz (scope /), assets bajo /pwa/ y /shared/
  if (pathname === "/manifest.webmanifest" && request.method === "GET") {
    return serveFileUnder(response, join(ROOT, "public", "pwa"), "manifest.webmanifest", "application/manifest+json; charset=utf-8");
  }
  if (pathname === "/sw.js" && request.method === "GET") {
    return serveFileUnder(response, join(ROOT, "public", "pwa"), "sw.js", "text/javascript; charset=utf-8", { "Service-Worker-Allowed": "/" });
  }
  if (pathname.startsWith("/pwa/") && request.method === "GET") {
    return serveFileUnder(response, join(ROOT, "public", "pwa"), pathname.slice("/pwa/".length));
  }
  if (pathname.startsWith("/shared/") && request.method === "GET") {
    return serveFileUnder(response, join(ROOT, "public", "shared"), pathname.slice("/shared/".length));
  }

  // 404
  sendError(response, 404, "No encontrado.");
}

// --- Cover/image proxy constants ---
const ALLOWED_IMAGE_WIDTHS = new Set([
  16, 32, 48, 64, 96, 128, 192, 256, 320, 384, 480, 640, 750, 828, 960, 1080,
  1200, 1280, 1600, 1920,
]);
const ALLOWED_IMAGE_QUALITIES = new Set([40, 45, 55, 70, 75, 80]);

/** @type {Map<string, { type: string, buffer: Buffer, at: number }>} */
const coverCache = new Map();
const COVER_CACHE_MAX_BYTES = 80 * 1024 * 1024;

const COVER_FETCH_TIMEOUT_MS = 15_000;

// Headers "de navegador": el CDN de WordPress rechaza (403) peticiones
// server-side con headers mínimos cuando vienen de IPs de datacenter.
const COVER_REQUEST_HEADERS = {
  "user-agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
  accept: "image/avif,image/webp,image/apng,image/svg+xml,image/*,*/*;q=0.8",
  "accept-language": "es-AR,es;q=0.9,en;q=0.8",
  "sec-fetch-dest": "image",
  "sec-fetch-mode": "no-cors",
  "sec-fetch-site": "cross-site",
};

/**
 * Detecta el MIME real de la portada por magic bytes. Se usa porque sin sharp
 * no se re-codifica: los bytes viajan crudos y el Content-Type debe decir la
 * verdad (antes se anunciaba image/webp siempre, y un JPEG bajo ese header
 * hace que decoders estrictos descartan la imagen).
 */
function sniffImageType(buffer, contentType) {
  if (buffer.length >= 12) {
    if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return "image/jpeg";
    if (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    )
      return "image/png";
    if (buffer.slice(0, 3).toString("latin1") === "GIF") return "image/gif";
    if (
      buffer.slice(0, 4).toString("latin1") === "RIFF" &&
      buffer.slice(8, 12).toString("latin1") === "WEBP"
    )
      return "image/webp";
    if (buffer.slice(4, 8).toString("latin1") === "ftyp") {
      const brand = buffer.slice(8, 12).toString("latin1");
      if (brand.startsWith("avi")) return "image/avif";
    }
  }
  const declared = String(contentType ?? "").split(";")[0].trim().toLowerCase();
  return declared.startsWith("image/") ? declared : "application/octet-stream";
}

/** Espejo Photon (i0.wp.com) como respaldo para hosts de WordPress.com. */
function photonMirrorUrl(src) {
  try {
    const parsed = new URL(src);
    if (!/(^|\.)wordpress\.com$/i.test(parsed.hostname)) return null;
    return `https://i0.wp.com/${parsed.hostname}${parsed.pathname}${parsed.search}`;
  } catch {
    return null;
  }
}

async function fetchCoverBuffer(src, width, quality) {
  const candidates = [src];
  const mirror = photonMirrorUrl(src);
  if (mirror) candidates.push(mirror);

  let lastError = null;

  for (const candidate of candidates) {
    try {
      const response = await fetch(candidate, {
        signal: AbortSignal.timeout(COVER_FETCH_TIMEOUT_MS),
        headers: { ...COVER_REQUEST_HEADERS, referer: `${siteBase()}/` },
      });

      if (!response.ok || !response.body) {
        lastError = new Error(`No se pudo descargar la imagen (${response.status})`);
        continue;
      }

      const arrayBuffer = await response.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);
      if (buffer.length === 0) {
        lastError = new Error("La portada llegó vacía.");
        continue;
      }

      // Sharp would be ideal for resize, but we'll just return original for now
      // TODO: Add sharp for proper resize
      return {
        buffer,
        type: sniffImageType(buffer, response.headers.get("content-type")),
      };
    } catch (error) {
      lastError = error instanceof Error ? error : new Error(String(error));
    }
  }

  throw lastError ?? new Error("No se pudo obtener la portada.");
}

function pruneCoverCache() {
  if (coverCache.size === 0) return;
  let total = 0;
  for (const entry of coverCache.values()) total += entry.buffer.length;
  if (total <= COVER_CACHE_MAX_BYTES) return;

  const entries = [...coverCache.entries()].sort((a, b) => a[1].at - b[1].at);
  for (const [key, entry] of entries) {
    coverCache.delete(key);
    total -= entry.buffer.length;
    if (total <= COVER_CACHE_MAX_BYTES * 0.8) break;
  }
}

async function handleCover(request, response, url) {
  const src = url.searchParams.get("src");
  const width = Number(url.searchParams.get("w") ?? 1080);
  const quality = Number(url.searchParams.get("q") ?? 80);

  if (!src) return sendError(response, 400, "Falta el parámetro src.");

  const safeWidth = ALLOWED_IMAGE_WIDTHS.has(width) ? width : 1080;
  const safeQuality = ALLOWED_IMAGE_QUALITIES.has(quality) ? quality : 80;
  const cacheKey = `${safeWidth}:${safeQuality}:${src}`;

  const cached = coverCache.get(cacheKey);
  if (cached) {
    response.writeHead(200, {
      "content-type": cached.type,
      "content-length": cached.buffer.length,
      "cache-control": "public, max-age=86400",
      "access-control-allow-origin": "*",
    });
    response.end(cached.buffer);
    return;
  }

  try {
    const { buffer, type } = await fetchCoverBuffer(src, safeWidth, safeQuality);
    coverCache.set(cacheKey, { buffer, type, at: Date.now() });
    pruneCoverCache();

    response.writeHead(200, {
      "content-type": type,
      "content-length": buffer.length,
      "cache-control": "public, max-age=86400",
      "access-control-allow-origin": "*",
    });
    response.end(buffer);
  } catch (error) {
    sendError(response, 502, error.message ?? "No se pudo obtener la portada.");
  }
}

async function handleMercadoPagoLogo(request, response, url) {
  const logoPath = join(ROOT, "ig-beat-video", "mp.webp");

  try {
    const info = await stat(logoPath);
    if (!info.isFile()) return sendError(response, 404, "Logo MP no encontrado.");

    const buffer = await readFile(logoPath);
    response.writeHead(200, {
      "content-type": "image/webp",
      "content-length": buffer.length,
      "cache-control": "public, max-age=86400",
      "access-control-allow-origin": "*",
    });
    response.end(buffer);
  } catch (error) {
    sendError(response, 502, error.message ?? "No se pudo leer el logo de MercadoPago.");
  }
}

export { route, listBeats };

export async function createRequestHandler() {
  try {
    await mkdir(join(ROOT, "ig-beat-video", "output"), { recursive: true });
    await mkdir(join(ROOT, "ig-story", "output"), { recursive: true });
    await mkdir(join(ROOT, "ig-carousel", "output"), { recursive: true });
  } catch {
    // Sistema de archivos de solo lectura (Vercel): no hace falta guardar renders.
  }
  return (req, res) => {
    route(req, res).catch(err => {
      console.error("Server error:", err);
      if (!res.headersSent) sendError(res, 500, "Error interno.");
      else res.end();
    });
  };
}

const isVercel = Boolean(process.env.VERCEL);
const isDirectRun =
  !isVercel &&
  process.argv[1] &&
  resolve(process.argv[1]) === __filename;

if (isDirectRun) {
  const port = Number(process.env.PORT || 8770);
  createRequestHandler().then(handler => {
    createServer(handler).listen(port, "127.0.0.1", () => {
      console.log(`El Búnker Tools → http://127.0.0.1:${port}`);
      console.log(`  /         → Home (menú)`);
      console.log(`  /video    → Crear Video (Reels)`);
      console.log(`  /historia → Crear Historia (Stories)`);
      console.log(`  /feed     → Crear Feed (Carousel)`);
      console.log(`  /simulador → Simulador Instagram (preview del perfil)`);
    });
  });
}