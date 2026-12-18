import { CAROUSEL_STYLES, DEFAULT_CAROUSEL, FLOW_PALETTES, makeSlide } from './ig-carousel.defaults.js';

const W = 1080;
const BASE_H = 1350;
const SAFE_TOP = (BASE_H - W) / 2;
const SAFE_BOTTOM = BASE_H - SAFE_TOP;
const FONT = '"Segoe UI", Inter, system-ui, -apple-system, sans-serif';
const BRAND_FONT = 'Vertigo FLF';
const BRAND_FONT_URL = new URL('./fonts/VertigoFLF-Bold.woff2', import.meta.url).href;
const HANDLE_FONT = 'East Hallow';
const HANDLE_FONT_URL = new URL('./fonts/easthallow.woff', import.meta.url).href;

const CSS = `
:host { display:block; color-scheme:dark; font-family:"Segoe UI",Inter,system-ui,sans-serif;
  --bg:#0a0a0a; --panel:#111; --panel2:#181818; --line:#2b2b2b; --txt:#f5f5f5; --muted:#9b9b9b; --accent:#fff; --ink:#000; }
* { box-sizing:border-box; }
.wrap { display:grid; grid-template-columns:minmax(330px,420px) minmax(0,1fr); gap:20px; background:var(--bg);
  border:1px solid var(--line); border-radius:18px; padding:18px; }
.panel { min-width:0; }
.head { display:flex; align-items:center; justify-content:space-between; gap:10px; margin-bottom:12px; }
.head h2 { font-size:15px; letter-spacing:.04em; margin:0; }
.badge { font-size:10px; color:var(--accent); border:1px solid var(--line); border-radius:999px; padding:5px 9px; white-space:nowrap; }
details.card { border:1px solid var(--line); border-radius:12px; background:var(--panel); margin-bottom:10px; overflow:hidden; }
details.card > summary { cursor:pointer; list-style:none; padding:11px 13px; font-size:11px; font-weight:700;
  letter-spacing:.08em; text-transform:uppercase; display:flex; align-items:center; gap:8px; }
details.card > summary::-webkit-details-marker { display:none; }
details.card > summary::before { content:'+'; color:var(--accent); font-size:14px; }
details.card[open] > summary::before { content:'−'; }
.card-body { padding:2px 13px 13px; }
label.f { display:block; margin:9px 0 0; font-size:10px; color:var(--muted); letter-spacing:.05em; text-transform:uppercase; }
input[type=text], textarea, select { width:100%; margin-top:5px; background:var(--panel2); color:var(--txt);
  border:1px solid var(--line); border-radius:8px; padding:8px 9px; font:inherit; font-size:13px; outline:none; }
textarea { resize:vertical; min-height:56px; line-height:1.35; }
input[type=text]:focus, textarea:focus, select:focus { border-color:var(--accent); }
input[type=range] { width:100%; margin:7px 0 0; accent-color:var(--accent); }
input[type=file] { display:none; }
.row { display:flex; gap:7px; align-items:center; margin-top:9px; flex-wrap:wrap; }
.btn { border:1px solid var(--line); background:var(--panel2); color:var(--txt); border-radius:8px;
  padding:8px 10px; font:inherit; font-size:11px; cursor:pointer; white-space:nowrap; }
.btn:hover { border-color:var(--accent); color:var(--accent); }
.btn.primary { background:var(--accent); color:var(--ink); border-color:var(--accent); font-weight:800; }
.btn.primary:hover { filter:brightness(1.08); color:var(--ink); }
/* Micro-interacción press con el easing del morph del calendario */
button, .btn { transition:transform .18s cubic-bezier(.2,.8,.2,1), background .18s, color .18s, border-color .18s, opacity .18s; }
button:active, .btn:active { transform:scale(.96); }
.btn.sm { padding:6px 8px; font-size:10px; }
.btn.on { border-color:var(--accent); color:var(--accent); }
.hint { font-size:10px; color:var(--muted); line-height:1.45; margin:8px 0 0; }
.status { min-height:15px; margin-top:9px; font-size:10px; color:var(--muted); }
.status.ok { color:var(--accent); }
.slide-card { border:1px solid var(--line); border-radius:10px; padding:9px; margin-top:9px; background:var(--panel2); }
.slide-card.active { border-color:var(--accent); }
.slide-head { display:flex; align-items:center; gap:6px; }
.slide-num { font-size:11px; font-weight:800; color:var(--accent); min-width:22px; }
.slide-head .grow { flex:1; }
.actions { position:sticky; bottom:0; z-index:4; background:var(--bg); padding:10px 0; border-top:1px solid var(--line); }
.stage { position:sticky; top:18px; align-self:start; display:flex; flex-direction:column; align-items:center; gap:12px; }
.frame { position:relative; width:min(100%,360px); aspect-ratio:4/5; border-radius:14px; overflow:hidden;
  border:1px solid var(--line); box-shadow:0 24px 70px rgba(0,0,0,.55); background:#000; }
canvas.preview { display:block; width:100%; height:100%; }
.thumbs { display:flex; gap:8px; flex-wrap:wrap; justify-content:center; max-width:520px; }
canvas.thumb { width:72px; height:90px; border-radius:6px; border:1px solid var(--line); cursor:pointer; background:#000; }
canvas.thumb.active { border-color:var(--accent); box-shadow:0 0 0 1px var(--accent); }
.compare { display:none; width:min(100%,360px); border:1px solid var(--line); border-radius:12px; padding:10px; background:var(--panel); }
.compare.on { display:block; }
.compare .cmp-head { display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:8px; }
.compare .cmp-head span { font-size:10px; color:var(--muted); letter-spacing:.04em; }
.compare .pair { position:relative; display:flex; border-radius:8px; overflow:hidden; background:#000; }
.compare .pair canvas { display:block; width:50%; height:auto; }
.compare .seam { position:absolute; left:50%; top:0; bottom:0; width:2px; margin-left:-1px;
  background:var(--accent); box-shadow:0 0 12px var(--accent); animation:seamPulse 1.6s ease-in-out infinite; }
.compare .hint { margin-top:8px; }
.compare.anim .pair { animation:pairIn .55s cubic-bezier(.2,.8,.2,1); }
@keyframes seamPulse { 0%,100% { opacity:.25; transform:translateX(-4px); } 50% { opacity:1; transform:translateX(4px); } }
@keyframes pairIn { from { opacity:0; transform:translateY(12px) scale(.98); } to { opacity:1; transform:none; } }
@media (max-width:900px) { .wrap { grid-template-columns:1fr; } .stage { position:static; order:-1; } .frame { width:min(100%,300px); } }
@media (max-width:700px) {
  .wrap { padding:12px; gap:14px; border-radius:12px; }
  input[type=text], textarea, select, .btn { font-size:16px; }
  .btn { padding:11px 12px; }
  .frame { width:min(100%,270px); }
}
`;

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function rgba(hex, alpha) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
function drawHandle(ctx, handle, x, y, size, align, color, weight = 700, prefix = '', suffix = '') {
  const text = String(handle || '');
  const hasAt = text.startsWith('@');
  const rest = hasAt ? text.slice(1) : text;
  const base = `${weight} ${size}px ${FONT}`;
  const atFont = `400 ${size * 1.12}px "${HANDLE_FONT}", ${FONT}`;
  ctx.save();
  ctx.font = `500 ${size}px ${FONT}`;
  const preW = prefix ? ctx.measureText(prefix).width : 0;
  const sufW = suffix ? ctx.measureText(suffix).width : 0;
  ctx.font = atFont;
  const atW = hasAt ? ctx.measureText('@').width : 0;
  ctx.font = base;
  const restW = ctx.measureText(rest).width;
  const total = preW + atW + restW + sufW;
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x;
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = color;
  if (prefix) { ctx.font = `500 ${size}px ${FONT}`; ctx.fillText(prefix, cx, y); cx += preW; }
  if (hasAt) { ctx.font = atFont; ctx.fillText('@', cx, y); cx += atW; }
  ctx.font = base;
  if (rest) ctx.fillText(rest, cx, y);
  cx += restW;
  if (suffix) { ctx.font = `500 ${size}px ${FONT}`; ctx.fillText(suffix, cx, y); }
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
function wrapText(ctx, text, maxWidth) {
  const out = [];
  for (const raw of String(text ?? '').split('\n')) {
    const words = raw.trim().split(/\s+/).filter(Boolean);
    if (!words.length) { out.push(''); continue; }
    let line = '';
    for (const word of words) {
      const test = line ? line + ' ' + word : word;
      if (ctx.measureText(test).width <= maxWidth || !line) line = test;
      else { out.push(line); line = word; }
    }
    out.push(line);
  }
  return out;
}
function fitText(ctx, text, maxWidth, maxLines, size, minSize, weight) {
  let s = size;
  while (s > minSize) {
    ctx.font = `${weight} ${s}px ${FONT}`;
    const lines = wrapText(ctx, text, maxWidth);
    if (lines.length <= maxLines && lines.every(l => ctx.measureText(l).width <= maxWidth)) return { size: s, lines };
    s -= 2;
  }
  ctx.font = `${weight} ${minSize}px ${FONT}`;
  return { size: minSize, lines: wrapText(ctx, text, maxWidth).slice(0, maxLines) };
}
function drawLines(ctx, lines, x, y, lineHeight, align = 'left') {
  ctx.textAlign = align; ctx.textBaseline = 'alphabetic';
  lines.forEach((line, i) => ctx.fillText(line, x, y + i * lineHeight));
}
function loadImage(src, useCors = true) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo cargar la imagen'));
    if (useCors && /^https?:\/\//i.test(src)) img.crossOrigin = 'anonymous';
    img.src = src;
  });
}

