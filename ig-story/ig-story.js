import { DEFAULT_COPY } from './ig-story.defaults.js';
import { SERVICIOS, formatearPrecio } from './services.config.js';

// Servicios activos: config local por defecto; la BD (bunker.service_catalog) gana si responde.
const DESCUENTO_CONTADO = 0.10; // % de descuento sobre el precio real pagando contado
const CUOTAS_SIN_INTERES = 3;
const BEATS_CATALOG_URL = 'https://www.elbunker.com.ar/beats';
export const SERVICE_IMAGES = {
  'mezcla-y-master-grabacion': new URL('./servicios/mezcla-y-master-grabacion.jpg', import.meta.url).href,
  'beat-personalizado': new URL('./servicios/beat-personalizado.jpg', import.meta.url).href,
  'video-one-shot-4k': new URL('./servicios/video-one-shot-4k.jpg', import.meta.url).href,
  'horas-de-grabacion': new URL('./servicios/horas-de-grabacion.jpg', import.meta.url).href,
  'creacion-de-portada': new URL('./servicios/creacion-de-portada.jpg', import.meta.url).href,
  'clases-de-produccion-musical': new URL('./servicios/clases-de-produccion-musical.jpg', import.meta.url).href,
  'pack-completo': new URL('./servicios/pack-completo.jpg', import.meta.url).href,
};
let SERVICIOS_ACTIVOS = SERVICIOS;
async function _cargarServiciosBD() {
  try {
    const r = await fetch('/api/services', { cache: 'no-store' });
    const data = await r.json();
    if (data.source === 'db' && Array.isArray(data.services) && data.services.length) {
      SERVICIOS_ACTIVOS = data.services.map((s) => {
        const cfgSrv = SERVICIOS.find((x) => x.id === s.id);
        const precioBase = Math.round(Number(s.precio) || 0);
        // Servicios con precio por hora (horas de grabación): la referencia es el mínimo de horas.
        const precio = cfgSrv?.precioPorHora ? precioBase * (cfgSrv.horasMinimas || 2) : precioBase;
        const cuotas = CUOTAS_SIN_INTERES;
        const totalCuotas = precio; // 3 cuotas sin interes: el total es el precio real de la BD
        const cuota = Math.round(totalCuotas / cuotas);
        const contado = Math.round(precio * (1 - DESCUENTO_CONTADO));
        const promo3x2 = cfgSrv?.precioPorHora
          ? { horas: 3, precio: precioBase * 2, precioSinPromo: precioBase * 3, ahorro: precioBase, ahorroPct: Math.round((precioBase / (precioBase * 3)) * 1000) / 10 }
          : cfgSrv?.promo3x2;
        // El desglose del pack (y cualquier extra de marketing) vive en la config local
        return {
          id: s.id, nombre: s.nombre, icon: '🎛️',
          descripcion: (s.inclusions || []).slice(0, 4).join(' · '),
          precios: { contado, cuotas, cuota, totalCuotas, ahorro: totalCuotas - contado, moneda: s.moneda || 'ARS' },
          caracteristicas: (Array.isArray(s.caracteristicas) && s.caracteristicas.length ? s.caracteristicas : (s.inclusions || [])).slice(0, 5),
          ...(cfgSrv?.desglose ? { desglose: cfgSrv.desglose, ahorroVsIndividual: cfgSrv.ahorroVsIndividual, ahorroVsIndividualPct: cfgSrv.ahorroVsIndividualPct } : {}),
          ...(cfgSrv?.beatsCatalog ? { beatsCatalog: true } : {}),
          ...(cfgSrv?.precioPorHora ? { precioPorHora: true, horasMinimas: cfgSrv.horasMinimas || 2 } : {}),
          ...(promo3x2 ? { promo3x2 } : {}),
          template: {
            ...(cfgSrv?.template || {}),
            headline: s.nombre,
            subline: cfgSrv?.template?.subline || (s.inclusions || [])[0] || '',
            cta: cfgSrv?.template?.cta || 'Quiero más info',
            promoText: `${cuotas} cuotas sin interés`,
            template: 'servicio-precio',
            theme: 'dark',
          },
        };
      });
      return true;
    }
  } catch { /* sin BD: se usa la config local */ }
  return false;
}

function _cftea(contado, cuota, n) {
  if (!contado || !cuota || !n || cuota * n <= contado) return 0;
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) {
    const r = (lo + hi) / 2;
    if (cuota * (1 - (1 + r) ** -n) / r > contado) lo = r; else hi = r;
  }
  return Math.round(((1 + lo) ** 12 - 1) * 100);
}
function _precioServicio(servicioId, off = 0) {
  const s = SERVICIOS_ACTIVOS.find((x) => x.id === servicioId);
  if (!s) return null;
  const k = 1 - (Math.min(90, Math.max(0, off)) / 100);
  const { contado, cuotas, totalCuotas, moneda } = s.precios;
  const c = Math.round(contado * k);
  const totalLista = Math.round(totalCuotas * k);
  const q = Math.round(totalLista / cuotas);
  const f = (v) => formatearPrecio(v, moneda);
  // CFTEA contra el precio de lista (las cuotas son "sin interés"); el descuento de contado es un descuento, no un financing.
  const ahorro = Math.max(0, totalLista - c);
  return { nombre: s.nombre, cta: s.template?.cta || 'Reservá tu fecha', off, cuotas, antes: f(totalLista), contado: f(c), cuota: f(q), total: f(totalLista), cft: _cftea(totalLista, q, cuotas), ahorro: f(ahorro), _num: { antes: totalLista, contado: c, cuota: q, total: totalLista, ahorro } };
}
function _plantillaOferta(servicioId, variante='cuota', off=0) {
  const p = _precioServicio(servicioId, off);
  if (!p) return null;
  const s = SERVICIOS_ACTIVOS.find((x) => x.id === servicioId);
  const moneda = s?.precios?.moneda || 'ARS';
  const f = (v) => formatearPrecio(v, moneda);
  const mode = variante === 'total' ? 'total' : variante === 'promo3x2' ? 'promo3x2' : variante;
  const legal = `Efectivo ${p.contado} · ${p.cuotas} cuotas de ${p.cuota} · Total ${p.total} · CFTEA ${p.cft}%`;
  // Jerarquía: el servicio es el titular; el precio va abajo en menor tamaño; el detalle legal en chico.
  // Pack: el desglose itemizado reemplaza las features (es el argumento de venta del pack).
  const totalIndividual = Array.isArray(s?.desglose) ? s.desglose.reduce((t, d) => t + (d.precio || 0), 0) : 0;
  const ahorroPack = s?.ahorroVsIndividual || (totalIndividual - (s?.precios?.totalCuotas || 0));
  const packLine = totalIndividual
    ? `Por separado ${formatearPrecio(totalIndividual, moneda)} · Ahorrás ${formatearPrecio(ahorroPack, moneda)}${s?.ahorroVsIndividualPct ? ` (${s.ahorroVsIndividualPct}%)` : ''}. `
    : '';
  const features = Array.isArray(s?.desglose)
    ? s.desglose.map((d) => `${d.servicio} — ${formatearPrecio(d.precio, moneda)}`)
    : (Array.isArray(s?.caracteristicas) ? s.caracteristicas : (s?.inclusions || [])).slice(0, 4);
  const out = {
    cta: p.cta, promo: off > 0, promoText: off > 0 ? `${off}% OFF` : `${p.cuotas} cuotas sin interés`,
    template: 'servicio-precio', mode, headline: p.nombre, precioLine: '', eyebrow: '',
    features, beatsCatalog: Boolean(s?.beatsCatalog),
    servicioId: servicioId,
  };
  const ahorroPct = p._num.total ? Math.round((p._num.ahorro / p._num.total) * 100) : 0;
  out.precio = {
    cuota: p.cuota, cuotas: p.cuotas, totalCuotas: p.total, contado: p.contado, antes: p.antes,
    ahorro: p.ahorro, ahorroPct, cft: p.cft,
    porSeparado: totalIndividual ? formatearPrecio(totalIndividual, moneda) : '',
    ahorroIndividual: totalIndividual ? formatearPrecio(ahorroPack, moneda) : '',
    ahorroIndividualPct: totalIndividual ? (s?.ahorroVsIndividualPct || Math.round((ahorroPack / totalIndividual) * 100)) : 0,
  };
  out.keyword = s?.template?.keyword || s?.keyword || (servicioId === 'pack-completo' ? 'PACK' : 'INFO');
  out.ctaText = s?.template?.ctaText || '';
  if (mode === 'promo3x2') {
    const promo = s?.promo3x2 || { horas: 3, precio: 45000, precioSinPromo: 67500, ahorro: 22500, ahorroPct: 33.3 };
    const k = 1 - (Math.min(90, Math.max(0, off)) / 100);
    const finalNum = Math.round(promo.precio * k);
    const sinPromo = promo.precioSinPromo;
    const ahorroNum = Math.max(0, sinPromo - finalNum);
    const pct = sinPromo ? Math.round((ahorroNum / sinPromo) * 1000) / 10 : 0;
    const cuotaNum = Math.round(finalNum / 3);
    out.promo = true;
    out.promoText = '3×2 · 3 HORAS';
    out.precioLine = f(finalNum);
    out.precio = {
      ...out.precio,
      cuota: f(cuotaNum), cuotas: 3, totalCuotas: f(finalNum), contado: f(finalNum),
      antes: f(sinPromo), ahorro: f(ahorroNum), ahorroPct: pct, cft: 0,
      porSeparado: '', ahorroIndividual: '', ahorroIndividualPct: 0,
    };
    out.subline = `Promo 3×2: ${promo.horas} horas por el precio de 2. ${legal}`;
  } else if (mode === 'total') {
    out.promo = false;
    out.promoText = 'PRECIO TOTAL';
    out.precioLine = p.total;
    out.subline = packLine + legal;
  } else {
    // cuota (default)
    out.precioLine = `${p.cuota} × ${p.cuotas}`;
    out.subline = packLine + legal;
  }
  return { out, p };
}


const W = 1080;
const FONT = '"Segoe UI", Inter, system-ui, -apple-system, sans-serif';
const BRAND_FONT = 'Vertigo FLF';
const BRAND_FONT_URL = new URL('./fonts/VertigoFLF-Bold.woff2', import.meta.url).href;
const HANDLE_FONT = 'East Hallow';
const HANDLE_FONT_URL = new URL('./fonts/easthallow.woff', import.meta.url).href;
const ATTR_KEYS = { promotext: 'promoText', linkarrow: 'linkArrow', imagezoom: 'imageZoom', imagebw: 'imageBW' };
const BOOL_ATTRS = new Set(['promo', 'linkarrow', 'imagebw']);
const FLOW_PALETTES = {
  dark: [['#070709', '#14131c']],
  light: [
    ['#f4f0e9', '#edeae5'],
    ['#edeae5', '#f4eae6'],
    ['#f4eae6', '#eaf0ea'],
    ['#eaf0ea', '#f4f0e9'],
  ],
};

