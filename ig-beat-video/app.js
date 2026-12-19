import "./ig-beat-video.js";

const $ = (selector) => document.querySelector(selector);

const state = {
  beats: [],
  beat: null,
  igSim: true,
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

// Module-level functions (must be available before bindEvents/selectBeat)
let currentView = "player";
let viewTabs, stageFrame, reelChrome, portadaView, portadaTimer;

function updateReelCaption() {
  const cap = $("#rcCaption");
  if (!cap) return;
  const comp = $("#composer");
  let text = state.beat?.title || "";
  try {
    const descs = typeof comp?._generateDescriptions === "function" ? comp._generateDescriptions() : [];
    if (descs && descs.length) text = String(descs[0]).split("\n")[0];
  } catch { /* sin composer todavía */ }
  cap.textContent = text;
}

function capturePortada() {
  const comp = $("#composer");
  const src = comp && comp.canvas;
  if (!src || !src.width || !src.height) return;
  const sq = $("#portadaSquare");
  const t45 = $("#portada45");
  const side = Math.min(src.width, src.height);
  const sx = (src.width - side) / 2;
  const sy = (src.height - side) / 2;
  if (sq.width !== 540) { sq.width = 540; sq.height = 540; }
  const c1 = sq.getContext("2d");
  c1.drawImage(src, sx, sy, side, side, 0, 0, 540, 540);
  const cw = src.width;
  const ch = Math.min(src.height, (src.width * 5) / 4);
  const cy = (src.height - ch) / 2;
  if (t45.width !== Math.round(cw)) { t45.width = Math.round(cw); t45.height = Math.round(ch); }
  const c2 = t45.getContext("2d");
  c2.drawImage(src, 0, cy, cw, ch, 0, 0, t45.width, t45.height);
}

function setView(view) {
  currentView = view;
  for (const b of viewTabs) b.classList.toggle("active", b.dataset.view === view);
  stageFrame.style.display = view === "portada" ? "none" : "";
  reelChrome.hidden = view !== "reel" || !state.igSim;
  portadaView.classList.toggle("on", view === "portada");
  clearInterval(portadaTimer);
  portadaTimer = null;
  if (view === "portada") {
    capturePortada();
    portadaTimer = setInterval(capturePortada, 700);
  }
}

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
  } catch {
    // Sin config remota, se usan defaults
  }
}

