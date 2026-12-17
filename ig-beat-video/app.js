import "./ig-beat-video.js";

const $ = (selector) => document.querySelector(selector);

const state = {
  beats: [],
  beat: null,
  config: {
    aspect: "9:16",
    duration: 25,
    offset: 0,
    bpm: 136,
    title: "",
    brand: "El Búnker",
    handle: "@elbunkerprod",
    web: "www.elbunker.com.ar",
    showVisualizer: true,
    grain: true,
    showSafe: false,
    monitor: true,
    fadeOut: true,
    showMercadoPago: true,
  },
  busy: false,
  searchTimer: 0,
};

const composer = $("#composer");
const statusBox = $("#status");
const listBox = $("#beatList");
const resultBox = $("#result");

function setStatus(message, kind = "info") {
  statusBox.textContent = message;
  statusBox.dataset.kind = kind;
  statusBox.hidden = !message;
}

function formatDuration(seconds) {
  if (!seconds) return "";
  const total = Math.round(seconds);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

function formatBytes(bytes) {
  if (!bytes) return "";
  if (bytes > 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

async function api(path, options) {
  const response = await fetch(path, options);
  const type = response.headers.get("content-type") ?? "";
  const payload = type.includes("application/json")
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const message =
      typeof payload === "object" ? payload.error : String(payload).slice(0, 200);
    throw new Error(message || `Error ${response.status}`);
  }

  return payload;
}

async function loadConfig() {
  try {
    const config = await api("/api/config");
    state.config.brand = config.brand || state.config.brand;
    state.config.handle = config.handle || state.config.handle;
    state.config.web = config.web || state.config.web;

    $("#brandInput").value = state.config.brand;
    $("#handleInput").value = state.config.handle;
    $("#webInput").value = state.config.web;
    $("#siteLabel").textContent = config.siteUrl.replace(/^https?:\/\//, "");

    applyConfig();
  } catch (error) {
    setStatus(`No se pudo leer la configuración: ${error.message}`, "error");
  }
}

function renderBeats(beats) {
  listBox.replaceChildren();
  $("#beatCount").textContent = String(beats.length);

  if (beats.length === 0) {
    const empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = "No se encontraron beats.";
    listBox.append(empty);
    return;
  }

  for (const beat of beats) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "beat-item";
    button.dataset.slug = beat.slug;
    if (state.beat?.slug === beat.slug) button.classList.add("active");

    const cover = document.createElement("img");
    cover.loading = "lazy";
    cover.alt = "";
    cover.src = `/api/cover?src=${encodeURIComponent(beat.coverPath ?? "")}&w=192&q=45`;

    const info = document.createElement("span");
    info.className = "beat-info";

    const title = document.createElement("span");
    title.className = "beat-title";
    title.textContent = beat.title;

    const meta = document.createElement("span");
    meta.className = "beat-meta";
    meta.textContent = [
      beat.genreName || beat.genreSlug,
      beat.bpm ? `${beat.bpm} BPM` : null,
      beat.musicalKey,
      formatDuration(beat.previewDurationSeconds),
    ]
      .filter(Boolean)
      .join(" · ");

    info.append(title, meta);

    const badge = document.createElement("span");
    badge.className = "beat-badge";
    badge.textContent = beat.exclusiveAvailable ? "EXC" : "";

    button.append(cover, info);
    if (beat.exclusiveAvailable) button.append(badge);
    button.addEventListener("click", () => selectBeat(beat.slug));
    listBox.append(button);
  }
}

async function loadBeats(query = "") {
  try {
    const result = await api(`/api/beats?q=${encodeURIComponent(query)}`);
    const beats = result.value?.beats ?? result.beats ?? [];
    state.beats = beats;
    renderBeats(beats);

    if (!query && beats.length > 0 && !state.beat) {
      selectBeat(beats[0].slug);
    }
  } catch (error) {
    setStatus(`No se pudo cargar el catálogo: ${error.message}`, "error");
  }
}

async function selectBeat(slug) {
  if (state.busy) return;
  state.busy = true;
  setStatus("Cargando beat…", "info");

  try {
    await customElements.whenDefined("ig-beat-video");
    const beat = await api(`/api/beat?slug=${encodeURIComponent(slug)}`);
    state.beat = beat;

    for (const item of listBox.querySelectorAll(".beat-item")) {
      item.classList.toggle("active", item.dataset.slug === beat.slug);
    }

    $("#beatTitle").textContent = beat.title;
    $("#beatMeta").textContent = [
      beat.genreName || beat.genreSlug,
      beat.bpm ? `${beat.bpm} BPM` : null,
      beat.musicalKey,
      formatDuration(beat.previewDurationSeconds),
    ]
      .filter(Boolean)
      .join(" · ");
    $("#beatPage").href = beat.pageUrl;
    $("#beatPage").textContent = `/${beat.slug}`;
    $("#titleInput").value = "";
    $("#titleInput").placeholder = beat.title;

    state.config.title = "";
    applyConfig({ draw: false });
    // El beat ya está listo: mostramos la info y liberamos el estado antes de
    // esperar al composer (que puede tardar en portada/waveform).
    setStatus(`Beat cargado: ${beat.title}`, "ok");
    // setBeat con tope de 12s: nunca deja la UI colgada en "Cargando beat…".
    await Promise.race([
      composer.setBeat(beat),
      new Promise((resolve) => setTimeout(resolve, 12000)),
    ]);
    drawCurrent();

    const maxOffset = Math.max(0, Math.floor(beat.previewDurationSeconds - 5));
    $("#offsetInput").max = String(maxOffset);
    if (Number($("#offsetInput").value) > maxOffset) {
      $("#offsetInput").value = "0";
      state.config.offset = 0;
    }
  } catch (error) {
    setStatus(`No se pudo cargar el beat: ${error.message}`, "error");
  } finally {
    state.busy = false;
  }
}

function drawCurrent() {
  if (!composer?.draw) return;
  composer.draw(Math.min(1.5, state.config.duration), {
    progress: 0,
    audioTime: 0,
    duration: state.config.duration,
    preview: true,
  });
}

function applyConfig({ draw = true } = {}) {
  state.config.aspect = $("#aspectInput").value;
  state.config.duration = Number($("#durationInput").value);
  state.config.offset = Math.max(0, Number($("#offsetInput").value) || 0);
  state.config.bpm = Math.max(60, Math.min(200, Number($("#bpmInput").value) || 136));
  state.config.brand = $("#brandInput").value.trim() || "El Búnker";
  state.config.handle = $("#handleInput").value.trim() || "@elbunkerprod";
  state.config.web = $("#webInput").value.trim() || "www.elbunker.com.ar";
  state.config.title = $("#titleInput").value.trim();
  state.config.showVisualizer = $("#visualizerInput").checked;
  state.config.grain = $("#grainInput").checked;
  state.config.showSafe = $("#safeInput").checked;
  state.config.monitor = $("#monitorInput").checked;
  state.config.fadeOut = $("#fadeInput").checked;
  state.config.showMercadoPago = $("#mercadoPagoInput").checked;

  document.body.dataset.aspect = state.config.aspect;
  $("#offsetLabel").textContent = formatDuration(state.config.offset);
  $("#durationLabel").textContent = formatDuration(state.config.duration);

  if (composer?.setConfig) {
    composer.setConfig(state.config);
    if (draw) drawCurrent();
  }
}

async function startPreview() {
  if (composer.playing) {
    composer.stop();
    return;
  }

  if (state.busy) return;
  const button = $("#previewBtn");

  try {
    button.textContent = "Detener";
    state.busy = true;
    setStatus("Reproduciendo preview…", "info");

    await composer.start({
      onProgress: ({ t, duration }) => {
        setStatus(
          `Preview ${formatDuration(t)} / ${formatDuration(duration)}`,
          "info",
        );
      },
    });

    setStatus("Preview terminado.", "ok");
  } catch (error) {
    setStatus(error.message, "error");
  } finally {
    state.busy = false;
    button.textContent = "Ver preview";
  }
}

function showResult(payload) {
  const link = document.createElement("a");
  link.href = payload.url;
  link.download = payload.filename;
  link.className = "download";
  link.textContent = `Descargar ${payload.format.toUpperCase()}`;

  const title = document.createElement("p");
  title.className = "result-title";
  title.textContent = `Video listo · ${formatBytes(payload.size)}`;

  const path = document.createElement("code");
  path.textContent = payload.file;

  resultBox.replaceChildren(title, link, path);
  if (payload.warning) {
    const warning = document.createElement("p");
    warning.className = "warning";
    warning.textContent = payload.warning;
    resultBox.append(warning);
  }
  resultBox.hidden = false;
}

async function uploadRecording(result) {
  setStatus("Convirtiendo a MP4…", "rec");
  $("#recordLabel").textContent = "Convirtiendo con ffmpeg…";

  const response = await fetch(
    `/api/render?slug=${encodeURIComponent(state.beat.slug)}&format=mp4`,
    {
      method: "POST",
      headers: { "content-type": result.mime || "video/webm" },
      body: result.blob,
    },
  );

  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || "Falló la conversión.");
  showResult(payload);
}

async function downloadWebMFallback(result) {
  if (!result?.blob || result.blob.size < 1024) {
    throw new Error("La grabación WebM quedó vacía o incompleta.");
  }
  if (typeof window.ysFixWebmDuration !== "function") {
    throw new Error("No se pudo cargar el ajuste de duración del WebM.");
  }

  const durationMs = Math.round(Number(result.duration) * 1000);
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    throw new Error("No se pudo determinar la duración de la grabación.");
  }
  const fixedBlob = await new Promise((resolve, reject) => {
    try {
      window.ysFixWebmDuration(result.blob, durationMs, resolve, { logger: false });
    } catch (error) {
      reject(error);
    }
  });
  const filename = `beat-${state.beat.slug}-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}.webm`;
  const url = URL.createObjectURL(fixedBlob);
  showResult({
    format: "webm",
    size: fixedBlob.size,
    file: filename,
    filename,
    url,
    warning: "Este navegador no permite codificar AAC. Se descargó WebM con audio y duración válida; para MP4 se necesita un navegador compatible con AAC.",
  });
  resultBox.querySelector("a.download")?.click();
  setTimeout(() => URL.revokeObjectURL(url), 5 * 60_000);
}

