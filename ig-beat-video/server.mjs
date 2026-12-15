/**
 * Servidor local de ig-beat-video.
 *
 * - Sirve la UI y el Web Component.
 * - Expone el catálogo/detalle leídos de la web pública.
 * - Hace de proxy para portadas y audio (la web no manda CORS).
 * - Convierte la grabación WebM a MP4 H.264/AAC con ffmpeg.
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

import {
  coverProxyUrl,
  getBeatBySlug,
  listBeats,
  previewDuration,
  siteBase,
} from "./site-data.mjs";

const ROOT = fileURLToPath(new URL(".", import.meta.url));
const OUTPUT_DIR = join(ROOT, "output");
const MAX_BODY_BYTES = 400 * 1024 * 1024;

try {
  process.loadEnvFile(join(ROOT, ".env"));
} catch {
  // Sin .env se usan los valores por defecto.
}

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
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
};

const ALLOWED_IMAGE_WIDTHS = new Set([
  16, 32, 48, 64, 96, 128, 192, 256, 320, 384, 480, 640, 750, 828, 960, 1080,
  1200, 1280, 1600, 1920,
]);
const ALLOWED_IMAGE_QUALITIES = new Set([40, 45, 55, 70, 75, 80]);

/** @type {Map<string, { type: string, buffer: Buffer, at: number }>} */
const coverCache = new Map();
const COVER_CACHE_MAX_BYTES = 80 * 1024 * 1024;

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