// Helper: formatear precio
const fmt = (v) => new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(v);

const CSS = `
:host {
  display: block;
  color-scheme: dark;
  font-family: "Segoe UI", Inter, system-ui, -apple-system, sans-serif;
  --bg: #0a0a0a; --panel: #111111; --panel2: #181818; --line: #2a2a2a;
  --txt: #f5f5f5; --muted: #9b9b9b; --accent: #ffffff; --accent-ink: #000000;
}
:host(.light) {
  --bg: #fafafa; --panel: #ffffff; --panel2: #f5f5f5; --line: #e5e5e5;
  --txt: #0a0a0a; --muted: #666666; --accent: #000000; --accent-ink: #ffffff;
}
* { box-sizing: border-box; }
.wrap { display: grid; grid-template-columns: minmax(320px, 430px) minmax(0, 1fr); gap: 20px;
  background: var(--bg); border: 1px solid var(--line); border-radius: 18px; padding: 18px; }
.panel { min-width: 0; }
.head { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px; }
.head h2 { font-size: 15px; letter-spacing: .04em; margin: 0; font-weight: 700; }
.badge { font-size: 11px; color: var(--accent); border: 1px solid var(--line); border-radius: 999px; padding: 5px 10px; white-space: nowrap; }
details.card { border: 1px solid var(--line); border-radius: 12px; background: var(--panel); margin-bottom: 10px; overflow: hidden; }
details.card > summary { cursor: pointer; list-style: none; padding: 12px 14px; font-size: 12px; font-weight: 700;
  letter-spacing: .09em; text-transform: uppercase; color: var(--txt); display: flex; align-items: center; gap: 9px; }
details.card > summary::-webkit-details-marker { display: none; }
details.card > summary::before { content: '+'; color: var(--accent); font-size: 15px; line-height: 1; }
details.card[open] > summary::before { content: '−'; }
.card-body { padding: 2px 14px 14px; }
label.f { display: block; margin: 10px 0 0; font-size: 11px; color: var(--muted); letter-spacing: .05em; text-transform: uppercase; }
input[type=text], textarea, select { width: 100%; margin-top: 6px; background: var(--panel2); color: var(--txt);
  border: 1px solid var(--line); border-radius: 8px; padding: 9px 10px; font: inherit; font-size: 13px; outline: none; }
textarea { resize: vertical; min-height: 64px; line-height: 1.4; }
input[type=text]:focus, textarea:focus, select:focus { border-color: var(--accent); }
input[type=color] { width: 44px; height: 34px; padding: 2px; background: var(--panel2); border: 1px solid var(--line); border-radius: 8px; }
input[type=file] { display: none; }
input[type=range] { width: 100%; margin: 8px 0 0; accent-color: var(--accent); }
.row { display: flex; gap: 8px; align-items: center; margin-top: 10px; }
.row.wraprow { flex-wrap: wrap; }
.btn { border: 1px solid var(--line); background: var(--panel2); color: var(--txt); border-radius: 8px;
  padding: 9px 12px; font: inherit; font-size: 12px; cursor: pointer; white-space: nowrap; transition: .15s; }
.btn:hover { border-color: var(--accent); color: var(--accent); }

.btn.primary { background: var(--accent); color: var(--accent-ink); border-color: var(--accent); font-weight: 800; }
.btn.primary:hover { filter: brightness(1.08); color: var(--accent-ink); }
.btn.sm { padding: 7px 10px; font-size: 11px; }
.hint { font-size: 11px; color: var(--muted); margin: 8px 0 0; line-height: 1.45; }
.status { min-height: 16px; margin-top: 10px; font-size: 11px; color: var(--muted); }
.status.ok { color: var(--accent); }
.status.err { color: #cfcfcf; }
.stage { position: sticky; top: 18px; align-self: start; display: flex; flex-direction: column; align-items: center; gap: 12px; }
.frame { position: relative; width: min(100%, 340px); aspect-ratio: 9 / 16; border-radius: 16px; overflow: hidden;
  box-shadow: 0 24px 70px rgba(0,0,0,.55); border: 1px solid var(--line); background: #000; touch-action: none; cursor: grab; }
.frame:active { cursor: grabbing; }
.frame.drag { outline: 2px dashed var(--accent); outline-offset: -8px; }
canvas { display: block; width: 100%; height: 100%; }
.guides { position: absolute; inset: 0; pointer-events: none; display: none; }
.guides.on { display: block; }
.guides .band { position: absolute; left: 0; right: 0; background: rgba(255,255,255,.08); border-block: 1px dashed rgba(255,255,255,.65); }
.guides .top { top: 0; height: 14%; }
.guides .bot { bottom: 0; height: 18%; }
.guides .tag { position: absolute; left: 8px; font-size: 9px; color: #fff; background: rgba(0,0,0,.6); padding: 2px 5px; border-radius: 4px; }
.guides .tag.t { top: 6px; } .guides .tag.b { bottom: 6px; }
.thumb { width: 38px; height: 38px; object-fit: contain; background: var(--panel2); border: 1px solid var(--line); border-radius: 8px; padding: 4px; }
@media (max-width: 900px) {
  .wrap { grid-template-columns: 1fr; }
  .stage { position: static; order: -1; }
  .frame { width: min(100%, 320px); }
}
@media (max-width: 700px) {
  .wrap { padding: 12px; gap: 14px; border-radius: 12px; }
  .frame { width: min(100%, 280px); }
  input[type=text], textarea, select, .btn { font-size: 16px; }
  .btn { padding: 12px 14px; }
  .actions { position: sticky; bottom: 0; z-index: 5; background: var(--bg); padding: 10px 0; border-top: 1px solid var(--line); }
}
`;

function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }
function rgba(hex, a) {
  const h = String(hex || '#ffffff').replace('#', '');
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}
function fade(ctx, x0, y0, x1, y1, from, to, a0 = 1, a1 = 1, hold = 0) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, rgba(from, a0));
  if (hold > 0) g.addColorStop(hold, rgba(from, a0));
  g.addColorStop(1, rgba(to, a1));
  return g;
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
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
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