async function recordRealtime({ asWebMFallback = false } = {}) {
  setStatus("Grabando en tiempo real…", "rec");

  const result = await composer.record({
    onProgress: ({ t, duration, progress: ratio }) => {
      $("#recordBar").style.transform = `scaleX(${ratio})`;
      $("#recordLabel").textContent = `${formatDuration(t)} / ${formatDuration(duration)}`;
    },
  });

  if (asWebMFallback) {
    await downloadWebMFallback(result);
    return;
  }

  await uploadRecording(result);
}

async function renderVideo() {
  if (state.busy) return;
  applyConfig({ draw: false });

  if (!state.beat) {
    setStatus("Elegí un beat antes de renderizar.", "error");
    return;
  }

  const recordBtn = $("#recordBtn");
  const previewBtn = $("#previewBtn");
  const pngBtn = $("#pngBtn");
  const progress = $("#recordProgress");
  const bar = $("#recordBar");

  if (composer.playing) composer.stop();

  resultBox.hidden = true;
  recordBtn.disabled = true;
  previewBtn.disabled = true;
  pngBtn.disabled = true;
  progress.hidden = false;
  bar.style.transform = "scaleX(0)";
  state.busy = true;

  const startedAt = performance.now();

  try {
    if (window.VideoEncoder && window.VideoFrame) {
      setStatus("Renderizando offline (sin tiempo real)…", "rec");

      await composer.downloadMP4({
        onProgress: ({ phase, frame, frames, progress }) => {
          const ratio = progress !== undefined ? progress : (frames > 0 ? frame / frames : 0);
          bar.style.transform = `scaleX(${ratio})`;
          const labels = {
            encode: `Frame ${frame} / ${frames}`,
            audio: "Armando audio…",
            mux: "Uniendo video y audio…",
            download: "Descargando…",
          };
          $("#recordLabel").textContent = labels[phase] || `Frame ${frame} / ${frames}`;
        },
      });

      const seconds = ((performance.now() - startedAt) / 1000).toFixed(1);
      setStatus(`Video exportado en ${seconds} s · 30 fps · ${formatDuration(state.config.duration)}`, "ok");
      return;
    }

    // Navegador sin WebCodecs: se graba en tiempo real y se convierte igual.
    setStatus("WebCodecs no disponible; grabando en tiempo real…", "rec");
    await recordRealtime();
    setStatus("Video exportado (tiempo real).", "ok");
  } catch (error) {
    if (error.message.includes("codificación AAC") && window.MediaRecorder) {
      try {
        setStatus("AAC no está disponible; grabando un WebM válido con audio…", "rec");
        await recordRealtime({ asWebMFallback: true });
        setStatus("Se descargó un WebM válido. Este navegador no puede exportar MP4 con AAC.", "ok");
      } catch (fallbackError) {
        setStatus(`No se pudo renderizar: ${fallbackError.message}`, "error");
      }
    } else {
      setStatus(`No se pudo renderizar: ${error.message}`, "error");
    }
  } finally {
    state.busy = false;
    recordBtn.disabled = false;
    previewBtn.disabled = false;
    pngBtn.disabled = false;
    progress.hidden = true;
    bar.style.transform = "scaleX(0)";
  }
}