export class IgCarouselComposer extends HTMLElement {
  static get observedAttributes() { return ['brand', 'footer', 'web', 'theme']; }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.state = { ...DEFAULT_CAROUSEL, slides: DEFAULT_CAROUSEL.slides.map(s => ({ ...s })), active: 0 };
    this._images = [];
    this._images2 = [];
    this._grain = null;
    this._timer = null;
    this._loadToken = 0;
    this._build();
  }

  connectedCallback() {
    for (const name of IgCarouselComposer.observedAttributes) {
      if (this.hasAttribute(name)) this.state[name] = this.getAttribute(name);
    }
    this._applyThemeUI();
    this._renderSlidesUI();
    this._syncInputs();
    this._loadBrandFont();
    this._loadAllImages();
  }

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this.isConnected) return;
    this.state[name] = newValue;
    this._syncInputs();
    this._render();
  }

  async _loadBrandFont() {
    if (![...document.fonts].some(f => f.family === BRAND_FONT)) {
      document.fonts.add(new FontFace(BRAND_FONT, `url("${BRAND_FONT_URL}")`, { weight: '700' }));
    }
    if (![...document.fonts].some(f => f.family === HANDLE_FONT)) {
      document.fonts.add(new FontFace(HANDLE_FONT, `url("${HANDLE_FONT_URL}")`, { weight: '400' }));
    }
    try {
      await Promise.all([
        document.fonts.load(`700 100px "${BRAND_FONT}"`),
        document.fonts.load(`400 100px "${HANDLE_FONT}"`),
      ]);
      this._render();
    } catch { /* fallback */ }
  }

  /* API pública ------------------------------------------------------- */
  getConfig() {
    return { ...this.state, slides: this.state.slides.map(s => ({ ...s })) };
  }
  setConfig(patch = {}) {
    Object.assign(this.state, patch);
    if (patch.slides) this.state.slides = patch.slides.map((s, i) => makeSlide({ splitFlip: i % 2 === 1, ...s }));
    this.state.active = clamp(this.state.active || 0, 0, this.state.slides.length - 1);
    this._renderSlidesUI();
    this._syncInputs();
    this._loadAllImages();
    this._emit();
  }
  selectSlide(i) {
    if (i < 0 || i >= this.state.slides.length) return;
    this.state.active = i;
    this._renderSlidesUI();
    this._syncInputs();
    this._render();
    this._emit();
  }
  addSlide() {
    const index = this.state.slides.length;
    this.state.slides.push(makeSlide({ style: 'split', splitFlip: index % 2 === 1 }));
    this.state.active = this.state.slides.length - 1;
    this._images.push(null);
    this._images2.push(null);
    this._renderSlidesUI(); this._syncInputs(); this._render(); this._emit();
  }
  removeSlide(i) {
    if (this.state.slides.length <= 1) return;
    this.state.slides.splice(i, 1);
    this._images.splice(i, 1);
    this._images2.splice(i, 1);
    this.state.active = clamp(this.state.active, 0, this.state.slides.length - 1);
    this._renderSlidesUI(); this._syncInputs(); this._loadAllImages(); this._emit();
  }
  moveSlide(i, dir) {
    const j = i + dir;
    if (j < 0 || j >= this.state.slides.length) return;
    [this.state.slides[i], this.state.slides[j]] = [this.state.slides[j], this.state.slides[i]];
    [this._images[i], this._images[j]] = [this._images[j], this._images[i]];
    [this._images2[i], this._images2[j]] = [this._images2[j], this._images2[i]];
    this.state.active = j;
    this._renderSlidesUI(); this._syncInputs(); this._render(); this._emit();
  }
  async exportPNG(index = this.state.active) {
    await document.fonts.ready;
    const slide = this.state.slides[index];
    if (!slide) return null;
    const c = document.createElement('canvas'); c.width = W; c.height = BASE_H;
    this._drawSlide(c.getContext('2d'), slide, BASE_H, {
      index, state: this.state, images: this._images, images2: this._images2, grain: this.state.grain, guides: false,
    });
    if (this._images[index]?.tainted || this._images2[index]?.tainted) {
      this._status('Esa imagen no permite exportar (CORS). Subí el archivo en vez de usar la URL.', 'err');
      return null;
    }
    const blob = await new Promise(res => c.toBlob(res, 'image/png'));
    const filename = `ig-carousel-${String(index + 1).padStart(2, '0')}.png`;
    this._download(blob, filename);
    this._status(`PNG guardado: ${filename}`, 'ok');
    this.dispatchEvent(new CustomEvent('carousel:export', { detail: { filename, index }, bubbles: true, composed: true }));
    return filename;
  }
  async exportAll() {
    await document.fonts.ready;
    let saved = 0;
    for (let i = 0; i < this.state.slides.length; i++) {
      if (this._images[i]?.tainted || this._images2[i]?.tainted) continue;
      const c = document.createElement('canvas'); c.width = W; c.height = BASE_H;
      this._drawSlide(c.getContext('2d'), this.state.slides[i], BASE_H,
        { index: i, state: this.state, images: this._images, images2: this._images2, grain: this.state.grain, guides: false });
      const blob = await new Promise(res => c.toBlob(res, 'image/png'));
      const filename = `ig-carousel-${String(i + 1).padStart(2, '0')}.png`;
      this._download(blob, filename);
      saved++;
      await new Promise(r => setTimeout(r, 260));
    }
    this._status(`${saved} PNG guardados`, 'ok');
  }
  _download(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }
  _emit() {
    this.dispatchEvent(new CustomEvent('carousel:change', { detail: this.getConfig(), bubbles: true, composed: true }));
  }

  /* Construcción ------------------------------------------------------ */
  _build() {
    this.shadowRoot.innerHTML = `
<style>${CSS}</style>
<div class="wrap">
  <div class="panel">
    <div class="head"><h2>CAROUSEL COMPOSER</h2><span class="badge">IG · 4:5 · SAFE SQUARE</span></div>

    <details class="card" open><summary>Slides</summary><div class="card-body">
      <div id="slidesList"></div>
      <div class="row"><button class="btn sm" data-action="add-slide">+ Agregar slide</button></div>
    </div></details>

    <details class="card"><summary>Imágenes de la slide activa</summary><div class="card-body">
      <div class="row"><button class="btn sm" data-action="pick-image">Subir imagen</button><button class="btn sm" data-action="clear-image">Quitar</button></div>
      <label class="f">Imagen 2 (Split)<input type="text" data-active-text="image2" placeholder="https://... o subir archivo"></label>
      <div class="row"><button class="btn sm" data-action="pick-image2">Subir imagen 2</button><button class="btn sm" data-action="clear-image2">Quitar 2</button></div>
      <p class="hint" id="image2Hint">En Split se usa en el lado visible. Si no la cargás, usa la imagen principal.</p>
      <label class="f">Oscurecimiento <span id="overlayVal"></span><input type="range" data-key="overlay" min="0" max="100"></label>
      <div class="row">
        <label class="f" style="flex:1;margin-top:4px">Foco X<input type="range" data-active-key="focusX" min="0" max="100"></label>
        <label class="f" style="flex:1;margin-top:4px">Foco Y<input type="range" data-active-key="focusY" min="0" max="100"></label>
      </div>
      <label class="f">Zoom <span id="zoomVal"></span><input type="range" data-active-key="zoom" min="100" max="250"></label>
      <p class="hint">Arrastrá el preview para recolocar la imagen.</p>
    </div></details>

    <details class="card"><summary>Marca y estilo</summary><div class="card-body">
      <label class="f">Marca<input type="text" data-key="brand"></label>
      <label class="f">Web<input type="text" data-key="web"></label>
      <label class="f">Handle<input type="text" data-key="footer"></label>
      <label class="f">Tema<select data-key="theme"><option value="dark">Oscuro</option><option value="light">Claro</option></select></label>
      <div class="row">
        <label class="f"><input type="checkbox" data-key="flow"> Continuidad</label>
        <label class="f"><input type="checkbox" data-key="grain"> Grano</label>
        <label class="f"><input type="checkbox" data-key="imageBW"> Imagen B&W</label>
        <label class="f"><input type="checkbox" data-key="guides"> Ver miniatura</label>
      </div>
      <p class="hint">Con Continuidad, el color con el que cierra un slide es el que abre el siguiente.</p>
    </div></details>

    <div class="row actions">
      <button class="btn primary" data-action="download-one">Descargar slide</button>
      <button class="btn" data-action="download-all">Descargar todas</button>
      <button class="btn sm" data-action="copy-config">Copiar config</button>
      <button class="btn sm" data-action="reset">Reset</button>
    </div>
    <div class="status" id="status"></div>
  </div>

  <div class="stage">
    <div class="frame" id="frame"><canvas class="preview" id="canvas" width="${W}" height="${BASE_H}"></canvas></div>
    <div class="row"><button class="btn sm" id="compareBtn" data-action="toggle-compare">Ver continuidad</button></div>
    <div class="compare" id="compare">
      <div class="cmp-head"><span id="cmpLabel"></span><button class="btn sm" data-action="toggle-compare">Cerrar</button></div>
      <div class="pair">
        <canvas id="cmpA" width="${W}" height="${BASE_H}"></canvas>
        <canvas id="cmpB" width="${W}" height="${BASE_H}"></canvas>
        <span class="seam"></span>
      </div>
      <p class="hint">La línea marca la costura: el color de salida de un slide debe ser el de entrada del siguiente.</p>
    </div>
    <div class="thumbs" id="thumbs"></div>
    <p class="hint">La guía muestra el cuadrado central que se ve en la miniatura del perfil.</p>
  </div>
</div>`;

    this.refs = {
      canvas: this.shadowRoot.querySelector('#canvas'),
      frame: this.shadowRoot.querySelector('#frame'),
      slidesList: this.shadowRoot.querySelector('#slidesList'),
      thumbs: this.shadowRoot.querySelector('#thumbs'),
      status: this.shadowRoot.querySelector('#status'),
      overlayVal: this.shadowRoot.querySelector('#overlayVal'),
      zoomVal: this.shadowRoot.querySelector('#zoomVal'),
      image2Text: this.shadowRoot.querySelector('[data-active-text="image2"]'),
      image2Hint: this.shadowRoot.querySelector('#image2Hint'),
      compare: this.shadowRoot.querySelector('#compare'),
      compareBtn: this.shadowRoot.querySelector('#compareBtn'),
      cmpA: this.shadowRoot.querySelector('#cmpA'),
      cmpB: this.shadowRoot.querySelector('#cmpB'),
      cmpLabel: this.shadowRoot.querySelector('#cmpLabel'),
      file: null,
      file2: null,
    };

    this.shadowRoot.addEventListener('input', e => this._onInput(e));
    this.shadowRoot.addEventListener('change', e => this._onInput(e));
    this.shadowRoot.addEventListener('click', e => this._onClick(e));

    let drag = null;
    this.refs.frame.addEventListener('pointerdown', e => {
      drag = { x: e.clientX, y: e.clientY, fx: this._active().focusX, fy: this._active().focusY };
      try { this.refs.frame.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    this.refs.frame.addEventListener('pointermove', e => {
      if (!drag) return;
      const r = this.refs.frame.getBoundingClientRect();
      this._active().focusX = clamp(drag.fx - (e.clientX - drag.x) / r.width * 100, 0, 100);
      this._active().focusY = clamp(drag.fy - (e.clientY - drag.y) / r.height * 100, 0, 100);
      this._syncActiveInputs();
      this._render();
    });
    const end = e => {
      if (!drag) return;
      drag = null;
      try { this.refs.frame.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      this._emit();
    };
    this.refs.frame.addEventListener('pointerup', end);
    this.refs.frame.addEventListener('pointercancel', end);
  }

  _active() { return this.state.slides[this.state.active]; }

  _styleOptions(selected) {
    return CAROUSEL_STYLES.map(s => `<option value="${s.value}"${s.value === selected ? ' selected' : ''}>${s.label}</option>`).join('');
  }

  _renderSlidesUI() {
    this.refs.slidesList.innerHTML = this.state.slides.map((slide, i) => `
      <div class="slide-card ${i === this.state.active ? 'active' : ''}" data-slide-card="${i}">
        <div class="slide-head">
          <span class="slide-num">${String(i + 1).padStart(2, '0')}</span>
          <button class="btn sm ${i === this.state.active ? 'on' : ''}" data-slide-action="select" data-index="${i}">${i === this.state.active ? 'Activa' : 'Ver'}</button>
          <span class="grow"></span>
          <button class="btn sm" data-slide-action="up" data-index="${i}" ${i === 0 ? 'disabled' : ''}>↑</button>
          <button class="btn sm" data-slide-action="down" data-index="${i}" ${i === this.state.slides.length - 1 ? 'disabled' : ''}>↓</button>
          <button class="btn sm" data-slide-action="remove" data-index="${i}" ${this.state.slides.length === 1 ? 'disabled' : ''}>✕</button>
        </div>
        <label class="f">Estilo<select data-slide-key="style" data-index="${i}">${this._styleOptions(slide.style)}</select></label>
        <label class="f" style="margin-top:7px;display:flex;align-items:center;gap:7px"><input type="checkbox" data-slide-key="splitFlip" data-index="${i}" ${slide.splitFlip ? 'checked' : ''}> Split invertido</label>
        <label class="f">Título<textarea data-slide-key="title" data-index="${i}" rows="2">${this._esc(slide.title)}</textarea></label>
        <label class="f">Descripción<input type="text" data-slide-key="description" data-index="${i}" value="${this._esc(slide.description)}"></label>
        <label class="f">Imagen (URL)<input type="text" data-slide-key="image" data-index="${i}" value="${this._esc(slide.image.startsWith('data:') ? '' : slide.image)}" placeholder="https://... o subir archivo"></label>
        <label class="f">Imagen 2 (Split)<input type="text" data-slide-key="image2" data-index="${i}" value="${this._esc((slide.image2 || '').startsWith('data:') ? '' : (slide.image2 || ''))}" placeholder="Solo Split"></label>
      </div>`).join('');
  }
  _esc(v) { return String(v ?? '').replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;'); }

  _syncInputs() {
    const s = this.state;
    for (const el of this.shadowRoot.querySelectorAll('[data-key]')) {
      const v = s[el.dataset.key];
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v ?? '';
    }
    const active = this._active();
    const image2 = active.image2 || '';
    this.refs.image2Text.value = image2.startsWith('data:') ? '' : image2;
    this.refs.image2Hint.textContent = active.style === 'split' && !image2
      ? 'Cargá la imagen 2: se usa en el lado visible del Split.'
      : 'En Split se usa en el lado visible. Si no la cargás, usa la imagen principal.';
    this.refs.overlayVal.textContent = s.overlay + '%';
    this.refs.zoomVal.textContent = active.zoom + '%';
    this.refs.compare.classList.toggle('on', !!s.compare);
    this.refs.compareBtn.classList.toggle('on', !!s.compare);
    this.refs.compareBtn.textContent = s.compare ? 'Ocultar comparación' : 'Ver continuidad';
    if (s.compare) this._renderCompare();
    this._syncActiveInputs();
    this._applyThemeUI();
    this._renderThumbs();
  }
  _syncActiveInputs() {
    for (const el of this.shadowRoot.querySelectorAll('[data-active-key]')) {
      el.value = this._active()[el.dataset.activeKey];
    }
    this.refs.zoomVal.textContent = this._active().zoom + '%';
  }
  _applyThemeUI() {
    const dark = this.state.theme !== 'light';
    this.style.setProperty('--accent', dark ? '#ffffff' : '#000000');
    this.style.setProperty('--ink', dark ? '#000000' : '#ffffff');
  }

  _onInput(e) {
    const t = e.target;
    if (t.dataset.slideKey) {
      const i = Number(t.dataset.index);
      const key = t.dataset.slideKey;
      const value = t.type === 'checkbox' ? t.checked : t.value;
      this.state.slides[i][key] = value;
      if (key === 'image' || key === 'image2') {
        this._loadImage(i, String(value).trim(), this._loadToken, key === 'image2' ? 'secondary' : 'primary');
      } else {
        if (key === 'style' || key === 'splitFlip') this._syncInputs();
        this._render(); this._emit();
      }
      return;
    }
    if (t.dataset.activeText) {
      const key = t.dataset.activeText;
      this._active()[key] = t.value;
      this._loadImage(this.state.active, t.value.trim(), this._loadToken, key === 'image2' ? 'secondary' : 'primary');
      return;
    }
    if (t.dataset.activeKey) {
      this._active()[t.dataset.activeKey] = Number(t.value);
      this.refs.zoomVal.textContent = this._active().zoom + '%';
      this._render();
      clearTimeout(this._timer);
      this._timer = setTimeout(() => this._emit(), 80);
      return;
    }
    const key = t.dataset.key;
    if (!key) return;
    let value = t.type === 'checkbox' ? t.checked : t.value;
    if (t.type === 'range') value = Number(value);
    this.state[key] = value;
    if (key === 'overlay') this.refs.overlayVal.textContent = value + '%';
    if (key === 'theme') this._applyThemeUI();
    clearTimeout(this._timer);
    this._timer = setTimeout(() => { this._render(); this._emit(); }, 50);
  }

  async _onClick(e) {
    const btn = e.target.closest('[data-action],[data-slide-action]');
    if (!btn) return;
    const i = Number(btn.dataset.index);
    const sa = btn.dataset.slideAction;
    if (sa === 'select') return this.selectSlide(i);
    if (sa === 'up') return this.moveSlide(i, -1);
    if (sa === 'down') return this.moveSlide(i, 1);
    if (sa === 'remove') return this.removeSlide(i);

    const action = btn.dataset.action;
    if (action === 'add-slide') return this.addSlide();
    if (action === 'toggle-compare') {
      this.state.compare = !this.state.compare;
      this.refs.compare.classList.toggle('on', !!this.state.compare);
      this.refs.compareBtn.classList.toggle('on', !!this.state.compare);
      this.refs.compareBtn.textContent = this.state.compare ? 'Ocultar comparación' : 'Ver continuidad';
      if (this.state.compare) this._renderCompare();
      this._emit();
      return;
    }
    if (action === 'download-one') return this.exportPNG();
    if (action === 'download-all') return this.exportAll();
    if (action === 'clear-image' || action === 'clear-image2') {
      const secondary = action === 'clear-image2';
      const key = secondary ? 'image2' : 'image';
      (secondary ? this._images2 : this._images)[this.state.active] = null;
      this._active()[key] = '';
      this._renderSlidesUI(); this._syncInputs(); this._render(); this._emit();
      return;
    }
    if (action === 'pick-image' || action === 'pick-image2') {
      return this._pickImage(action === 'pick-image2' ? 'secondary' : 'primary');
    }
    if (action === 'copy-config') {
      try { await navigator.clipboard.writeText(JSON.stringify(this.getConfig(), null, 2)); this._status('Config copiada', 'ok'); }
      catch { this._status('No se pudo copiar', 'err'); }
      return;
    }
    if (action === 'reset') {
      this.setConfig({ ...DEFAULT_CAROUSEL, slides: DEFAULT_CAROUSEL.slides.map(s => ({ ...s })), active: 0 });
      this._status('Valores restaurados', 'ok');
    }
  }

  _pickImage(slot = 'primary') {
    const secondary = slot === 'secondary';
    const refKey = secondary ? 'file2' : 'file';
    const id = secondary ? 'carouselFile2' : 'carouselFile';
    let input = this.refs[refKey];
    if (!input || !input.isConnected) {
      input = document.createElement('input');
      input.type = 'file'; input.accept = 'image/*'; input.id = id;
      this.shadowRoot.querySelector('.panel').appendChild(input);
      this.refs[refKey] = input;
      input.addEventListener('change', ev => {
        const file = ev.target.files?.[0];
        if (file) this._readFile(file, slot);
        ev.target.value = '';
      });
    }
    input.click();
  }

  _readFile(file, slot = 'primary') {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const key = slot === 'secondary' ? 'image2' : 'image';
      this._active()[key] = reader.result;
      this._loadImage(this.state.active, reader.result, this._loadToken, slot);
      this._renderSlidesUI();
      this._syncInputs();
    };
    reader.readAsDataURL(file);
  }

  async _loadAllImages() {
    const token = ++this._loadToken;
    await Promise.all(this.state.slides.map((slide, i) => Promise.all([
      this._loadImage(i, slide.image, token, 'primary'),
      this._loadImage(i, slide.image2, token, 'secondary'),
    ])));
    if (token === this._loadToken) this._render();
  }
  async _loadImage(i, src, token = this._loadToken, slot = 'primary') {
    const bucket = slot === 'secondary' ? this._images2 : this._images;
    const okLabel = slot === 'secondary' ? 'Imagen 2 lista' : 'Imagen lista';
    if (!src) { bucket[i] = null; this._render(); return; }
    if (bucket[i]?.src === src) return;
    try {
      bucket[i] = { img: await loadImage(src), tainted: false, src };
      this._status(okLabel, 'ok');
    } catch {
      try {
        bucket[i] = { img: await loadImage(src, false), tainted: true, src };
        this._status('Preview sin CORS: no se podrá exportar esa slide', 'err');
      } catch {
        bucket[i] = null;
        this._status('No se pudo cargar la imagen', 'err');
      }
    }
    if (token === this._loadToken) this._render();
  }

  _status(msg, type = '') {
    this.refs.status.textContent = msg;
    this.refs.status.className = 'status ' + type;
    clearTimeout(this._statusTimer);
    this._statusTimer = setTimeout(() => { this.refs.status.textContent = ''; this.refs.status.className = 'status'; }, 5000);
  }

  _grainPattern(ctx) {
    if (!this._grain) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d'); const d = g.createImageData(128, 128);
      for (let i = 0; i < d.data.length; i += 4) {
        const v = Math.random() * 255;
        d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 22;
      }
      g.putImageData(d, 0, 0); this._grain = c;
    }
    return ctx.createPattern(this._grain, 'repeat');
  }

  /* Render ------------------------------------------------------------ */
  _render() {
    const s = this.state;
    const ctx = this.refs.canvas.getContext('2d');
    this._drawSlide(ctx, this._active(), BASE_H, {
      index: s.active, state: s, images: this._images, images2: this._images2, grain: s.grain, guides: s.guides,
    });
    this._renderThumbs();
    if (s.compare) this._renderCompare();
  }

  _renderCompare() {
    if (!this.refs.cmpA || !this.state.compare) return;
    const n = this.state.slides.length;
    const next = n > 1 ? (this.state.active + 1) % n : this.state.active;
    const draw = (canvas, index) => {
      canvas.width = W; canvas.height = BASE_H;
      this._drawSlide(canvas.getContext('2d'), this.state.slides[index], BASE_H, {
        index, state: this.state, images: this._images, images2: this._images2,
        grain: false, guides: false,
      });
    };
    draw(this.refs.cmpA, this.state.active);
    draw(this.refs.cmpB, next);
    this.refs.cmpLabel.textContent = `Slide ${this.state.active + 1} → ${next + 1} · costura`;
    this._replayCompare();
  }

  _replayCompare() {
    const cmp = this.refs.compare;
    if (!cmp) return;
    cmp.classList.remove('anim');
    void cmp.offsetWidth;
    cmp.classList.add('anim');
  }

  _renderThumbs() {
    if (!this.refs.thumbs) return;
    const H = 270, k = H / BASE_H, w = W * k;
    this.refs.thumbs.innerHTML = '';
    this.state.slides.forEach((slide, i) => {
      const c = document.createElement('canvas');
      c.className = 'thumb' + (i === this.state.active ? ' active' : '');
      c.width = Math.round(w); c.height = H;
      c.title = `Slide ${i + 1}`;
      c.addEventListener('click', () => this.selectSlide(i));
      this._drawSlide(c.getContext('2d'), slide, H, {
        index: i, state: this.state, images: this._images, images2: this._images2, grain: false, guides: false,
      });
      this.refs.thumbs.appendChild(c);
    });
  }

  _fade(ctx, x0, y0, x1, y1, from, to, a0 = 1, a1 = 1, hold = 0) {
    const g = ctx.createLinearGradient(x0, y0, x1, y1);
    g.addColorStop(0, rgba(from, a0));
    if (hold > 0) g.addColorStop(hold, rgba(from, a0));
    g.addColorStop(1, rgba(to, a1));
    return g;
  }

  _drawCover(ctx, img, w, h, fx, fy, zoom, dx = 0, dy = 0) {
    const ir = img.width / img.height, tr = w / h;
    let sw, sh, sx, sy;
    if (ir > tr) { sh = img.height / zoom; sw = sh * tr; sx = (img.width - sw) * fx; sy = (img.height - sh) * fy; }
    else { sw = img.width / zoom; sh = sw / tr; sx = (img.width - sw) * fx; sy = (img.height - sh) * fy; }
    ctx.drawImage(img, sx, sy, sw, sh, dx, dy, w, h);
  }

  _drawBrand(ctx, x, y, maxW, maxH, align, S, dark) {
    const s = this.state;
    const text = String(s.brand || '');
    let size = Math.min(maxH, maxW / 3.6);
    ctx.font = `700 ${size}px "${BRAND_FONT}", ${FONT}`;
    const measured = ctx.measureText(text).width;
    if (measured > maxW) size *= maxW / measured;
    ctx.font = `700 ${size}px "${BRAND_FONT}", ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = 'top';
    ctx.fillStyle = dark ? '#ffffff' : '#111110';
    ctx.fillText(text, x, y);
  }

  _drawSlide(ctx, slide, H, opts) {
    const s = opts.state || this.state;
    const k = H / BASE_H;
    const S = v => v * k;
    const w = W * k;
    const dark = s.theme !== 'light';
    const accent = dark ? '#ffffff' : '#111110';
    const txt = dark ? '#ffffff' : '#111110';
    const muted = dark ? 'rgba(255,255,255,.74)' : 'rgba(17,17,16,.68)';
    const flowOn = s.flow !== false;
    const palette = FLOW_PALETTES[dark ? 'dark' : 'light'];
    const pair = palette[(opts.index ?? 0) % palette.length];
    const c0 = flowOn ? pair[0] : (dark ? '#0a0a0a' : '#f4f1e9');
    const c1 = flowOn ? pair[1] : c0;
    const o = clamp(s.overlay / 100, 0, 1);
    const imgEntry = (opts.images || this._images)[opts.index];
    const img2Entry = (opts.images2 || this._images2)[opts.index];
    const style = slide.style || 'impacto';
    const isSplit = style === 'split';
    const flip = !!slide.splitFlip;
    const side = S(470);
    const boundary = flip ? w - side : side;
    const imageX = flip ? boundary : 0;
    const title = String(slide.title || '').toUpperCase();
    const desc = String(slide.description || '');

    ctx.clearRect(0, 0, w, H);
    ctx.fillStyle = this._fade(ctx, 0, 0, w, 0, c0, c1, 1, 1, .58);
    ctx.fillRect(0, 0, w, H);

    if (imgEntry?.img) {
      ctx.save();
      if (s.imageBW) ctx.filter = 'grayscale(1)';
      this._drawCover(ctx, imgEntry.img, w, H, slide.focusX / 100, slide.focusY / 100, slide.zoom / 100);
      ctx.restore();
    }

    if (isSplit && img2Entry?.img) {
      ctx.save();
      ctx.beginPath(); ctx.rect(imageX, 0, side, H); ctx.clip();
      if (s.imageBW) ctx.filter = 'grayscale(1)';
      this._drawCover(ctx, img2Entry.img, side, H, slide.focusX / 100, slide.focusY / 100, slide.zoom / 100, imageX, 0);
      ctx.restore();
    }

    ctx.fillStyle = this._fade(ctx, 0, 0, w, 0, c0, c1, o * .62, o * .62, .58);
    ctx.fillRect(0, 0, w, H);

    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, rgba(dark ? '#000000' : '#ffffff', o * .10));
    g.addColorStop(.5, rgba(dark ? '#000000' : '#ffffff', o * .03));
    g.addColorStop(1, rgba(dark ? '#000000' : '#ffffff', Math.min(.24, o * .18)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, H);

    if (isSplit && flowOn) {
      ctx.fillStyle = this._fade(ctx, 0, 0, w, 0, c0, c1, dark ? .08 : .06, dark ? .30 : .22, .58);
      ctx.fillRect(imageX, 0, side, H);
    }

    if (opts.grain !== false && s.grain) {
      ctx.save(); ctx.globalAlpha = .5; ctx.fillStyle = this._grainPattern(ctx); ctx.fillRect(0, 0, w, H); ctx.restore();
    }

    if (style === 'impacto') {
      if (!dark) {
        ctx.fillStyle = 'rgba(247,245,239,.86)';
        roundRect(ctx, S(80), S(360), w - S(160), S(720), S(22)); ctx.fill();
        ctx.strokeStyle = 'rgba(17,17,16,.16)'; ctx.lineWidth = Math.max(1, S(2)); ctx.stroke();
      }
      this._drawBrand(ctx, S(70), S(SAFE_TOP + 34), S(300), S(84), 'left', S, dark);
      ctx.font = `700 ${S(24)}px ${FONT}`; ctx.fillStyle = muted; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${String(opts.index + 1).padStart(2, '0')} / ${String(s.slides.length).padStart(2, '0')}`, w - S(70), S(SAFE_TOP + 60));
      const t = fitText(ctx, title, S(930), 4, S(102), S(56), 800);
      ctx.fillStyle = txt;
      if (dark) { ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = S(24); }
      drawLines(ctx, t.lines, w / 2, S(500), t.size * 1.08, 'center');
      ctx.shadowBlur = 0;
      const d = fitText(ctx, desc, S(820), 2, S(40), S(28), 400);
      ctx.fillStyle = muted; drawLines(ctx, d.lines, w / 2, S(870), d.size * 1.3, 'center');
      ctx.fillStyle = accent; roundRect(ctx, w / 2 - S(44), S(1020), S(88), S(6), 3); ctx.fill();
    }

    if (style === 'editorial') {
      const py = S(700);
      ctx.fillStyle = this._fade(ctx, 0, 0, w, 0, c0, c1, dark ? .94 : .98, dark ? .94 : .98, .58);
      ctx.fillRect(0, py, w, H - py);
      ctx.fillStyle = accent; ctx.fillRect(0, py, w, S(6));
      this._drawBrand(ctx, S(70), S(SAFE_TOP + 28), S(290), S(80), 'left', S, dark);
      ctx.font = `500 ${S(24)}px ${FONT}`; ctx.fillStyle = muted; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(s.web || '', w - S(70), S(SAFE_TOP + 55));
      ctx.fillStyle = accent; roundRect(ctx, S(70), py + S(46), S(58), S(7), 3); ctx.fill();
      const t = fitText(ctx, title, S(920), 2, S(72), S(42), 800);
      const titleY = py + S(150);
      ctx.fillStyle = txt; drawLines(ctx, t.lines, S(70), titleY, t.size * 1.1, 'left');
      const titleBottom = titleY + (t.lines.length - 1) * t.size * 1.1;
      const d = fitText(ctx, desc, S(900), 2, S(32), S(24), 400);
      const descY = Math.max(titleBottom + S(64), py + S(310));
      ctx.fillStyle = muted; drawLines(ctx, d.lines, S(70), descY, d.size * 1.3, 'left');
      drawHandle(ctx, s.footer || '', w - S(70), S(SAFE_BOTTOM - 26), S(22), 'right', accent, 700);
    }

    if (style === 'split') {
      const panelX = flip ? 0 : boundary;
      const textX = flip ? S(44) : boundary + S(44);
      const counterX = flip ? boundary - S(48) : w - S(48);

      ctx.fillStyle = this._fade(ctx, 0, 0, w, 0, c0, c1, dark ? .96 : .98, dark ? .96 : .98, .58);
      ctx.fillRect(panelX, 0, w - side, H);
      ctx.fillStyle = accent;
      ctx.fillRect(flip ? boundary - S(5) : boundary, S(SAFE_TOP), S(5), S(W));
      this._drawBrand(ctx, flip ? w - S(60) : S(60), S(SAFE_TOP + 30), S(350), S(76), flip ? 'right' : 'left', S, dark);
      const t = fitText(ctx, title, S(540), 5, S(64), S(38), 800);
      ctx.fillStyle = txt; drawLines(ctx, t.lines, textX, S(470), t.size * 1.12, 'left');
      const d = fitText(ctx, desc, S(520), 3, S(30), S(22), 400);
      ctx.fillStyle = muted; drawLines(ctx, d.lines, textX, S(880), d.size * 1.3, 'left');
      ctx.font = `700 ${S(22)}px ${FONT}`; ctx.fillStyle = accent; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
      ctx.fillText(`${String(opts.index + 1).padStart(2, '0')} / ${String(s.slides.length).padStart(2, '0')}`, counterX, S(SAFE_BOTTOM - 26));
    }

    if (style === 'poster') {
      this._drawBrand(ctx, w / 2, S(SAFE_TOP + 26), S(360), S(74), 'center', S, dark);
      const t = fitText(ctx, title, S(940), 4, S(94), S(50), 800);
      ctx.save();
      ctx.font = `800 ${t.size}px ${FONT}`;
      ctx.lineWidth = Math.max(2, S(3));
      ctx.strokeStyle = accent;
      if (!dark) { ctx.shadowColor = 'rgba(244,241,233,.9)'; ctx.shadowBlur = S(18); }
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      t.lines.forEach((line, i) => ctx.strokeText(line, w / 2, S(470) + i * t.size * 1.08));
      ctx.restore();
      const d = fitText(ctx, desc, S(850), 2, S(38), S(26), 500);
      const boxY = S(900), boxH = S(180);
      ctx.fillStyle = dark ? 'rgba(8,8,8,.86)' : 'rgba(247,245,239,.96)';
      roundRect(ctx, S(80), boxY, w - S(160), boxH, S(18)); ctx.fill();
      if (!dark) {
        ctx.strokeStyle = 'rgba(17,17,16,.18)'; ctx.lineWidth = Math.max(1, S(2)); ctx.stroke();
      }
      ctx.fillStyle = accent; roundRect(ctx, S(110), boxY + S(26), S(70), S(6), 3); ctx.fill();
      ctx.fillStyle = txt; drawLines(ctx, d.lines, w / 2, boxY + S(92), d.size * 1.3, 'center');
      drawHandle(ctx, s.footer || '', w / 2, S(SAFE_BOTTOM - 24), S(22), 'center', muted, 500, '', `  ·  ${s.web || ''}`);
    }

    if (opts.guides) this._drawSafeGuides(ctx, w, H, S);
  }

  _drawSafeGuides(ctx, w, H, S) {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.42)';
    ctx.fillRect(0, 0, w, S(SAFE_TOP));
    ctx.fillRect(0, S(SAFE_BOTTOM), w, H - S(SAFE_BOTTOM));
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1, S(2));
    ctx.setLineDash([S(12), S(9)]);
    ctx.strokeRect(0, S(SAFE_TOP), w, S(W));
    ctx.setLineDash([]);
    ctx.font = `700 ${S(22)}px ${FONT}`;
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText('MINIATURA IG · CUADRADO CENTRAL', S(24), S(SAFE_TOP) + S(36));
    ctx.restore();
  }

  // Offscreen rendering for calendar previews and simulator
  static async renderOffscreen(config, opts = {}) {
    const { width = 1080, height = 1350, index = 0 } = opts;
    const W = width;
    const H = height;
    
    // Create offscreen canvas
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    
    // Create a minimal carousel composer instance for offscreen rendering
    const composer = document.createElement('ig-carousel-composer');
    composer.style.display = 'none';
    document.body.appendChild(composer);
    
    // Wait for component to upgrade
    await customElements.whenDefined('ig-carousel-composer');
    await new Promise(r => setTimeout(r, 50));
    
    // Apply config
    composer.setConfig({ ...config });
    
    // Wait for fonts and images
    await document.fonts.ready;
    await new Promise(r => setTimeout(r, 300));
    
    // Render to our offscreen canvas - use the internal drawSlide method
    const slide = composer.state.slides[index] || composer.state.slides[0];
    if (slide) {
      composer._drawSlide(ctx, slide, H, {
        index,
        state: composer.state,
        images: composer._images,
        images2: composer._images2,
        grain: composer.state.grain,
        guides: false,
      });
    }
    
    document.body.removeChild(composer);
    
    return canvas;
  }
}

if (!customElements.get('ig-carousel-composer')) customElements.define('ig-carousel-composer', IgCarouselComposer);

// Expose class globally for offscreen rendering from other apps
if (typeof window !== 'undefined') {
  window.IgCarouselComposer = IgCarouselComposer;
}

export default IgCarouselComposer;