export class IgStoryComposer extends HTMLElement {
  static get observedAttributes() {
    return ['headline', 'subline', 'cta', 'footer', 'web', 'brand', 'promo', 'promotext', 'linkarrow', 'imagezoom', 'imagebw', 'template', 'theme', 'ratio', 'image', 'ctaUrl'];
  }

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.state = {
      ...DEFAULT_COPY,
      image: '',
      logoScale: 100,
      overlay: 62,
      focusX: 50,
      focusY: 50,
      grain: true,
      guides: false,
      features: [],
      ctaUrl: '',
      mode: 'cuota',
      useServiceImage: true,
      beatsCatalog: false,
    };
    this._assets = { image: null, beats: [], songsGrid: [] };
    this._beatsPromise = null;
    this._grain = null;
    this._timer = null;
    this._build();
  }

  async connectedCallback() {
    for (const name of IgStoryComposer.observedAttributes) {
      if (!this.hasAttribute(name)) continue;
      const key = ATTR_KEYS[name] || name;
      this.state[key] = BOOL_ATTRS.has(name) ? this.getAttribute(name) !== 'false' : this.getAttribute(name);
    }
    // Verificar si venimos del calendario con una fecha preseleccionada
    const prefillDate = sessionStorage.getItem('ig-calendar:prefill-date');
    if (prefillDate) {
      sessionStorage.removeItem('ig-calendar:prefill-date');
      this.state.prefillDate = prefillDate;
      // Opcional: mostrar un aviso
      setTimeout(() => this._status(`Fecha preseleccionada: ${prefillDate}`, 'info'), 500);
    }
    // Aplicar plantilla pendiente del calendario (imagen del servicio, precios, etc.)
    try {
      const { aplicarPendiente } = await import('../ig-calendar/ig-calendar.js');
      aplicarPendiente(this);
    } catch (e) {
      console.warn('No se pudo aplicar plantilla pendiente del calendario:', e);
    }
    this._syncInputs();
    this._loadBrandFont();
    if (this.state.image) this._loadImage(this.state.image);
    else this._render();
    if (this.state.beatsCatalog) this._loadBeats();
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

  attributeChangedCallback(name, oldValue, newValue) {
    if (oldValue === newValue || !this.isConnected) return;
    const key = ATTR_KEYS[name] || name;
    this.state[key] = BOOL_ATTRS.has(name) ? newValue !== 'false' : newValue;
    this._syncInputs();
    if (name === 'image') this._loadImage(newValue);
    else this._render();
  }

  /* API pública ------------------------------------------------------- */
  getConfig() { return { ...this.state }; }
  setConfig(patch = {}) {
    Object.assign(this.state, patch);
    this._syncInputs();
    if ('image' in patch) this._loadImage(this.state.image);
    else this._render();
    if (this.state.beatsCatalog) this._loadBeats();
    this._emit();
  }
  async exportImage(format = 'png') {
    await document.fonts.ready;
    await this._render();
    if (this._isTainted()) {
      this._status('La imagen de URL no permite exportar (CORS). Subí el archivo en vez de usar la URL.', 'err');
      return null;
    }
    const h = this.state.ratio === '4:5' ? 1350 : 1920;
    const fmt = format === 'jpeg' ? 'jpeg' : 'png';
    const ext = fmt === 'jpeg' ? 'jpg' : 'png';
    const mime = fmt === 'jpeg' ? 'image/jpeg' : 'image/png';
    const quality = fmt === 'jpeg' ? 0.92 : undefined;
    const blob = await new Promise(res => this.refs.canvas.toBlob(res, mime, quality));
    const filename = `ig-story-${W}x${h}-${Date.now()}.${ext}`;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
    this.dispatchEvent(new CustomEvent('story:export', { detail: { filename, width: W, height: h, format: fmt }, bubbles: true, composed: true }));
    this._status(`${ext.toUpperCase()} guardado (${W}×${h})`, 'ok');
    return filename;
  }

  async exportPNG() { return this.exportImage('png'); }

  // Offscreen rendering for calendar previews and simulator
  static async renderOffscreen(config, opts = {}) {
    const { width = 1080, ratio = '9:16' } = opts;
    const W = width;
    const H = ratio === '4:5' ? 1350 : 1920;
    
    // Create offscreen canvas at story resolution
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    
    // Create a minimal story composer instance for offscreen rendering
    const composer = document.createElement('ig-story-composer');
    composer.style.display = 'none';
    composer.style.position = 'absolute';
    composer.style.left = '-9999px';
    document.body.appendChild(composer);
    
    // Wait for component to upgrade
    await customElements.whenDefined('ig-story-composer');
    await new Promise(r => setTimeout(r, 50));
    
    // Load fonts first (critical for correct text rendering)
    await composer._loadBrandFont();
    
    // Apply config - this will trigger image loading and render
    composer.setConfig({ ...config, ratio });
    
    // Wait for fonts to be fully ready
    await document.fonts.ready;
    
    // Wait for any image to load if specified
    if (config.image) {
      await new Promise((resolve) => {
        const checkImage = setInterval(() => {
          if (composer._assets?.image?.img) {
            clearInterval(checkImage);
            resolve();
          }
        }, 50);
        // Fallback timeout
        setTimeout(() => {
          clearInterval(checkImage);
          resolve();
        }, 5000);
      });
    }
    
    // Wait for beats/songs grid images if needed
    if (config.beatsCatalog) {
      await composer._loadBeats();
    }
    if (config.songsGrid) {
      await composer._loadSongsGrid();
    }
    
    // Wait for internal render to complete by polling the canvas
    await new Promise((resolve) => {
      const checkRender = setInterval(async () => {
        const internalCanvas = composer.shadowRoot?.querySelector('canvas');
        if (internalCanvas && internalCanvas.width === W && internalCanvas.height === H) {
          // Check if canvas has actual content (not just black)
          const ctxCheck = internalCanvas.getContext('2d');
          const data = ctxCheck.getImageData(0, 0, 1, 1).data;
          if (data[0] !== 0 || data[1] !== 0 || data[2] !== 0 || data[3] !== 0) {
            clearInterval(checkRender);
            resolve();
          }
        }
      }, 50);
      // Fallback timeout
      setTimeout(() => {
        clearInterval(checkRender);
        resolve();
      }, 5000);
    });
    
    // Give a moment for the internal render to fully complete
    await new Promise(r => setTimeout(r, 100));
    
    // Render to our offscreen canvas from the internal canvas
    const internalCanvas = composer.shadowRoot?.querySelector('canvas');
    if (internalCanvas) {
      ctx.drawImage(internalCanvas, 0, 0, W, H);
    } else {
      // Fallback: trigger manual render if internal canvas not ready
      await composer._render();
      await new Promise(r => setTimeout(r, 100));
      const retryCanvas = composer.shadowRoot?.querySelector('canvas');
      if (retryCanvas) {
        ctx.drawImage(retryCanvas, 0, 0, W, H);
      }
    }
    
    document.body.removeChild(composer);
    
    return canvas;
  }
  
  // Helper: render offscreen and return dataURL
  static async renderOffscreenDataURL(config, opts = {}) {
    const canvas = await this.renderOffscreen(config, opts);
    return canvas.toDataURL('image/png');
  }
  
  // Helper: render offscreen and return blob
  static async renderOffscreenBlob(config, opts = {}) {
    const canvas = await this.renderOffscreen(config, opts);
    return new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
  }

  async _sendToTelegram() {
    const btn = this.shadowRoot.querySelector('[data-action="send-telegram"]');
    if (btn) { btn.disabled = true; btn.textContent = 'Enviando…'; }
    this._status('Generando imagen y enviando a Telegram…', 'info');
    
    try {
      // Render and get the image blob
      await document.fonts.ready;
      await this._render();
      if (this._isTainted()) {
        this._status('La imagen de URL no permite exportar (CORS). Subí el archivo en vez de usar la URL.', 'err');
        if (btn) { btn.disabled = false; btn.textContent = '📤 Enviar por Telegram'; }
        return;
      }
      const h = this.state.ratio === '4:5' ? 1350 : 1920;
      const blob = await new Promise(res => this.refs.canvas.toBlob(res, 'image/png'));
      const filename = `ig-story-${W}x${h}-${Date.now()}.png`;
      
      // Build caption/description from state
      const s = this.state;
      const lines = [];
      if (s.headline) lines.push(`<b>${s.headline}</b>`);
      if (s.subline) lines.push(s.subline);
      if (s.precioLine && s.precio) {
        const p = s.precio;
        if (s.mode === 'promo3x2') {
          lines.push(`💰 Promo 3×2: <b>${p.totalCuotas}</b> (3 cuotas de ${p.cuota})`);
          lines.push(`📉 Precio normal 3h: ${p.antes} — Ahorrás ${p.ahorro} (${p.ahorroPct}%)`);
        } else if (s.mode === 'total') {
          lines.push(`💰 Precio total: <b>${p.totalCuotas}</b> (${p.cuotas} cuotas de ${p.cuota})`);
        } else if (s.mode === 'contado') {
          lines.push(`💰 Efectivo: <b>${p.contado}</b>`);
          if (p.ahorro) lines.push(`📉 Ahorrás ${p.ahorro} vs. ${p.antes}`);
        } else {
          lines.push(`💰 ${p.cuotas} cuotas de <b>${p.cuota}</b> = Total ${p.totalCuotas}`);
          if (p.contado) lines.push(`💵 Efectivo: ${p.contado} (ahorrás ${p.ahorro})`);
        }
      }
      if (s.features?.length) {
        lines.push('\n✅ Incluye:');
        s.features.slice(0, 4).forEach(f => lines.push(`• ${f}`));
      }
      if (s.cta) lines.push(`\n👉 ${s.cta}`);
      if (s.web) lines.push(`🌐 ${s.web}`);
      if (s.footer) lines.push(`📍 ${s.footer}`);
      if (s.keyword) lines.push(`\n🔑 Palabra clave: <code>${s.keyword}</code>`);
      
      const caption = lines.join('\n');
      
      // Send to Telegram via API
      const formData = new FormData();
      formData.append('chat_id', '7645432602'); // TELEGRAM_CHAT_ID from env
      formData.append('photo', blob, filename);
      formData.append('caption', caption);
      formData.append('parse_mode', 'HTML');
      
      const response = await fetch('/api/telegram/send-photo', {
        method: 'POST',
        body: formData
      });
      
      const result = await response.json();
      
      if (result.ok) {
        this._status('✅ Enviado a Telegram correctamente', 'ok');
      } else {
        this._status(`❌ Error: ${result.error || result.description || 'Desconocido'}`, 'err');
      }
    } catch (e) {
      console.error('[Telegram] Send failed:', e);
      this._status(`❌ Error de red: ${e.message}`, 'err');
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = '📤 Enviar por Telegram'; }
    }
  }

  async _guardarEnCalendario() {
    const s = this.state;
    const config = this.getConfig();
    
    // Usar fecha preseleccionada o pedir al usuario
    let fecha = s.prefillDate || '';
    if (!fecha) {
      const hoy = new Date();
      fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
      const input = prompt('Fecha del evento (YYYY-MM-DD):', fecha);
      if (!input) return;
      fecha = input;
    }
    
    const titulo = prompt('Título del evento:', s.headline || 'Mi historia');
    if (!titulo) return;
    
    // Crear el evento con la plantilla completa guardada
    const eventData = {
      fecha,
      titulo,
      config: {
        ...config,
        // Asegurar que tengamos los campos necesarios para reconstruir
        servicioId: s.servicioId || '',
        headline: s.headline || titulo,
        subline: s.subline || '',
        cta: s.cta || '',
        ctaUrl: s.ctaUrl || '',
        footer: s.footer || '',
        web: s.web || '',
        template: s.template || 'editorial',
        theme: s.theme || 'dark',
        image: s.image || '',
        precio: s.precio || null,
        precioLine: s.precioLine || '',
        mode: s.mode || 'cuota',
        features: s.features || [],
        keyword: s.keyword || 'INFO',
        ctaText: s.ctaText || '',
        promo: s.promo || false,
        promoText: s.promoText || '',
        beatsCatalog: s.beatsCatalog || false,
        linkArrow: s.linkArrow || false,
        imageZoom: s.imageZoom || 100,
        imageBW: s.imageBW || false,
        overlay: s.overlay || 62,
        focusX: s.focusX || 50,
        focusY: s.focusY || 50,
        grain: s.grain || true,
        guides: s.guides || false,
        logoScale: s.logoScale || 100,
        brand: s.brand || 'EL BÚNKER',
        ratio: s.ratio || '9:16',
      }
    };
    
    // Guardar en localStorage del calendario
    try {
      const KEY = 'ig-calendar:custom-events';
      const existing = JSON.parse(localStorage.getItem(KEY)) || [];
      const scheduled_at = `${fecha}T18:00:00-03:00`;
      const id = `custom-${fecha}-${titulo.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}`;
      const event = {
        id,
        scheduled_at,
        tipo: 'custom',
        titulo,
        caption: s.subline || '',
        servicio: s.servicioId || '',
        off: 0,
        estado: 'borrador',
        media_url: s.image || '',
        ig_media_id: null,
        plantillaGuardada: eventData.config,
      };
      existing.push(event);
      localStorage.setItem(KEY, JSON.stringify(existing));
      this._status('✅ Evento guardado en el calendario', 'ok');
      
      // Notificar al calendario si está abierto en otra pestaña
      window.dispatchEvent(new CustomEvent('ig-calendar:event-saved', { detail: event }));
    } catch (e) {
      console.error('[Calendar] Save failed:', e);
      this._status('❌ Error al guardar en calendario', 'err');
    }
  }


  /* Construcción ------------------------------------------------------ */
  _build() {
    this.shadowRoot.innerHTML = `
<style>${CSS}</style>
<div class="wrap">
  <div class="panel">
    <div class="head"><h2>STORY COMPOSER</h2><span class="badge">IG · 9:16 · B&W</span></div>

    <details class="card"><summary>Estilo · cómo se ve la imagen</summary><div class="card-body">
        <p class="hint" style="margin:2px 0 0">Layout y tema del lienzo; independiente del servicio.</p>
        <label class="f">Layout<select data-key="template"><option value="editorial">Editorial</option><option value="impacto">Impacto</option><option value="minimal">Minimal</option><option value="servicio-precio">Servicio + precio</option><option value="canciones-grid">Grid de canciones</option></select></label>
        <label class="f">Tema<select data-key="theme"><option value="dark">Oscuro</option></select></label>
        <div class="row"><label class="f"><input type="checkbox" data-key="flow"> Degradado</label><label class="f"><input type="checkbox" data-key="grain"> Grano sutil</label><label class="f"><input type="checkbox" data-key="guides"> Ver zona segura</label></div>
      </div></details>

    <details class="card" open><summary>Ofertas · servicios y precios</summary><div class="card-body">
        <p class="hint" style="margin:2px 0 0">Elegí el servicio y la oferta; el precio se genera solo.</p>
        <label class="f">Servicio<select data-role="service-select"><option value="">Elegí un servicio</option></select></label>
        <div class="row" data-role="variant-row">
          <button class="btn" type="button" data-variant="cuota">3 cuotas</button>
          <button class="btn" type="button" data-variant="total">Total</button>
          <button class="btn" type="button" data-variant="promo3x2" hidden>Promo 3×2</button>
        </div>
        <label class="f">Descuento %<input type="number" min="0" max="90" value="0" data-role="off-input"></label>
        <p class="hint" data-role="price-preview" style="margin:0;color:#a3a3a3;font-size:12px;line-height:1.45">Elegí un servicio: el servicio es el protagonista; el precio va abajo en menor tamaño y el detalle en chico.</p>
      </details>

      <details class="card" open><summary>Contenido</summary><div class="card-body">
      <label class="f">Título<textarea data-key="headline" rows="3" placeholder="Tu título"></textarea></label>
      <label class="f">Bajada<input type="text" data-key="subline" placeholder="Una línea de apoyo"></label>
      <label class="f">Botón / CTA<input type="text" data-key="cta" placeholder="Ver más"></label>
      <label class="f">URL del CTA (Spotify, web, etc.)<input type="text" data-key="ctaUrl" placeholder="https://open.spotify.com/track/..."></label>
      <label class="f">Pie / handle<input type="text" data-key="footer" placeholder="@tu_cuenta"></label>
      <label class="f">Web<input type="text" data-key="web" placeholder="www.tusitio.com.ar"></label>
      <div class="row"><label class="f"><input type="checkbox" data-key="promo"> Cartelito promo al lado del título</label></div>
      <label class="f">Texto del cartelito<input type="text" data-key="promoText" placeholder="3x2"></label>
      <div class="row"><label class="f"><input type="checkbox" data-key="beatsCatalog"> Mostrar catálogo "Ver beats en www.elbunker.com.ar" con miniaturas</label></div>
      <div class="row"><label class="f"><input type="checkbox" data-key="linkArrow"> Flecha saliendo del botón</label></div>
      
      <details class="card"><summary>Grid de canciones (template: canciones-grid)</summary><div class="card-body">
        <p class="hint" style="margin:2px 0 0">Muestra portadas de canciones desde /api/elbunker/songs</p>
        <div class="row"><label class="f"><input type="checkbox" data-key="songsGrid"> Activar grid de canciones</label></div>
        <label class="f">Título del grid<input type="text" data-key="songsGridTitle" placeholder="Nuestra música"></label>
        <label class="f">Subtítulo<input type="text" data-key="songsGridSubtitle" placeholder="Todos los lanzamientos"></label>
        <label class="f">Cantidad de portadas<input type="number" data-key="songsGridCount" min="4" max="20" value="12"></label>
        <label class="f">Columnas<input type="number" data-key="songsGridCols" min="2" max="5" value="4"></label>
        <div class="row"><label class="f"><input type="checkbox" data-key="songsGridShowTitle"> Mostrar título en cada portada</label></div>
        <div class="row"><label class="f"><input type="checkbox" data-key="songsGridClickable"> Portadas clickeables (abren en Spotify/web)</label></div>
      </div></details>
    </div></details>

    <details class="card" open><summary>Imagen de fondo</summary><div class="card-body">
      <div class="row wraprow">
        <button class="btn sm" data-action="service-image">Imagen del servicio</button>
        <button class="btn sm" data-action="pick-image">Subir imagen</button>
        <button class="btn sm" data-action="paste-image-url">Pegar URL</button>
        <button class="btn sm" data-action="clear-image">Quitar</button>
      </div>
      <div class="row"><label class="f"><input type="checkbox" data-key="useServiceImage"> Usar la imagen del servicio al elegirlo</label></div>
      <label class="f">O pegá una URL<input type="text" id="imageUrl" placeholder="https://..."></label>
      <div class="row"><button class="btn sm" data-action="load-image-url">Usar URL</button></div>
      <label class="f">Oscurecimiento <span id="overlayVal"></span><input type="range" data-key="overlay" min="0" max="100"></label>
      <div class="row">
        <label class="f" style="flex:1;margin-top:4px">Foco X<input type="range" data-key="focusX" min="0" max="100"></label>
        <label class="f" style="flex:1;margin-top:4px">Foco Y<input type="range" data-key="focusY" min="0" max="100"></label>
      </div>
      <label class="f">Zoom <span id="zoomVal"></span><input type="range" data-key="imageZoom" min="100" max="250"></label>
      <div class="row"><label class="f"><input type="checkbox" data-key="imageBW"> Imagen en blanco y negro</label></div>
      <p class="hint">Arrastrá el preview para mover la imagen. Si la URL no habilita CORS, el preview funciona pero la descarga se bloquea: subí el archivo.</p>
      <input type="file" id="imageFile" accept="image/*">
    </div></details>

    <details class="card" open><summary>Marca / logo</summary><div class="card-body">
      <p class="hint">El logo se escribe con Vertigo FLF Bold, en blanco y negro.</p>
      <label class="f">Texto del logo<input type="text" data-key="brand" placeholder="EL BÚNKER"></label>
      <label class="f">Tamaño del logo <span id="logoScaleVal"></span><input type="range" data-key="logoScale" min="50" max="160"></label>
    </div></details>

    <div class="row wraprow actions">
      <button class="btn primary" data-action="download">Descargar PNG</button>
      <button class="btn" data-action="download-jpg">Descargar JPG (IG)</button>
      <button class="btn" data-action="send-telegram">📤 Enviar por Telegram</button>
      <button class="btn sm" data-action="save-calendar">📅 Guardar en Calendario</button>
      <button class="btn sm" data-action="copy-config">Copiar config</button>
      <button class="btn sm" data-action="reset">Reset</button>
    </div>
    <div class="status" id="status"></div>
  </div>

  <div class="stage">
    <div class="frame" id="frame">
      <canvas id="canvas" width="${W}" height="1920"></canvas>
      <div class="guides" id="guides"><div class="band top"></div><div class="band bot"></div><span class="tag t">ZONA SEGURA · arriba</span><span class="tag b">ZONA SEGURA · abajo (IG UI)</span></div>
    </div>
    <p class="hint">Arrastrá una imagen al preview para usarla de fondo.</p>
  </div>
</div>`;

    this.refs = {
      canvas: this.shadowRoot.querySelector('#canvas'),
      frame: this.shadowRoot.querySelector('#frame'),
      guides: this.shadowRoot.querySelector('#guides'),
      status: this.shadowRoot.querySelector('#status'),
      imageFile: this.shadowRoot.querySelector('#imageFile'),
      imageUrl: this.shadowRoot.querySelector('#imageUrl'),
      overlayVal: this.shadowRoot.querySelector('#overlayVal'),
      zoomVal: this.shadowRoot.querySelector('#zoomVal'),
      logoScaleVal: this.shadowRoot.querySelector('#logoScaleVal'),
    };

    this.shadowRoot.addEventListener('input', e => this._onInput(e));
    this._initOffersUI();
    this.shadowRoot.addEventListener('change', e => this._onInput(e));
    this.shadowRoot.addEventListener('click', e => this._onClick(e));

    // Click handler on canvas for CTA button navigation
    this.refs.canvas.addEventListener('click', e => this._onCanvasClick(e));

    this.refs.imageFile.addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (file) this._readFile(file);
      e.target.value = '';
    });

    this.refs.frame.addEventListener('dragover', e => { e.preventDefault(); this.refs.frame.classList.add('drag'); });
    this.refs.frame.addEventListener('dragleave', () => this.refs.frame.classList.remove('drag'));
    this.refs.frame.addEventListener('drop', e => {
      e.preventDefault();
      this.refs.frame.classList.remove('drag');
      const file = [...(e.dataTransfer?.files || [])].find(f => f.type.startsWith('image/'));
      if (file) this._readFile(file);
    });

    let drag = null;
    this.refs.frame.addEventListener('pointerdown', e => {
      if (!this._assets.image?.img) return;
      drag = { x: e.clientX, y: e.clientY, fx: this.state.focusX, fy: this.state.focusY };
      try { this.refs.frame.setPointerCapture(e.pointerId); } catch { /* ignore */ }
    });
    this.refs.frame.addEventListener('pointermove', e => {
      if (!drag) return;
      const r = this.refs.frame.getBoundingClientRect();
      this.state.focusX = clamp(drag.fx - (e.clientX - drag.x) / r.width * 100, 0, 100);
      this.state.focusY = clamp(drag.fy - (e.clientY - drag.y) / r.height * 100, 0, 100);
      this.shadowRoot.querySelector('[data-key="focusX"]').value = this.state.focusX;
      this.shadowRoot.querySelector('[data-key="focusY"]').value = this.state.focusY;
      this._render();
    });
    const endDrag = e => {
      if (!drag) return;
      drag = null;
      try { this.refs.frame.releasePointerCapture(e.pointerId); } catch { /* ignore */ }
      this._emit();
    };
    this.refs.frame.addEventListener('pointerup', endDrag);
    this.refs.frame.addEventListener('pointercancel', endDrag);
  }

  _applyThemeUI() {
    const dark = this.state.theme !== 'light';
    this.style.setProperty('--accent', dark ? '#ffffff' : '#000000');
    this.style.setProperty('--accent-ink', dark ? '#000000' : '#ffffff');
  }

  _initOffersUI() {
    const root = this.shadowRoot;
    const serviceSel = root.querySelector('[data-role="service-select"]');
    if (!serviceSel || serviceSel.dataset.ready) return;
    serviceSel.dataset.ready = '1';
    const fillOptions = () => {
      const prev = serviceSel.value;
      serviceSel.replaceChildren(Object.assign(document.createElement('option'), { value: '', textContent: 'Elegí un servicio' }));
      for (const sv of SERVICIOS_ACTIVOS) {
        const opt = document.createElement('option');
        opt.value = sv.id;
        opt.textContent = `${sv.icon || ''} ${sv.nombre}`.trim();
        serviceSel.appendChild(opt);
      }
      if (prev && SERVICIOS_ACTIVOS.some((x) => x.id === prev)) serviceSel.value = prev;
    };
    fillOptions();
    _cargarServiciosBD().then((ok) => { if (ok) fillOptions(); });
    const offInput = root.querySelector('[data-role="off-input"]');
    const preview = root.querySelector('[data-role="price-preview"]');
    const promoBtn = root.querySelector('[data-variant="promo3x2"]');
    const markVariant = (v) => root.querySelectorAll('[data-variant]').forEach(b => {
      const active = b.getAttribute('data-variant') === v;
      b.classList.toggle('primary', active);
      b.style.opacity = active ? '1' : '.72';
    });
    const activeVariant = () => root.querySelector('[data-variant].primary')?.getAttribute('data-variant') || 'cuota';
    const syncServiceUI = (serviceId) => {
      const svc = SERVICIOS_ACTIVOS.find((x) => x.id === serviceId);
      if (promoBtn) promoBtn.hidden = serviceId !== 'horas-de-grabacion';
      // Update "Total" button text per service
      const totalBtn = root.querySelector('[data-variant="total"]');
      if (totalBtn) {
        if (serviceId === 'clases-de-produccion-musical') totalBtn.textContent = 'APRENDÉ A TOCAR, PRODUCIR, GRABAR Y MEZCLAR';
        else totalBtn.textContent = 'AGENDA ABIERTA';
      }
      return svc;
    };
    const applyOffer = (variant, serviceChanged = false) => {
      const serviceId = serviceSel?.value || '';
      const off = Number(offInput?.value || 0);
      if (!serviceId) { if (preview) preview.textContent = 'Elegí un servicio primero.'; return; }
      const r = _plantillaOferta(serviceId, variant, off);
      if (!r) return;
      const { out, p } = r;
      const svc = SERVICIOS_ACTIVOS.find((x) => x.id === serviceId);
      const extra = {};
      if (serviceChanged) {
        if (this.state.useServiceImage !== false && SERVICE_IMAGES[serviceId]) {
          extra.image = SERVICE_IMAGES[serviceId];
          extra.focusX = 50; extra.focusY = 50; extra.imageZoom = 100;
        }
        extra.beatsCatalog = Boolean(svc?.beatsCatalog);
      }
      if (serviceId === 'horas-de-grabacion' && variant === 'promo3x2') {
        preview.textContent = `Promo 3×2: 3 horas por ${out.precio.contado} · 3 cuotas de ${out.precio.cuota} · Precio normal 3 horas ${out.precio.antes} · Ahorrás ${out.precio.ahorro} (${out.precio.ahorroPct}%)`;
      } else if (variant === 'total') {
        preview.textContent = `Precio total ${out.precio.totalCuotas} · 3 cuotas sin interés de ${out.precio.cuota} · CFTEA ${out.precio.cft}%`;
      } else {
        preview.textContent = `${p.cuotas} cuotas de ${p.cuota} · Total ${p.total} · Efectivo ${p.contado} · Ahorrás ${p.ahorro} · CFTEA ${p.cft}%`;
      }
      markVariant(variant);
      this.setConfig({ ...out, ...extra });
    };
    serviceSel.addEventListener('change', () => {
      const serviceId = serviceSel.value;
      syncServiceUI(serviceId);
      const active = activeVariant();
      let variant = active;
      if (serviceId === 'horas-de-grabacion') {
        if (active !== 'total') variant = 'promo3x2';
      } else if (active === 'promo3x2') {
        variant = 'cuota';
      }
      applyOffer(variant, true);
    });
    offInput?.addEventListener('input', () => {
      if (!serviceSel?.value) return;
      const active = activeVariant();
      if (active === 'promo3x2' && serviceSel.value !== 'horas-de-grabacion') return;
      applyOffer(active);
    });
    root.querySelectorAll('[data-variant]').forEach(btn => btn.addEventListener('click', () => {
      const v = btn.getAttribute('data-variant') || 'cuota';
      if (v === 'promo3x2' && serviceSel?.value !== 'horas-de-grabacion') return;
      applyOffer(v);
    }));
    syncServiceUI(serviceSel?.value || '');
    markVariant(this.state.mode || 'cuota');
  }

  _serviceImageForCurrent() {
    const sel = this.shadowRoot.querySelector('[data-role="service-select"]');
    return SERVICE_IMAGES[sel?.value || ''] || '';
  }

  async _loadBeats() {
    if (this._beatsPromise || this._assets.beats?.length) return this._beatsPromise;
    this._beatsPromise = (async () => {
      try {
        const r = await fetch('/api/beats', { cache: 'no-store' });
        const data = await r.json();
        const list = Array.isArray(data?.beats) ? data.beats.slice(0, 8) : [];
        const loaded = await Promise.allSettled(list.map(async (b) => {
          let src = b.coverUrl || '';
          if (!src && b.coverPath) {
            src = `/api/cover?src=${encodeURIComponent(b.coverPath)}&w=320&q=70`;
          }
          if (!src) return null;
          const img = await loadImage(src);
          return { img, title: b.title || '', slug: b.slug || '' };
        }));
        this._assets.beats = loaded.filter((x) => x.status === 'fulfilled' && x.value).map((x) => x.value);
        this._render();
      } catch {
        this._assets.beats = [];
      }
    })();
    return this._beatsPromise;
  }

  async _loadSongsGrid() {
    if (this._songsGridPromise || this._assets.songsGrid?.length) return this._songsGridPromise;
    this._songsGridPromise = (async () => {
      try {
        const r = await fetch('/api/elbunker/songs?published=true&limit=50', { cache: 'no-store' });
        const data = await r.json();
        const list = Array.isArray(data?.songs) ? data.songs.slice(0, 20) : [];
        const loaded = await Promise.allSettled(list.map(async (s) => {
          let src = s.coverUrl || s.cover_url || '';
          if (!src && s.coverPath) {
            src = `/api/cover?src=${encodeURIComponent(s.coverPath)}&w=400&q=80`;
          }
          if (!src) return null;
          const img = await loadImage(src);
          return { img, title: s.title || s.name || '', slug: s.slug || '', artist: s.artist || '' };
        }));
        this._assets.songsGrid = loaded.filter((x) => x.status === 'fulfilled' && x.value).map((x) => x.value);
        this._render();
      } catch {
        this._assets.songsGrid = [];
      }
    })();
    return this._songsGridPromise;
  }

  _onInput(e) {
    const key = e.target.dataset.key;
    if (!key) return;
    let value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (e.target.type === 'range') value = Number(value);
    this.state[key] = value;
    if (key === 'theme') this._applyThemeUI();
    if (key === 'overlay') this.refs.overlayVal.textContent = value + '%';
    if (key === 'imageZoom') this.refs.zoomVal.textContent = value + '%';
    if (key === 'logoScale') this.refs.logoScaleVal.textContent = value + '%';
    if (key === 'guides') this.refs.guides.classList.toggle('on', !!value);
    if (key === 'ratio') this.refs.frame.style.aspectRatio = value === '4:5' ? '4 / 5' : '9 / 16';
    if (key === 'beatsCatalog' && value) this._loadBeats();
    if (key === 'songsGrid' && value) this._loadSongsGrid();
    clearTimeout(this._timer);
    this._timer = setTimeout(() => { this._render(); this._emit(); }, 60);
  }

  async _onClick(e) {
    const btn = e.target.closest('[data-action]');
    if (!btn) return;
    const action = btn.dataset.action;
    if (action === 'pick-image') this.refs.imageFile.click();
    if (action === 'service-image') {
      const src = this._serviceImageForCurrent();
      if (src) this.setConfig({ image: src, focusX: 50, focusY: 50, imageZoom: 100 });
      else this._status('Elegí un servicio primero', 'err');
    }
    if (action === 'load-image-url') this._loadImage(this.refs.imageUrl.value.trim());
    if (action === 'clear-image') this.setConfig({ image: '' });
    if (action === 'download') this.exportPNG();
    if (action === 'download-jpg') this.exportImage('jpeg');
    if (action === 'copy-config') {
      try { await navigator.clipboard.writeText(JSON.stringify(this.getConfig(), null, 2)); this._status('Config copiada al portapapeles', 'ok'); }
      catch { this._status('No se pudo copiar (permisos del navegador)', 'err'); }
    }
    if (action === 'reset') {
      this.setConfig({ ...DEFAULT_COPY, image: '', logoScale: 100, overlay: 62, focusX: 50, focusY: 50, imageZoom: 100, imageBW: false, grain: true, guides: false, features: [], mode: 'cuota', useServiceImage: true, beatsCatalog: false });
      this._status('Valores restaurados', 'ok');
    }
    if (action === 'save-calendar') {
      await this._guardarEnCalendario();
    }
    if (action === 'send-telegram') {
      await this._sendToTelegram();
    }
    if (action === 'paste-image-url') {
      try {
        const text = await navigator.clipboard.readText();
        this.refs.imageUrl.value = text.trim();
        this._loadImage(text.trim());
      } catch { this._status('Pegá la URL en el campo y tocá "Usar URL"', 'err'); }
    }
  }

  _onCanvasClick(e) {
    const s = this.state;
    const ctx = this.refs.canvas.getContext('2d');
    const rect = this.refs.canvas.getBoundingClientRect();
    const h = s.ratio === '4:5' ? 1350 : 1920;
    const x = (e.clientX - rect.left) / rect.width * W;
    const y = (e.clientY - rect.top) / rect.height * h;
    const k = h / 1920;
    const S = v => v * k;

    // Determine the effective CTA URL: use ctaUrl if set, otherwise fallback to web
    // If CTA is "Escuchar en Spotify" and no ctaUrl is set, try to use beat's spotifyUrl
    let effectiveCtaUrl = s.ctaUrl || s.web;
    if (s.cta === 'Escuchar en Spotify' && s.ctaUrl === '' && s.spotifyUrl) {
      effectiveCtaUrl = s.spotifyUrl;
    }
    const safeBottom = h - S(350);

    if (s.template === 'editorial' && s.cta && effectiveCtaUrl) {
      ctx.font = `700 ${S(34)}px ${FONT}`;
      const bw = ctx.measureText(s.cta).width + S(120);
      const bh = S(80);
      const by = safeBottom - S(80);
      const bx = S(90);
      if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) {
        window.open(effectiveCtaUrl, '_blank', 'noopener,noreferrer');
      }
    }
    if (s.template === 'impacto' && s.cta && effectiveCtaUrl) {
      ctx.font = `700 ${S(38)}px ${FONT}`;
      const bw = ctx.measureText(s.cta).width + S(120);
      const bh = S(90);
      const by = S(1320);
      const bx = W / 2 - bw / 2;
      if (x >= bx && x <= bx + bw && y >= by && y <= by + bh) {
        window.open(effectiveCtaUrl, '_blank', 'noopener,noreferrer');
      }
    }
    if (s.template === 'servicio-precio' && s.beatsCatalog && this._assets.beats?.length) {
      const contentBottom = (safeBottom - S(64)) - S(58);
      const catalogH = S(188);
      const catalogY = contentBottom - catalogH;
      if (x >= S(90) && x <= W - S(90) && y >= catalogY && y <= catalogY + catalogH) {
        window.open(BEATS_CATALOG_URL, '_blank', 'noopener,noreferrer');
        return;
      }
    }
    if (s.template === 'servicio-precio' && s.cta && effectiveCtaUrl) {
      // CTA como texto plano arriba del pie: solo el texto es clickeable (sin botón fantasma)
      const ctaY = safeBottom - S(64);
      if (x >= S(60) && x <= W - S(60) && y >= ctaY - S(34) && y <= ctaY + S(14)) {
        window.open(effectiveCtaUrl, '_blank', 'noopener,noreferrer');
      }
    }
    if (s.template === 'minimal' && s.cta && effectiveCtaUrl) {
      // Minimal template: CTA is text at bottom left, no button background
      // Click area around the CTA text
      ctx.font = `700 ${S(36)}px ${FONT}`;
      const cw = ctx.measureText(s.cta).width;
      const cx = S(90);
      const cy = safeBottom - S(75);
      const ch = S(48);
      if (x >= cx && x <= cx + cw && y >= cy - ch/2 && y <= cy + ch/2) {
        window.open(effectiveCtaUrl, '_blank', 'noopener,noreferrer');
      }
    }
  }

  _readFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      this.state.image = reader.result;
      this.refs.imageUrl.value = '';
      this._loadImage(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async _loadImage(src) {
    if (!src) { this._assets.image = null; this._render(); this._emit(); return; }
    try {
      this._assets.image = { img: await loadImage(src), tainted: false };
      this._status('Imagen lista', 'ok');
    } catch {
      try {
        this._assets.image = { img: await loadImage(src, false), tainted: true };
        this._status('Preview cargado sin CORS: no se podrá exportar con esta URL', 'err');
      } catch {
        this._assets.image = null;
        this._status('No se pudo cargar la imagen/URL', 'err');
      }
    }
    this._render();
    this._emit();
  }

  _isTainted() { return !!this._assets.image?.tainted; }

  _status(msg, type = '') {
    this.refs.status.textContent = msg;
    this.refs.status.className = 'status ' + type;
    clearTimeout(this._statusTimer);
    this._statusTimer = setTimeout(() => { this.refs.status.textContent = ''; this.refs.status.className = 'status'; }, 5000);
  }

  _syncInputs() {
    const s = this.state;
    for (const el of this.shadowRoot.querySelectorAll('[data-key]')) {
      const v = s[el.dataset.key];
      if (el.type === 'checkbox') el.checked = !!v;
      else el.value = v ?? '';
    }
    this.refs.imageUrl.value = /^https?:\/\//i.test(s.image) ? s.image : '';
    this.refs.overlayVal.textContent = s.overlay + '%';
    this.refs.zoomVal.textContent = s.imageZoom + '%';
    this.refs.logoScaleVal.textContent = s.logoScale + '%';
    this._applyThemeUI();
    this.refs.frame.style.aspectRatio = s.ratio === '4:5' ? '4 / 5' : '9 / 16';
    this.refs.guides.classList.toggle('on', !!s.guides);
  }

  _emit() {
    this.dispatchEvent(new CustomEvent('story:change', { detail: this.getConfig(), bubbles: true, composed: true }));
  }

  _grainPattern(ctx) {
    if (!this._grain) {
      const c = document.createElement('canvas'); c.width = c.height = 128;
      const g = c.getContext('2d');
      const data = g.createImageData(128, 128);
      for (let i = 0; i < data.data.length; i += 4) {
        const v = Math.random() * 255;
        data.data[i] = data.data[i + 1] = data.data[i + 2] = v;
        data.data[i + 3] = 22;
      }
      g.putImageData(data, 0, 0);
      this._grain = c;
    }
    return ctx.createPattern(this._grain, 'repeat');
  }

  _drawCover(ctx, img, h, fx, fy, zoom = 1) {
    const ir = img.width / img.height, tr = W / h;
    let sw, sh, sx, sy;
    if (ir > tr) { sh = img.height / zoom; sw = sh * tr; sx = (img.width - sw) * fx; sy = (img.height - sh) * fy; }
    else { sw = img.width / zoom; sh = sw / tr; sx = (img.width - sw) * fx; sy = (img.height - sh) * fy; }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, W, h);
  }

  _drawBrand(ctx, x, y, maxW, maxH, align) {
    const s = this.state;
    const mw = maxW * s.logoScale / 100, mh = maxH * s.logoScale / 100;
    const text = String(s.brand || '');
    let size = Math.min(mh, mw / 3.6);
    ctx.font = `700 ${size}px "${BRAND_FONT}", ${FONT}`;
    const measured = ctx.measureText(text).width;
    if (measured > mw) size *= mw / measured;
    ctx.font = `700 ${size}px "${BRAND_FONT}", ${FONT}`;
    ctx.textAlign = align; ctx.textBaseline = 'top';
    ctx.fillStyle = s.theme === 'dark' ? '#ffffff' : '#000000';
    ctx.fillText(text, x, y);
    return y + size;
  }

  // Sticker 3x2: etiqueta inclinada con borde claro, interior invertido y tipografía de marca.
  _drawPromoStamp(ctx, x, y, text, accent, inverse, dark, S) {
    const w = S(196), hh = S(88), r = S(16);
    ctx.save();
    ctx.translate(x + w / 2, y + hh / 2);
    ctx.rotate(-0.08);

    ctx.fillStyle = dark ? 'rgba(0,0,0,.55)' : 'rgba(0,0,0,.28)';
    roundRect(ctx, -w / 2 + S(6), -hh / 2 + S(10), w, hh, r); ctx.fill();

    ctx.fillStyle = accent;
    roundRect(ctx, -w / 2, -hh / 2, w, hh, r); ctx.fill();

    ctx.fillStyle = inverse;
    roundRect(ctx, -w / 2 + S(6), -hh / 2 + S(6), w - S(12), hh - S(12), r - S(4)); ctx.fill();

    ctx.fillStyle = accent;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `700 ${S(18)}px ${FONT}`;
    ctx.fillText('PROMO', 0, -hh / 2 + S(25));
    ctx.font = `700 ${S(54)}px "${BRAND_FONT}", ${FONT}`;
    ctx.fillText(String(text || ''), 0, S(10));
    ctx.restore();
  }

  _drawArrow(ctx, x, y, color, S) {
    const size = S(52);
    ctx.strokeStyle = color; ctx.lineWidth = Math.max(3, size * .1);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x + size, y);
    ctx.moveTo(x + size * .58, y - size * .34); ctx.lineTo(x + size, y); ctx.lineTo(x + size * .58, y + size * .34);
    ctx.stroke();
  }

  async _render() {
    const s = this.state;
    const ctx = this.refs.canvas.getContext('2d');
    const h = s.ratio === '4:5' ? 1350 : 1920;
    this.refs.canvas.height = h;
    const k = h / 1920;
    const S = v => v * k;
    const dark = s.theme !== 'light';
    const accent = dark ? '#ffffff' : '#111110';
    const inverse = dark ? '#000000' : '#ffffff';
    const txt = dark ? '#ffffff' : '#111110';
    const muted = dark ? 'rgba(255,255,255,.72)' : 'rgba(17,17,16,.68)';
    const flowOn = s.flow !== false;
    const palette = FLOW_PALETTES[dark ? 'dark' : 'light'];
    const pair = palette[0];
    const c0 = flowOn ? pair[0] : (dark ? '#0a0a0a' : '#f2f2f2');
    const c1 = flowOn ? pair[1] : c0;
    const o = clamp(s.overlay / 100, 0, 1);

    ctx.clearRect(0, 0, W, h);
    ctx.fillStyle = fade(ctx, 0, 0, W, 0, c0, c1, 1, 1, .58);
    ctx.fillRect(0, 0, W, h);

    if (this._assets.image?.img) {
      ctx.save();
      if (s.imageBW) ctx.filter = 'grayscale(1)';
      this._drawCover(ctx, this._assets.image.img, h, s.focusX / 100, s.focusY / 100, s.imageZoom / 100);
      ctx.restore();
    }

    ctx.fillStyle = fade(ctx, 0, 0, W, 0, c0, c1, o * .58, o * .58, .58);
    ctx.fillRect(0, 0, W, h);

    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, rgba(dark ? '#000000' : '#ffffff', o * .10));
    g.addColorStop(.5, rgba(dark ? '#000000' : '#ffffff', o * .03));
    g.addColorStop(1, rgba(dark ? '#000000' : '#ffffff', Math.min(.24, o * .18)));
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, h);

    const vig = ctx.createRadialGradient(W / 2, h * .42, 80, W / 2, h * .42, h * .78);
    vig.addColorStop(0, rgba(c0, 0));
    vig.addColorStop(1, rgba(c1, dark ? .12 + o * .18 : .12 + o * .22));
    ctx.fillStyle = vig; ctx.fillRect(0, 0, W, h);

    if (s.grain) { ctx.save(); ctx.globalAlpha = .5; ctx.fillStyle = this._grainPattern(ctx); ctx.fillRect(0, 0, W, h); ctx.restore(); }

    const safeTop = S(270);
    const safeBottom = h - S(350);

    // Shared glassmorphism style helpers
    const glassFill = dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.055)';
    const glassStroke = dark ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.12)';
    const glassStrokeW = Math.max(1, S(1.5));
    const txtColor = dark ? '#fafafa' : '#090909';
    const mutedColor = dark ? '#a3a3a3' : '#737373';
    const accentColor = dark ? '#ffffff' : '#000000';

    // Glass pill button
    const drawGlassPill = (ctx, text, x, y, maxW, fontSize, minSize, weight = 700) => {
      const pf = fitText(ctx, text, maxW, 1, fontSize, minSize, weight);
      ctx.font = `${weight} ${pf.size}px ${FONT}`;
      const pillW = ctx.measureText(pf.lines[0] || '').width + S(44);
      const pillH = S(48);
      ctx.save();
      ctx.shadowColor = dark ? 'rgba(255,255,255,.35)' : 'rgba(0,0,0,.2)';
      ctx.shadowBlur = S(18);
      ctx.fillStyle = accentColor;
      roundRect(ctx, x, y, pillW, pillH, pillH / 2); ctx.fill();
      ctx.restore();
      ctx.fillStyle = dark ? '#090909' : '#fafafa';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.font = `${weight} ${pf.size}px ${FONT}`;
      ctx.fillText(pf.lines[0] || '', x + S(22), y + pillH / 2);
      return pillH;
    };

    // Glass CTA button (full width clickable text) - supports multi-line
    const drawGlassCTA = (ctx, text, x, y, maxW) => {
      const cf = fitText(ctx, text, maxW, 2, S(27), S(17), 600);
      ctx.fillStyle = accentColor; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = `600 ${cf.size}px ${FONT}`;
      cf.lines.forEach((line, i) => {
        const lineY = y + i * cf.size * 1.2;
        ctx.fillText(line, x, lineY);
      });
      // Subtle underline under last line
      const lastLineY = y + (cf.lines.length - 1) * cf.size * 1.2;
      ctx.strokeStyle = accentColor;
      ctx.lineWidth = S(2);
      const textWidth = cf.size * (cf.lines[0]?.length || 0) * 0.5;
      ctx.beginPath(); ctx.moveTo(x - textWidth, lastLineY + S(6)); ctx.lineTo(x + textWidth, lastLineY + S(6)); ctx.stroke();
    };

    if (s.template === 'editorial') {
      // Dark glass background - no gradient bands
      ctx.fillStyle = dark ? '#090909' : '#fafafa';
      ctx.fillRect(0, 0, W, h);

      this._drawBrand(ctx, S(90), safeTop, S(330), S(120), 'left');

      // Headline
      const t = fitText(ctx, String(s.headline).toUpperCase(), S(890), 2, S(84), S(52), 800);
      const headY = safeTop + S(180);
      ctx.fillStyle = txtColor; ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = S(18);
      drawLines(ctx, t.lines, S(90), headY, t.size * 1.1, 'left');
      ctx.shadowBlur = 0;
      if (s.promo) this._drawPromoStamp(ctx, W - S(90) - S(196), headY - t.size - S(110), s.promoText, accentColor, dark ? '#090909' : '#fafafa', dark, S);

      const subY = headY + (t.lines.length - 1) * t.size * 1.1 + S(70);
      const st = fitText(ctx, s.subline, S(860), 2, S(32), S(24), 400);
      ctx.fillStyle = mutedColor; drawLines(ctx, st.lines, S(90), subY, st.size * 1.28, 'left');

      // Glass CTA as text (no ghost button) - editorial: only if explicit ctaText provided
      if (s.cta && s.ctaText) {
        const ctaY = safeBottom - S(64);
        drawGlassCTA(ctx, s.ctaText, W / 2, ctaY, S(850));
      }

      // Footer: info de servicio + web (fuera de zona segura)
      const footY = safeBottom + S(40);
      const servicioFooter = 'Pago seguro  ·  Entrega  ·  Formato WAV';
      drawHandle(ctx, servicioFooter, padX, footY, S(23), 'left', mutedColor, 600);
      if (s.web) {
        ctx.fillStyle = mutedColor; ctx.font = `500 ${S(22)}px ${FONT}`;
        ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(s.web, W - padX, footY);
      }
    }

    if (s.template === 'impacto') {
      // Dark glass background
      ctx.fillStyle = dark ? '#090909' : '#fafafa';
      ctx.fillRect(0, 0, W, h);

      this._drawBrand(ctx, W / 2, safeTop + S(20), S(460), S(140), 'center');

      const t = fitText(ctx, String(s.headline).toUpperCase(), S(900), 3, S(116), S(64), 800);
      const headY = S(720);
      ctx.fillStyle = txtColor; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = S(26);
      drawLines(ctx, t.lines, W / 2, headY, t.size * 1.1, 'center');
      ctx.shadowBlur = 0;
      if (s.promo) this._drawPromoStamp(ctx, W - S(90) - S(196), headY - t.size - S(110), s.promoText, accentColor, dark ? '#090909' : '#fafafa', dark, S);

      const subY = headY + (t.lines.length - 1) * t.size * 1.1 + S(70);
      const st = fitText(ctx, s.subline, S(850), 2, S(40), S(28), 400);
      ctx.fillStyle = mutedColor; drawLines(ctx, st.lines, W / 2, subY, st.size * 1.3, 'center');

      // Glass CTA as text (no ghost button) - editorial: only if explicit ctaText provided
      if (s.cta && s.ctaText) {
        const ctaY = safeBottom - S(64);
        drawGlassCTA(ctx, s.ctaText, W / 2, ctaY, S(850));
      }

      const contact = [s.web, s.footer].filter(Boolean).join('  ·  ');
      if (contact) {
        const ct = fitText(ctx, contact, S(900), 1, S(28), S(22), 600);
        drawHandle(ctx, s.footer || '', W / 2, S(1550), ct.size, 'center', mutedColor, 600, s.web ? `${s.web}  ·  ` : '');
      }
    }

    if (s.template === 'servicio-precio') {
      const P = s.precio || null;
      const mode = s.mode || 'cuota';
      const isTotal = mode === 'total';
      const isPromo = mode === 'promo3x2';
      const padX = S(90);
      const maxW = W - padX * 2;
      const ctaY = safeBottom - S(64);
      const contentBottom = ctaY - S(58);
      const showCatalog = Boolean(s.beatsCatalog && this._assets.beats?.length);
      const catalogH = S(188);
      const catalogY = contentBottom - catalogH;
      const featuresBottom = showCatalog ? catalogY - S(26) : contentBottom;

      // --- Marca + sitio web ---
      this._drawBrand(ctx, padX, safeTop, S(330), S(110), 'left');
      if (s.web) {
        const wf = fitText(ctx, s.web, S(430), 1, S(24), S(18), 600);
        ctx.fillStyle = muted; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
        ctx.font = `600 ${wf.size}px ${FONT}`;
        ctx.fillText(wf.lines[0] || '', W - padX, safeTop + S(46));
      }

      let cursorY = safeTop + S(156);

      // --- Badge superior (caption / promo / total) ---
      let badge = s.eyebrow;
      if (!badge) {
        if (isTotal) {
          const svcId = s.servicioId || '';
          if (svcId === 'clases-de-produccion-musical') badge = 'APRENDÉ A TOCAR, PRODUCIR, GRABAR Y MEZCLAR';
          else badge = 'AGENDA ABIERTA';
        } else if (isPromo) badge = s.promoText || 'PROMO 3×2 · 3 HORAS';
        else if (s.promo) badge = s.promoText;
      }
      badge = String(badge || '').trim().toUpperCase();
      if (badge) {
        const bf = fitText(ctx, badge, maxW - S(52), 1, S(21), S(14), 700);
        ctx.font = `700 ${bf.size}px ${FONT}`;
        const bw = Math.min(maxW, ctx.measureText(bf.lines[0] || '').width + S(44));
        const bh = S(48);
        ctx.fillStyle = dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.08)';
        roundRect(ctx, padX, cursorY, bw, bh, bh / 2); ctx.fill();
        ctx.fillStyle = accent; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(bf.lines[0] || '', padX + S(22), cursorY + bh / 2);
        cursorY += bh + S(26);
      }

      // --- Titular ---
      const t = fitText(ctx, String(s.headline || '').toUpperCase(), maxW, 2, S(82), S(46), 900);
      ctx.fillStyle = txt; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.font = `900 ${t.size}px ${FONT}`;
      t.lines.forEach((ln, i) => ctx.fillText(ln, padX, cursorY + i * t.size * 1.04));
      cursorY += t.lines.length * t.size * 1.04 + S(34);

      // helpers de la plantilla
      const drawStrike = (text, x, y, maxWidth) => {
        const f = fitText(ctx, text, maxWidth, 1, S(22), S(14), 500);
        const shown = f.lines[0] || '';
        ctx.fillStyle = muted; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.font = `500 ${f.size}px ${FONT}`;
        ctx.fillText(shown, x, y);
        const lw = ctx.measureText(shown).width;
        ctx.strokeStyle = muted; ctx.lineWidth = Math.max(1.5, S(2));
        ctx.beginPath();
        ctx.moveTo(x, y + f.size * 0.62); ctx.lineTo(x + lw, y + f.size * 0.62);
        ctx.stroke();
        return f.size;
      };
      const drawSaveCard = (cx, cy, cardW, cardH) => {
        ctx.fillStyle = dark ? 'rgba(255,255,255,.06)' : 'rgba(0,0,0,.05)';
        roundRect(ctx, cx, cy, cardW, cardH, S(20)); ctx.fill();
        ctx.strokeStyle = accent; ctx.lineWidth = Math.max(2, S(2.5));
        roundRect(ctx, cx, cy, cardW, cardH, S(20)); ctx.stroke();

        ctx.textAlign = 'center'; ctx.textBaseline = 'top';
        ctx.fillStyle = muted; ctx.font = `700 ${S(16)}px ${FONT}`;
        ctx.fillText('AHORRÁS', cx + cardW / 2, cy + S(16));

        const saveAmt = P.ahorroIndividual || P.ahorro;
        const sf = fitText(ctx, saveAmt, cardW - S(32), 1, S(40), S(26), 800);
        ctx.fillStyle = accent; ctx.font = `800 ${sf.size}px ${FONT}`;
        ctx.fillText(sf.lines[0] || '', cx + cardW / 2, cy + S(38));

        const subTxt = P.ahorroIndividualPct
          ? `${P.ahorroIndividualPct}% OFF vs. por separado`
          : `${P.ahorroPct || 0}% OFF ${isPromo ? 'vs. 3 horas sin promo' : 'vs. precio de lista'}`;
        const subF = fitText(ctx, subTxt, cardW - S(24), 1, S(17), S(11), 600);
        ctx.fillStyle = muted; ctx.font = `600 ${subF.size}px ${FONT}`;
        ctx.fillText(subF.lines[0] || '', cx + cardW / 2, cy + S(96));
      };

      // --- Bloque de precio ---
      if (P) {
        const hasSaveCard = Boolean(P.ahorroIndividual || P.ahorro);
        const cardW = S(310), cardH = S(132);
        const showSave = !isTotal && hasSaveCard;
        const mainMaxW = isPromo && showSave ? maxW - cardW - S(32) : maxW;
        const main = s.precioLine || (P.cuota ? `${P.cuota} × ${P.cuotas}` : '');
        const priceY = cursorY;

        if (main) {
          const mf = fitText(ctx, main, mainMaxW, 1, S(78), S(40), 900);
          ctx.fillStyle = accent; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.font = `900 ${mf.size}px ${FONT}`;
          ctx.fillText(mf.lines[0] || '', padX, priceY);
        }

        const drawIssuesPill = (label, totalSuffix) => {
          const pf = fitText(ctx, label, maxW * 0.62, 1, S(24), S(16), 700);
          ctx.font = `700 ${pf.size}px ${FONT}`;
          const pillW = ctx.measureText(pf.lines[0] || '').width + S(44);
          const pillH = S(48);
          ctx.save();
          ctx.shadowColor = dark ? 'rgba(255,255,255,.45)' : 'rgba(0,0,0,.25)';
          ctx.shadowBlur = S(18);
          ctx.fillStyle = accent;
          roundRect(ctx, padX, yPill, pillW, pillH, pillH / 2); ctx.fill();
          ctx.restore();
          ctx.fillStyle = inverse; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `700 ${pf.size}px ${FONT}`;
          ctx.fillText(pf.lines[0] || '', padX + S(22), yPill + pillH / 2);
          if (totalSuffix) {
            ctx.fillStyle = muted; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.font = `500 ${S(22)}px ${FONT}`;
            ctx.fillText(totalSuffix, padX + pillW + S(16), yPill + pillH / 2);
          }
          return pillH;
        };

        let y = priceY + S(96);
        let yPill = y;
        let legal = '';

        if (isTotal) {
          // Total sin más: precio total grande + 3 cuotas sin interés, sin contado ni ahorro.
          const pillH = drawIssuesPill(`${P.cuotas || 3} cuotas sin interés de ${P.cuota}`, '');
          yPill += pillH + S(22);
          y = yPill;
          legal = `Precio total ${P.totalCuotas} · CFTEA ${P.cft ?? 0}%`;
        } else if (isPromo) {
          // Promo 3×2 de horas: precio final + 3 cuotas sin interés + referencia sin promo y ahorro.
          const pillH = drawIssuesPill(`${P.cuotas || 3} cuotas sin interés`, `(Total ${P.totalCuotas})`);
          yPill += pillH + S(28);
          const rowY = yPill;
          const cardX = W - padX - cardW;
          const leftMaxW = showSave ? cardX - padX - S(24) : maxW;
          if (P.antes) drawStrike(`3 horas sin promo ${P.antes}`, padX, rowY + S(2), leftMaxW);
          if (showSave) drawSaveCard(cardX, rowY - S(4), cardW, cardH);
          y = Math.max(rowY + S(46), showSave ? rowY - S(4) + cardH + S(8) : rowY + S(50));
          legal = 'Promo 3×2 · 3 horas por el precio de 2';
        } else {
          // Cuota: solo píldora "N cuotas sin interés + Total". Sin tachado ni ahorro.
          const pillH = drawIssuesPill(`${P.cuotas || 3} cuotas sin interés`, P.totalCuotas ? `(Total ${P.totalCuotas})` : '');
          yPill += pillH + S(28);
          y = yPill;
          legal = `CFTEA ${P.cft ?? 0}% · ${P.cuotas} cuotas sin interés`;
        }

        ctx.fillStyle = muted; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.font = `500 ${S(18)}px ${FONT}`;
        ctx.fillText(legal, padX, y);
        cursorY = y + S(42);
      } else if (s.precioLine) {
        ctx.fillStyle = accent; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.font = `800 ${S(64)}px ${FONT}`;
        ctx.fillText(s.precioLine, padX, cursorY);
        cursorY += S(96);
      }

      // --- Divisoria ---
      ctx.strokeStyle = dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.10)';
      ctx.lineWidth = Math.max(1, S(1.5));
      ctx.beginPath(); ctx.moveTo(padX, cursorY); ctx.lineTo(W - padX, cursorY); ctx.stroke();
      cursorY += S(26);

      // --- Incluye ---
      const features = (Array.isArray(s.features) ? s.features : []).map((f) => String(f || '').trim()).filter(Boolean).slice(0, 4);
      if (features.length && cursorY < featuresBottom - S(40)) {
        ctx.fillStyle = accent; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.font = `700 ${S(22)}px ${FONT}`;
        ctx.fillText('Incluye:', padX, cursorY);
        cursorY += S(34);
        features.forEach((f) => {
          if (cursorY > featuresBottom - S(24)) return;
          const fl = fitText(ctx, f, maxW - S(26), 1, S(20), S(13), 500);
          ctx.fillStyle = accent;
          ctx.beginPath(); ctx.arc(padX + S(7), cursorY + S(12), S(4.5), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = txt; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.font = `500 ${fl.size}px ${FONT}`;
          ctx.fillText(fl.lines[0] || '', padX + S(24), cursorY);
          cursorY += S(31);
        });
      }

      // --- Catálogo de beats (no invasivo, dentro de la zona segura) ---
      if (showCatalog) {
        const beats = this._assets.beats.slice(0, 7);
        const cX = padX, cY = catalogY, cW = maxW, cH = catalogH;
        ctx.fillStyle = dark ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.055)';
        roundRect(ctx, cX, cY, cW, cH, S(22)); ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(255,255,255,.16)' : 'rgba(0,0,0,.12)';
        ctx.lineWidth = Math.max(1, S(1.5));
        roundRect(ctx, cX, cY, cW, cH, S(22)); ctx.stroke();

        ctx.fillStyle = accent; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.font = `700 ${S(21)}px ${FONT}`;
        ctx.fillText('Ver beats en www.elbunker.com.ar', cX + S(22), cY + S(17));
        ctx.textAlign = 'right';
        ctx.fillText('→', cX + cW - S(22), cY + S(17));

        const n = beats.length;
        const gap = S(10), thumb = S(114);
        const totalW = n * thumb + Math.max(0, n - 1) * gap;
        const startX = cX + (cW - totalW) / 2;
        const rowY = cY + S(52);
        beats.forEach((b, i) => {
          const bx = startX + i * (thumb + gap);
          ctx.save();
          roundRect(ctx, bx, rowY, thumb, thumb, S(14)); ctx.clip();
          const img = b.img;
          // Crop center square (cover), then draw slightly larger (1.05x) to hide any edge artifacts/black bars
          const ir = img.width / img.height;
          let sx = 0, sy = 0, sw = img.width, sh = img.height;
          if (ir > 1) { sw = sh = img.height; sx = (img.width - sw) / 2; } else { sw = sh = img.width; sy = (img.height - sh) / 2; }
          const zoom = 1.05;
          const dw = thumb * zoom, dh = thumb * zoom;
          const dx = bx - (dw - thumb) / 2;
          const dy = rowY - (dh - thumb) / 2;
          ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
          ctx.restore();
          ctx.strokeStyle = dark ? 'rgba(255,255,255,.18)' : 'rgba(0,0,0,.14)';
          ctx.lineWidth = Math.max(1, S(1.5));
          roundRect(ctx, bx, rowY, thumb, thumb, S(14)); ctx.stroke();
        });
      }

      // --- CTA como texto plano (sin botón fantasma) ---
      const keyword = s.keyword || 'INFO';
      const ctaText = s.ctaText || `Mandá "${keyword}" por DM y reservá tu fecha`;
      const ct = fitText(ctx, ctaText, maxW, 1, S(27), S(17), 600);
      ctx.fillStyle = accent; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.font = `600 ${ct.size}px ${FONT}`;
      ctx.fillText(ct.lines[0] || '', W / 2, ctaY);

      // --- Pie: info de servicio + web (fuera de zona segura) ---
      const footY = safeBottom + S(40); // Más separación de la zona segura
      const servicioFooter = 'Pago seguro  ·  Entrega  ·  Formato WAV';
      drawHandle(ctx, servicioFooter, padX, footY, S(23), 'left', muted, 600);
      if (s.web) {
        ctx.fillStyle = muted; ctx.font = `500 ${S(22)}px ${FONT}`;
        ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(s.web, W - padX, footY);
      }
    } else if (s.template === 'minimal') {
      // Dark glass background
      ctx.fillStyle = dark ? '#090909' : '#fafafa';
      ctx.fillRect(0, 0, W, h);

      this._drawBrand(ctx, W - S(90), safeTop, S(320), S(110), 'right');
      const contact = [s.web, s.footer].filter(Boolean).join('  ·  ');
      if (contact) {
        const ct = fitText(ctx, contact, S(520), 1, S(26), S(20), 500);
        drawHandle(ctx, s.footer || '', S(90), safeTop + S(55), ct.size, 'left', mutedColor, 500, s.web ? `${s.web}  ·  ` : '');
      }
      const t = fitText(ctx, String(s.headline).toUpperCase(), S(900), 3, S(92), S(54), 750);
      const headY = S(520);
      ctx.fillStyle = txtColor; ctx.shadowColor = 'rgba(0,0,0,.22)'; ctx.shadowBlur = S(16);
      drawLines(ctx, t.lines, S(90), headY, t.size * 1.12, 'left');
      ctx.shadowBlur = 0;
      if (s.promo) this._drawPromoStamp(ctx, S(90), headY - t.size - S(82), s.promoText, accentColor, dark ? '#090909' : '#fafafa', dark, S);
      const subY = headY + (t.lines.length - 1) * t.size * 1.12 + S(60);
      const st = fitText(ctx, s.subline, S(880), 3, S(36), S(26), 400);
      ctx.fillStyle = mutedColor; drawLines(ctx, st.lines, S(90), subY, st.size * 1.3, 'left');

      // Glass CTA as text (no ghost button) - minimal: only if explicit ctaText
      if (s.cta && s.ctaText) {
        const ctaY = safeBottom - S(64);
        drawGlassCTA(ctx, s.ctaText, S(90) + S(400), ctaY, S(700));
      }
    } else if (s.template === 'canciones-grid') {
      // Grid de canciones (portadas de lanzamientos)
      if (!s.songsGrid) return;

      // Dark background
      ctx.fillStyle = dark ? '#090909' : '#fafafa';
      ctx.fillRect(0, 0, W, h);

      // Brand
      this._drawBrand(ctx, S(90), safeTop, S(330), S(110), 'left');

      // Grid title
      if (s.songsGridTitle) {
        const t = fitText(ctx, String(s.songsGridTitle).toUpperCase(), S(850), 1, S(64), S(36), 800);
        const titleY = safeTop + S(150);
        ctx.fillStyle = txtColor; ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = S(16);
        drawLines(ctx, t.lines, S(90), titleY, t.size * 1.1, 'left');
        ctx.shadowBlur = 0;
      }

      // Grid subtitle
      if (s.songsGridSubtitle) {
        const st = fitText(ctx, s.songsGridSubtitle, S(850), 1, S(28), S(20), 400);
        const subY = safeTop + S(220);
        ctx.fillStyle = mutedColor; drawLines(ctx, st.lines, S(90), subY, st.size * 1.3, 'left');
      }

      // Fetch songs if not already loaded
      if (!this._songsGridPromise) {
        this._songsGridPromise = this._loadSongsGrid();
      }
      const songs = this._assets.songsGrid || [];

      if (songs.length > 0) {
        const count = Math.min(s.songsGridCount || 12, songs.length);
        const cols = Math.min(s.songsGridCols || 4, 5);
        const rows = Math.ceil(count / cols);
        const gap = S(16);
        const thumb = Math.floor((W - S(90) * 2 - gap * (cols - 1)) / cols);
        const startX = S(90);
        const startY = safeTop + S(270);

        for (let i = 0; i < count; i++) {
          const col = i % cols;
          const row = Math.floor(i / cols);
          const x = startX + col * (thumb + gap);
          const y = startY + row * (thumb + gap + (s.songsGridShowTitle ? S(32) : 0));
          const song = songs[i];

          ctx.save();
          roundRect(ctx, x, y, thumb, thumb, S(12)); ctx.clip();
          
          if (song.img) {
            const img = song.img;
            const ir = img.width / img.height;
            let sx = 0, sy = 0, sw = img.width, sh = img.height;
            if (ir > 1) { sw = sh = img.height; sx = (img.width - sw) / 2; } 
            else { sw = sh = img.width; sy = (img.height - sh) / 2; }
            const zoom = 1.05;
            const dw = thumb * zoom, dh = thumb * zoom;
            const dx = x - (dw - thumb) / 2;
            const dy = y - (dh - thumb) / 2;
            ctx.drawImage(img, sx, sy, sw, sh, dx, dy, dw, dh);
          } else {
            // Placeholder
            ctx.fillStyle = dark ? '#1a1a1a' : '#e5e5e5';
            ctx.fillRect(x, y, thumb, thumb);
          }
          ctx.restore();

          // Border
          ctx.strokeStyle = dark ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.1)';
          ctx.lineWidth = Math.max(1, S(1));
          roundRect(ctx, x, y, thumb, thumb, S(12)); ctx.stroke();

          // Title under thumbnail
          if (s.songsGridShowTitle && song.title) {
            const tt = fitText(ctx, song.title, thumb - S(8), 1, S(13), S(10), 500);
            ctx.fillStyle = mutedColor; ctx.textAlign = 'center'; ctx.textBaseline = 'top';
            ctx.font = `500 ${tt.size}px ${FONT}`;
            ctx.fillText(tt.lines[0] || '', x + thumb / 2, y + thumb + S(6));
          }
        }
      } else {
        // Loading/empty state
        ctx.fillStyle = mutedColor; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `500 ${S(24)}px ${FONT}`;
        ctx.fillText('Cargando canciones...', W / 2, h / 2);
      }

      // CTA - solo si explicit ctaText
      if (s.cta && s.ctaText) {
        const ctaY = safeBottom - S(64);
        drawGlassCTA(ctx, s.ctaText, W / 2, ctaY, S(850));
      }

      // Footer
      if (s.web) {
        ctx.fillStyle = mutedColor; ctx.font = `500 ${S(22)}px ${FONT}`;
        ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
        ctx.fillText(s.web, W - S(90), safeBottom + S(40));
      }
    }
  }
}

if (!customElements.get('ig-story-composer')) customElements.define('ig-story-composer', IgStoryComposer);

// Expose class globally for offscreen rendering from other apps
if (typeof window !== 'undefined') {
  window.IgStoryComposer = IgStoryComposer;
}

export default IgStoryComposer;