function renderBeats(beats) {
  listBox.replaceChildren();
  const count = $("#beatCount");
  if (count) count.textContent = String(beats.length);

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
  $("#durationLabel").textContent =
    state.config.duration === 0 ? "Completo" : formatDuration(state.config.duration);

  if (composer?.setConfig) {
    composer.setConfig(state.config);
    if (draw) drawCurrent();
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
    updateReelCaption();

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
  if (!state.beat) return;
  const dur = state.config.duration === 0 ? (state.beat.previewDurationSeconds || 25) : state.config.duration;
  composer.draw(Math.min(1.5, dur), {
    progress: 0,
    audioTime: 0,
    duration: dur,
    preview: true,
  });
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

async function recordRealtime() {
  setStatus("Grabando en tiempo real…", "rec");

  const result = await composer.record({
    onProgress: ({ t, duration, progress: ratio }) => {
      $("#recordBar").style.transform = `scaleX(${ratio})`;
      $("#recordLabel").textContent = `${formatDuration(t)} / ${formatDuration(duration)}`;
    },
  });

  await uploadRecording(result);
}

async function renderVideo() {
  if (state.busy) return;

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
            server: "Enviando a servidor…",
            fallback: "Modo fallback (solo video)…",
            done: "Completado",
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
    setStatus(`No se pudo renderizar: ${error.message}`, "error");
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

    if (!response.ok) {
      const payload = await response.json().catch(() => ({}));
      throw new Error(payload.error ?? "No se pudo guardar el PNG.");
    }

    const contentType = (response.headers.get("content-type") || "").toLowerCase();
    if (contentType.includes("application/json")) {
      const payload = await response.json();
      showResult(payload);
    } else {
      // El server devuelve el PNG directo (descarga). Armamos el resultado local.
      const outBlob = await response.blob();
      const filename =
        parseFilename(response.headers.get("content-disposition")) ||
        `${state.beat.slug}-${used.replace(":", "x")}.png`;
      const url = URL.createObjectURL(outBlob);
      showResult({
        url,
        filename,
        format: "png",
        size: outBlob.size,
        file: filename,
        downloadName: filename,
      });
      // Disparar descarga automática
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    }

    setStatus(
      used === "4:5" ? "Portada 4:5 exportada." : "Frame exportado.",
      "ok",
    );
  } catch (error) {
    setStatus(error.message, "error");
  }
}

function parseFilename(disposition) {
  if (!disposition) return "";
  const m = /filename\*?=(?:UTF-8''|"?)([^";]+)/i.exec(disposition);
  if (!m) return "";
  try { return decodeURIComponent(m[1].replace(/"$/, "")); } catch { return m[1].replace(/"$/, ""); }
}

function showResult(payload) {
  const format = String(payload.format || "png").toUpperCase();
  const link = document.createElement("a");
  link.href = payload.url;
  link.download = payload.downloadName || payload.filename || "export.png";
  link.className = "download";
  link.textContent = `Descargar ${format}`;

  const title = document.createElement("p");
  title.className = "result-title";
  const label = format === "PNG" ? "Imagen lista" : "Video listo";
  title.textContent = `${label} · ${formatBytes(payload.size || 0)}`;

  const path = document.createElement("code");
  path.textContent = payload.file || payload.filename || "";

  resultBox.replaceChildren(title, link, path);
  resultBox.hidden = false;
}

function bindEvents() {
  // Initialize module-level DOM references
  viewTabs = document.querySelectorAll(".view-tab");
  stageFrame = $("#stageFrame");
  reelChrome = $("#reelChrome");
  portadaView = $("#portadaView");
  portadaTimer = null;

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
  // Previsualizar en Simulador: renderiza el REEL REAL y lo abre en vista móvil.
  // (Antes mandaba solo la portada y el simulador inventaba una publicación falsa.)
  let simCache = { sig: "", url: "" };
  $("#simulatorBtn").addEventListener("click", async () => {
    const comp = $("#composer");
    if (!comp || !state.beat) {
      setStatus("Elegí un beat antes de previsualizar en el simulador.", "error");
      return;
    }
    if (state.busy) return;
    const beat = state.beat;
    const caption =
      $("#rcCaption")?.textContent?.trim() || beat.title || "Nuevo contenido de El Búnker";
    const pauseOff = comp.getPauseOffset ? comp.getPauseOffset() : { dx: 0, dy: 0 };
    const sig = JSON.stringify({
      slug: beat.slug,
      cfg: comp.getConfig ? comp.getConfig() : state.config,
      pauseOff,
    });
    // Abrimos la pestaña ya mismo: tras un await el navegador la bloquearía.
    const win = window.open("about:blank", "_blank");
    const openReel = (url) => {
      const params = new URLSearchParams({
        mode: "reel",
        video: url,
        caption,
        title: beat.title || "",
      });
      const target = `/simulador/?${params.toString()}`;
      if (win && !win.closed) win.location.href = target;
      else window.open(target, "_blank");
    };
    if (simCache.sig === sig && simCache.url) {
      openReel(simCache.url);
      return;
    }
    const btn = $("#simulatorBtn");
    const prevLabel = btn.textContent;
    btn.disabled = true;
    state.busy = true;
    try {
      if (comp.playing) comp.stop();
      btn.textContent = "Renderizando reel…";
      setStatus("Renderizando el reel para el simulador…", "rec");
      let url = "";
      if (window.VideoEncoder && window.VideoFrame) {
        const payload = await comp.renderOffline({
          onProgress: ({ phase, frame, frames }) => {
            const labels = {
              encode: `Frame ${frame ?? 0} / ${frames ?? 0}`,
              audio: "Armando audio…",
              server: "Muxando video y audio…",
              done: "Listo",
            };
            setStatus(`Renderizando reel… ${labels[phase] || ""}`.trim(), "rec");
          },
        });
        url = payload?.url || "";
      } else {
        // Sin WebCodecs: grabación en tiempo real (WebM) como respaldo para la vista previa
        const result = await comp.record({});
        url = URL.createObjectURL(result.blob);
      }
      if (!url) throw new Error("No se pudo generar el reel.");
      simCache = { sig, url };
      setStatus("Reel listo en el simulador móvil.", "ok");
      openReel(url);
    } catch (error) {
      if (win && !win.closed) win.close();
      setStatus(`No se pudo abrir el reel en el simulador: ${error.message}`, "error");
    } finally {
      state.busy = false;
      btn.disabled = false;
      btn.textContent = prevLabel;
    }
  });

  // El control de velocidad "2x" + "MANTENER" vive EN EL CANVAS
  // (ig-beat-video.js :: _drawActionColumn) y se dispara desde el hit-test
  // del canvas, así que no hay ningún #rcSpeed en el overlay HTML.

  for (const b of viewTabs) b.addEventListener("click", () => setView(b.dataset.view));
  updateReelCaption();

  for (const id of [
    "aspectInput",
    "durationInput",
    "bpmInput",
    "brandInput",
    "handleInput",
    "webInput",
    "titleInput",
  ]) {
    $(`#${id}`).addEventListener("input", () => applyConfig());
  }

  for (const id of [
    "visualizerInput",
    "grainInput",
    "safeInput",
    "monitorInput",
    "fadeInput",
    "mercadoPagoInput",
    "igSimInput",
  ]) {
    $(`#${id}`).addEventListener("change", () => applyConfig());
  }
  $("#igSimInput").addEventListener("change", () => {
    state.igSim = $("#igSimInput").checked;
    setView(currentView);
  });

  $("#offsetInput").addEventListener("input", () => applyConfig());
  $("#offsetInput").addEventListener("change", () => applyConfig());

  for (const chip of document.querySelectorAll("[data-offset]")) {
    chip.addEventListener("click", () => {
      $("#offsetInput").value = chip.dataset.offset;
      applyConfig();
    });
  }

  // --- Ajuste de posición del botón pausa (calce con el play nativo de IG) ---
  const pauseDx = $("#pauseDxInput");
  const pauseDy = $("#pauseDyInput");
  const pauseAdjustBtn = $("#pauseAdjustBtn");
  const pauseLockBtn = $("#pauseLockBtn");
  const pauseResetBtn = $("#pauseResetBtn");
  const pauseState = $("#pauseState");
  let pauseAdjustOn = false;

  function syncPauseUI() {
    if (!composer?.getPauseOffset) return;
    const off = composer.getPauseOffset();
    const locked = composer.isPauseLocked();
    if (document.activeElement !== pauseDx) pauseDx.value = off.dx;
    if (document.activeElement !== pauseDy) pauseDy.value = off.dy;
    pauseDx.disabled = locked;
    pauseDy.disabled = locked;
    pauseAdjustBtn.disabled = locked;
    pauseResetBtn.disabled = locked;
    pauseAdjustBtn.classList.toggle("on", pauseAdjustOn && !locked);
    pauseAdjustBtn.textContent = pauseAdjustOn && !locked ? "Moviendo… (tocá para salir)" : "Mover en preview";
    pauseLockBtn.classList.toggle("locked", locked);
    pauseLockBtn.textContent = locked ? "Bloqueado" : "Bloquear";
    pauseState.textContent = locked
      ? "Posición guardada y bloqueada (no se mueve más)."
      : "Arrastrá el círculo de pausa en el preview o ajustá X/Y. Se guarda solo.";
  }

  function onPauseInput() {
    if (!composer || composer.isPauseLocked()) return;
    const dx = Number(pauseDx.value) || 0;
    const dy = Number(pauseDy.value) || 0;
    composer.setPauseOffset(dx, dy);
  }
  pauseDx.addEventListener("input", onPauseInput);
  pauseDy.addEventListener("input", onPauseInput);
  pauseAdjustBtn.addEventListener("click", () => {
    if (!composer || composer.isPauseLocked()) return;
    pauseAdjustOn = !pauseAdjustOn;
    composer.setPauseAdjust(pauseAdjustOn);
    syncPauseUI();
  });
  pauseLockBtn.addEventListener("click", () => {
    if (!composer) return;
    if (composer.isPauseLocked()) {
      composer.setPauseLocked(false);
    } else {
      pauseAdjustOn = false;
      composer.setPauseAdjust(false);
      composer.setPauseLocked(true);
    }
    syncPauseUI();
  });
  pauseResetBtn.addEventListener("click", () => {
    if (!composer || composer.isPauseLocked()) return;
    composer.resetPauseOffset();
    syncPauseUI();
  });
  composer.addEventListener("bunker-pause-change", () => syncPauseUI());
  $("#aspectInput").addEventListener("change", () => syncPauseUI());
  syncPauseUI();
}

async function init() {
  await customElements.whenDefined("ig-beat-video");
  bindEvents();
  applyConfig({ draw: false });
  loadConfig().then(() => applyConfig({ draw: false }));
  loadBeats();
  window.addEventListener("beforeunload", (event) => {
    if (composer.playing) {
      event.preventDefault();
      event.returnValue = "";
    }
  });
}

init();