async function readBody(request, limit = MAX_BODY_BYTES) {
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
  return `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(
    now.getHours(),
  )}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
}

async function fetchCoverBuffer(src, width, quality) {
  const base = siteBase();
  const optimized = `${base}/api/images/optimized?src=${encodeURIComponent(
    src,
  )}&w=${width}&q=${quality}`;

  const attempts = [optimized];
  if (/^https:\/\//i.test(src)) attempts.push(src);

  let lastError = null;

  for (const url of attempts) {
    try {
      const response = await fetch(url, {
        redirect: "follow",
        signal: AbortSignal.timeout(45_000),
        headers: {
          "user-agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",
          accept: "image/avif,image/webp,image/*,*/*;q=0.8",
        },
      });

      if (!response.ok) {
        lastError = new Error(`La portada respondió ${response.status}`);
        continue;
      }

      const type = response.headers.get("content-type") ?? "image/jpeg";
      if (!type.startsWith("image/")) {
        lastError = new Error("La portada no es una imagen.");
        continue;
      }

      return { buffer: Buffer.from(await response.arrayBuffer()), type };
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError ?? new Error("No se pudo descargar la portada.");
}

function pruneCoverCache() {
  let total = 0;
  for (const entry of coverCache.values()) total += entry.buffer.length;
  if (total <= COVER_CACHE_MAX_BYTES) return;

  for (const key of coverCache.keys()) {
    const entry = coverCache.get(key);
    if (!entry) continue;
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

async function handleAudio(request, response, url) {
  const id = url.searchParams.get("id");

  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id ?? "")) {
    return sendError(response, 400, "Identificador de beat inválido.");
  }

  const headers = { "user-agent": "ig-beat-video/1.0" };
  if (request.headers.range) headers.range = request.headers.range;

  // Si el navegador corta (seek, stop, recarga) se cancela el upstream:
  // si no, el body queda colgado y Node tira el proceso por un 'error'.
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

/** Sirve el logo local de MercadoPago (evita CORS y tainting del canvas). */
async function handleMercadoPagoLogo(request, response, url) {
  const logoPath = join(ROOT, "mp.webp");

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
  ];
  const trim = duration > 0 ? ["-t", Number(duration).toFixed(3)] : [];
  const audio = ["-c:a", "aac", "-b:a", "192k"];

  try {
    await runFfmpegArgs(
      [...input, "-c:v", "copy", ...audio, ...trim, output],
      output,
    );
  } catch (copyError) {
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

/** Guarda un PNG (frame o portada) en output/ y devuelve el enlace local. */
async function handleSaveImage(request, response, url) {
  await mkdir(OUTPUT_DIR, { recursive: true });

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
  const pngPath = join(OUTPUT_DIR, `${baseName}.png`);

  await writeFile(pngPath, body);
  const info = await stat(pngPath);
  const filename = pngPath.split(sep).pop();

  sendJson(response, 200, {
    ok: true,
    format: "png",
    file: pngPath,
    filename,
    url: `/output/${encodeURIComponent(filename)}`,
    size: info.size,
  });
}

function clampNumber(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

async function serveStatic(request, response, pathname) {
  const relative = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
  const target = resolve(ROOT, normalize(relative));

  if (!target.startsWith(ROOT) || target.includes(`${sep}.env`)) {
    return sendError(response, 403, "Acceso denegado.");
  }

  try {
    const info = await stat(target);
    if (!info.isFile()) return sendError(response, 404, "No encontrado.");

    const type = MIME[extname(target).toLowerCase()] ?? "application/octet-stream";
    response.writeHead(200, {
      "content-type": type,
      "content-length": info.size,
      "cache-control": target.endsWith(".html")
        ? "no-store"
        : "public, max-age=300",
    });
    await pipeline(createReadStream(target), response).catch(() => {
      response.destroy();
    });
  } catch {
    sendError(response, 404, "No encontrado.");
  }
}

async function route(request, response) {
  const url = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
  const pathname = decodeURIComponent(url.pathname);

  if (request.method === "OPTIONS") {
    response.writeHead(204, {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET,POST,OPTIONS",
      "access-control-allow-headers": "content-type,x-beat-slug",
    });
    return response.end();
  }

  if (pathname === "/api/config") {
    return sendJson(response, 200, {
      siteUrl: siteBase(),
      brand: process.env.BUNKER_BRAND || "El Búnker",
      handle: process.env.BUNKER_HANDLE || "@elbunkerprod",
      web: process.env.BUNKER_WEB || "www.elbunker.com.ar",
      ffmpeg: process.env.FFMPEG_PATH || "ffmpeg",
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
      return sendJson(response, 200, {
        ...beat,
        previewDurationSeconds: previewDuration(beat),
        coverUrl: coverProxyUrl(beat.coverPath, { width: 1080, quality: 80 }),
        audioUrl: beat.id ? `/api/audio?id=${encodeURIComponent(beat.id)}` : null,
        pageUrl: `${siteBase()}/beats/${beat.slug}`,
      });
    } catch (error) {
      return sendError(response, error.statusCode ?? 502, error.message);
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
    const muxerPath = join(ROOT, "mp4-muxer.esm.js");
    try {
      const info = await stat(muxerPath);
      if (!info.isFile()) return sendError(response, 404, "MP4 Muxer no encontrado.");
      const buffer = await readFile(muxerPath);
      response.writeHead(200, {
        "content-type": "application/javascript",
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

  if (pathname === "/api/save-image" && request.method === "POST") {
    try {
      return await handleSaveImage(request, response, url);
    } catch (error) {
      return sendError(response, error.statusCode ?? 500, error.message);
    }
  }

  if (pathname === "/api/render-offline" && request.method === "POST") {
    try {
      return await handleRenderOffline(request, response, url);
    } catch (error) {
      return sendError(response, error.statusCode ?? 500, error.message);
    }
  }

  if (pathname === "/api/render" && request.method === "POST") {
    try {
      return await handleRender(request, response, url);
    } catch (error) {
      return sendError(response, error.statusCode ?? 500, error.message);
    }
  }

  if (pathname.startsWith("/output/") && request.method === "GET") {
    return serveStatic(request, response, pathname);
  }

  if (request.method === "GET") {
    return serveStatic(request, response, pathname);
  }

  return sendError(response, 405, "Método no permitido.");
}

await mkdir(OUTPUT_DIR, { recursive: true });

const port = Number(process.env.PORT || 8770);

// Servidor local de un solo usuario: un stream cortado no debe tirar el proceso.
process.on("uncaughtException", (error) => {
  console.error("ig-beat-video", error);
});
process.on("unhandledRejection", (error) => {
  console.error("ig-beat-video", error);
});

createServer((request, response) => {
  route(request, response).catch((error) => {
    console.error("ig-beat-video", error);
    if (!response.headersSent) sendError(response, 500, "Error interno.");
    else response.end();
  });
}).listen(port, "127.0.0.1", () => {
  console.log(`ig-beat-video → http://127.0.0.1:${port}`);
  console.log(`Datos desde: ${siteBase()}`);
  console.log(`Salida: ${OUTPUT_DIR}`);
});
