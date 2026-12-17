// <ig-calendar>: calendario comercial de El Búnker. Sin dependencias.
import { SERVICIOS as SERVICIOS_LOCAL, formatearPrecio } from '../ig-story/services.config.js';

const KEY = 'ig-calendar:v1';
const PENDING = 'ig-calendar:pending';
const PACK = 'mezcla-mastering';

// Ajuste de marketing: % de descuento sobre el precio real pagando contado.
// El precio base sale de la BD (bunker.service_catalog.base_price_ars).
const DESCUENTO_CONTADO = 0.10;
const CUOTAS_SIN_INTERES = 3;

// Lista activa: empieza con la config local y se reemplaza por la BD si responde.
let SERVICIOS = SERVICIOS_LOCAL;

/** Trae los servicios reales de /api/services (Neon) y los adapta al formato del calendario.
 *  Devuelve 'db' (precios reales), 'empty-db' (BD conectada pero sin filas visibles) o 'config' (fallback local). */
export async function cargarServiciosDelBunker() {
  try {
    const r = await fetch('/api/services', { cache: 'no-store' });
    const data = await r.json();
    if (data.source === 'db' && (!Array.isArray(data.services) || !data.services.length)) {
      return 'empty-db';
    }
    if (data.source === 'db' && Array.isArray(data.services) && data.services.length) {
      SERVICIOS = data.services.map((s) => {
        const precio = Math.round(Number(s.precio) || 0);
        const cuotas = CUOTAS_SIN_INTERES;
        const totalCuotas = precio; // 3 cuotas sin interés: el total es el precio real de la BD
        const cuota = Math.round(totalCuotas / cuotas);
        const contado = Math.round(precio * (1 - DESCUENTO_CONTADO));
        return {
          id: s.id,
          nombre: s.nombre,
          slug: s.id,
          icon: '🎛️',
          descripcion: (s.inclusions || []).slice(0, 4).join(' · '),
          precios: { contado, cuotas, cuota, totalCuotas, ahorro: totalCuotas - contado, moneda: s.moneda || 'ARS' },
          caracteristicas: (s.inclusions || []).slice(0, 5),
          template: {
            headline: s.nombre,
            subline: (s.inclusions || [])[0] || '',
            cta: 'Quiero más info',
            promoText: `${cuotas} cuotas sin interés`,
            template: 'servicio-precio',
            theme: 'dark',
          },
        };
      });
      return 'db';
    }
  } catch {
    // Sin BD o sin conexión: se usan los precios locales de services.config.js
  }
  return 'config';
}

// [mes-día, título, texto, servicio, días de anticipo]
const FECHAS = [
  ['01-23', 'Día Nacional del Músico', 'Feliz día a quienes hacen música.'],
  ['02-12', 'San Valentín', 'Regalá una canción.'],
  ['03-08', 'Vuelta a la facu', 'Estudiantes: una revisión extra en tu mezcla.', 'mezcla'],
  ['05-10', 'Hot Sale', 'Hot Sale en el estudio.', PACK, 7],
  ['06-18', 'Día del Padre', 'Regalá una gift card de grabación.'],
  ['06-30', 'Promo aguinaldo', 'Hasta el 7 de julio.', 'produccion'],
  ['07-20', 'Día del Amigo', 'Vengan de a dos.', PACK, 5],
  ['09-21', 'Día del Estudiante', 'Feliz primavera.'],
  ['10-15', 'Día de la Madre', 'Regalá una canción dedicada.', 'produccion', 14],
  ['11-01', 'Cyber Week', 'Cyber Week en el estudio.', PACK, 7],
  ['11-26', 'Black Friday', 'Solo hoy.', 'mezcla', 3],
  ['12-18', 'Gift cards de fin de año', 'Hasta el 24.', PACK],
  ['12-27', 'Gracias', 'Gracias por confiar este año.'],
];

function generar(year) {
  const out = [];
  const add = (fecha, titulo, texto, servicio = '', tipo = 'fecha') => out.push({
    id: `${fecha}-${titulo}`, scheduled_at: `${fecha}T18:00:00-03:00`, tipo, titulo,
    caption: texto, servicio, off: 0, estado: 'borrador', media_url: '', ig_media_id: null,
  });
  for (const [md, titulo, texto, servicio, antes] of FECHAS) {
    add(`${year}-${md}`, titulo, texto, servicio);
    if (antes) {
      const d = new Date(`${year}-${md}T12:00Z`);
      d.setUTCDate(d.getUTCDate() - antes);
      add(d.toISOString().slice(0, 10), `Anticipo: ${titulo}`, `Se viene ${titulo}.`);
    }
  }
  for (let m = 1; m <= 12; m++) {
    const dia = m === 11 ? '05' : '01';
    add(`${year}-${String(m).padStart(2, '0')}-${dia}`, 'Agenda abierta', 'Abrimos la agenda del mes.', PACK, 'agenda');
  }
  return out;
}