async function exportPng({ aspect } = {}) {
  if (!state.beat) {
    setStatus("Elegí un beat antes de exportar.", "error");
    return;
  }

  try {
    setStatus("Generando PNG…", "rec");
    const { blob, aspect: used } = await composer.exportPNG({ aspect });

    const response = await fetch(
      `/api/save-image?slug=${encodeURIComponent(state.beat.slug)}&aspect=${encodeURIComponent(
        used.replace(":", "x"),
      )}`,
      {
        method: "POST",
        headers: { "content-type": "image/png" },
        body: blob,
      },
    );

    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(payload.error ?? "No se pudo guardar el PNG.");

    showResult(payload);
    setStatus(
      used === "4:5" ? "Portada 4:5 guardada." : "Frame exportado.",
      "ok",
    );
  } catch (error) {
    setStatus(error.message, "error");
  }
}

function bindEvents() {
  $("#searchInput").addEventListener("input", (event) => {
    const query = event.target.value;
    clearTimeout(state.searchTimer);
    state.searchTimer = setTimeout(() => loadBeats(query), 450);
  });

  $("#searchInput").addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    const value = event.target.value.trim();
    if (/^[a-z0-9][a-z0-9-]{3,}$/i.test(value) && value.includes("-")) {
      event.preventDefault();
      selectBeat(value.toLowerCase());
    }
  });

  $("#previewBtn").addEventListener("click", startPreview);
  $("#recordBtn").addEventListener("click", renderVideo);
  $("#pngBtn").addEventListener("click", () => exportPng());
  $("#coverBtn").addEventListener("click", () => exportPng({ aspect: "4:5" }));

  for (const id of [
    "aspectInput",
    "durationInput",
    "bpmInput",
    "brandInput",
    "handleInput",
    "webInput",
    "titleInput",
  ]) {
    const control = $(`#${id}`);
    const eventName = control instanceof HTMLSelectElement ? "change" : "input";
    control.addEventListener(eventName, () => applyConfig());
  }

  for (const id of [
    "visualizerInput",
    "grainInput",
    "safeInput",
    "monitorInput",
    "fadeInput",
    "mercadoPagoInput",
  ]) {
    $(`#${id}`).addEventListener("change", () => applyConfig());
  }

  $("#offsetInput").addEventListener("input", () => applyConfig());
  $("#offsetInput").addEventListener("change", () => applyConfig());

  for (const chip of document.querySelectorAll("[data-offset]")) {
    chip.addEventListener("click", () => {
      $("#offsetInput").value = chip.dataset.offset;
      applyConfig();
    });
  }
}

async function init() {
  await customElements.whenDefined("ig-beat-video");
  bindEvents();
  applyConfig({ draw: false });
  loadConfig();
  loadBeats();
  window.addEventListener("beforeunload", (event) => {
    if (composer.playing) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
}

init();