// CFT efectivo anual: supone 1ª cuota a 30 días, sin gastos ni impuestos extra. Verificalo antes de publicar.
export function cftea(contado, cuota, n) {
  if (cuota * n <= contado) return 0;
  let lo = 0, hi = 1;
  for (let i = 0; i < 60; i++) {
    const r = (lo + hi) / 2;
    if (cuota * (1 - (1 + r) ** -n) / r > contado) lo = r; else hi = r;
  }
  return Math.round(((1 + lo) ** 12 - 1) * 100);
}

// Precio según descuento. Sale de services.config.js (única fuente de precios).
export function precioDe(post) {
  const s = SERVICIOS.find((x) => x.id === post.servicio);
  if (!s) return null;
  const k = 1 - (post.off || 0) / 100;
  const { contado, cuotas, totalCuotas, moneda } = s.precios;
  const c = Math.round(contado * k), q = Math.round((totalCuotas * k) / cuotas);
  const f = (v) => formatearPrecio(v, moneda);
  return { servicio: s.nombre, off: post.off || 0, cuotas, antes: f(contado), contado: f(c),
    cuota: f(q), total: f(q * cuotas), cft: cftea(c, q, cuotas) };
}

export const VARIANTES = {
  cuota: 'A · Cuota protagonista',
  contado: 'B · Precio ancla',
  bono: 'C · Bono incluido',
};

// Lo que recibe <ig-story-composer>.setConfig()
export function plantillaDe(post) {
  const p = precioDe(post);
  const v = post.variante || 'cuota';
  const base = SERVICIOS.find((x) => x.id === post.servicio)?.template;
  const out = { headline: post.titulo, subline: post.caption, cta: base?.cta || 'Escribinos',
    promo: false, promoText: '', template: 'editorial', ratio: '4:5', precio: p };
  if (!p) return out;
  // Si hay cuotas, siempre van juntos: contado, cuotas, total y CFTEA.
  const legal = `Contado ${p.contado} · ${p.cuotas} cuotas de ${p.cuota} · Total ${p.total} · CFTEA ${p.cft}%`;
  if (v === 'cuota') {
    out.headline = `${p.cuotas} cuotas de ${p.cuota}`;
    out.subline = `${p.servicio}. ${legal}`;
  } else if (v === 'contado') {
    out.headline = `${p.servicio} ${p.contado}`;
    out.subline = p.off ? `Antes ${p.antes}. ${legal}` : legal;
  } else {
    out.headline = post.bono || 'Portada incluida';
    out.subline = `Con tu ${p.servicio}. ${legal}`;
  }
  out.promo = Boolean(p.off);
  out.promoText = p.off ? `${p.off}% OFF` : '';
  return out;
}

// Llamar en la página del compositor
export function aplicarPendiente(composer) {
  const raw = sessionStorage.getItem(PENDING);
  if (!raw) return;
  sessionStorage.removeItem(PENDING);
  composer.setConfig(JSON.parse(raw));
}

const CSS = `
:host{display:block;max-width:760px;margin:auto;padding:16px;color:#fafafa;font:14px "Segoe UI",system-ui,sans-serif;color-scheme:dark}
h2{font:700 28px VertigoFLF,"Segoe UI",sans-serif;margin:0;flex:1;text-transform:capitalize}
header,.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
button,select,input,textarea,.file{font:inherit;color:#fafafa;background:#121215;border:1px solid rgba(255,255,255,.18);border-radius:9px;padding:8px 12px;cursor:pointer}
input[type=number]{width:80px}
:focus-visible{outline:2px solid #ec4899}
article{background:#0d0d0f;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px;margin-top:10px;display:grid;gap:8px}
article.agenda{border-left:3px solid #ec4899}
textarea{width:100%;box-sizing:border-box}
.precio{color:#a3a3a3}.precio b{color:#ec4899;font-size:18px}
.main{background:#fafafa;color:#090909;font-weight:700}`;

const h = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kids);
  return e;
};

class IgCalendar extends HTMLElement {
  connectedCallback() {
    if (this.shadowRoot) return;
    this.attachShadow({ mode: 'open' });
    const hoy = new Date();
    this.year = Number(this.getAttribute('year')) || (hoy.getMonth() === 11 ? hoy.getFullYear() + 1 : hoy.getFullYear());
    this.mes = 0;
    try { this.edits = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { this.edits = {}; }
    this.render();
    // Precios reales de la BD: re-renderiza cuando llegan
    cargarServiciosDelBunker().then((estado) => {
      this._estadoServicios = estado;
      if (this.shadowRoot) this.render();
    });
  }

  get posts() {
    return generar(this.year)
      .map((p) => ({ ...p, ...this.edits[p.id] }))
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  }

  set_(id, patch) {
    this.edits[id] = { ...this.edits[id], ...patch };
    localStorage.setItem(KEY, JSON.stringify(this.edits));
  }

  abrir(post) {
    const config = plantillaDe(post);
    const ev = new CustomEvent('calendar:open', { detail: { post, config }, cancelable: true, bubbles: true, composed: true });
    if (!this.dispatchEvent(ev)) return;
    sessionStorage.setItem(PENDING, JSON.stringify(config));
    location.href = this.getAttribute('composer-url') || '/historia';
  }

  exportar() {
    const data = this.posts.map((p) => ({ ...p, plantilla: plantillaDe(p) }));
    const a = h('a', {
      href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })),
      download: `calendario-${this.year}.json`,
    });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  card(p) {
    const cambiar = (patch) => { this.set_(p.id, patch); this.render(); };
    const precio = precioDe(p);
    const select = h('select', { ariaLabel: 'Servicio', onchange: (e) => cambiar({ servicio: e.target.value }) },
      h('option', { value: '', textContent: 'Sin precio' }),
      ...SERVICIOS.map((s) => h('option', { value: s.id, textContent: s.nombre })));
    select.value = p.servicio;
    const variante = h('select', { ariaLabel: 'Variante', onchange: (e) => cambiar({ variante: e.target.value }) },
      ...Object.entries(VARIANTES).map(([value, textContent]) => h('option', { value, textContent })));
    variante.value = p.variante || 'cuota';
    const numero = (campo, texto) => h('label', {}, `${texto} `, h('input', { type: 'number', min: 0, value: p[campo] || 0,
      onchange: (e) => cambiar({ [campo]: Number(e.target.value) || 0 }) }));
    const vista = plantillaDe(p);
    return h('article', { className: p.tipo },
      h('strong', { textContent: p.titulo }),
      h('div', { className: 'row' },
        h('input', { type: 'datetime-local', ariaLabel: 'Fecha', value: p.scheduled_at.slice(0, 16),
          onchange: (e) => e.target.value && cambiar({ scheduled_at: `${e.target.value}:00-03:00` }) }),
        select,
        h('input', { type: 'number', min: 0, max: 90, value: p.off, ariaLabel: '% de descuento',
          onchange: (e) => cambiar({ off: Math.min(90, Math.max(0, Number(e.target.value) || 0)) }) }),
        h('span', { textContent: '% off' })),
      h('textarea', { rows: 2, value: p.caption, ariaLabel: 'Texto', onchange: (e) => this.set_(p.id, { caption: e.target.value }) }),
      h('div', { className: 'row' }, variante,
        p.variante === 'bono' ? h('input', { value: p.bono || 'Portada incluida', ariaLabel: 'Bono', onchange: (e) => cambiar({ bono: e.target.value }) }) : ''),
      precio ? h('div', { className: 'precio' }, h('b', { textContent: vista.headline }), h('div', { textContent: vista.subline })) : '',
      h('div', { className: 'row' }, numero('consultas', 'Consultas'), numero('ventas', 'Ventas')),
      h('div', { className: 'row' },
        h('button', { textContent: p.estado === 'aprobado' ? 'Aprobado ✓' : 'Aprobar',
          onclick: () => cambiar({ estado: p.estado === 'aprobado' ? 'borrador' : 'aprobado' }) }),
        h('button', { className: 'main', textContent: 'Abrir en plantilla', onclick: () => this.abrir(p) })));
  }

  render() {
    const mm = `${this.year}-${String(this.mes + 1).padStart(2, '0')}`;
    const nombre = new Date(this.year, this.mes, 1).toLocaleDateString('es-AR', { month: 'long', year: 'numeric' });
    const mover = (n) => { this.mes = (this.mes + n + 12) % 12; this.render(); };
    const resumen = Object.entries(VARIANTES).map(([k, nombreV]) => {
      const de = this.posts.filter((p) => p.servicio && (p.variante || 'cuota') === k);
      const total = (c) => de.reduce((t, p) => t + (p[c] || 0), 0);
      return `${nombreV}: ${total('consultas')} consultas, ${total('ventas')} ventas`;
    }).join(' | ');
    const aviso = this._estadoServicios === 'empty-db'
      ? h('p', { style: 'margin:10px 0;padding:10px 14px;border:1px solid #f87171;border-radius:10px;color:#f87171;font-size:13px', textContent: '⚠ La base de datos está conectada pero bunker.service_catalog no tiene filas visibles (RLS o catálogo vacío). Se muestran precios locales de services.config.js como placeholder. Revisá la política RLS del rol bunker_app.' })
      : this._estadoServicios === 'config'
        ? h('p', { style: 'margin:10px 0;padding:10px 14px;border:1px solid rgba(255,255,255,.18);border-radius:10px;color:#a3a3a3;font-size:13px', textContent: 'ℹ Sin conexión a la base de datos: precios locales de services.config.js (placeholder).' })
        : '';
    this.shadowRoot.replaceChildren(
      h('style', { textContent: CSS }),
      h('header', {},
        h('button', { textContent: '‹', ariaLabel: 'Mes anterior', onclick: () => mover(-1) }),
        h('h2', { textContent: nombre }),
        h('button', { textContent: '›', ariaLabel: 'Mes siguiente', onclick: () => mover(1) }),
        h('button', { textContent: 'Exportar JSON', onclick: () => this.exportar() })),
      aviso,
      h('p', { className: 'precio', textContent: resumen }),
      ...this.posts.filter((p) => p.scheduled_at.startsWith(mm)).map((p) => this.card(p)));
  }
}

customElements.define('ig-calendar', IgCalendar);