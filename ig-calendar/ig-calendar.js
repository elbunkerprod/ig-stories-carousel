// <ig-calendar>: calendario comercial de El Búnker. Sin dependencias.
import { SERVICIOS as SERVICIOS_LOCAL, formatearPrecio } from '../ig-story/services.config.js';
import { SERVICE_IMAGES, IgStoryComposer } from '../ig-story/ig-story.js';

const KEY = 'ig-calendar:v1';
const PENDING = 'ig-calendar:pending';
const CUSTOM_EVENTS_KEY = 'ig-calendar:custom-events';
const PACK = 'pack-completo';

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
        const cfgSrv = SERVICIOS_LOCAL.find((x) => x.id === s.id);
        const precioBase = Math.round(Number(s.precio) || 0);
        // Horas de grabación: la BD guarda el precio por hora; la referencia es el mínimo de horas.
        const precio = cfgSrv?.precioPorHora ? precioBase * (cfgSrv.horasMinimas || 2) : precioBase;
        const cuotas = CUOTAS_SIN_INTERES;
        const totalCuotas = precio; // 3 cuotas sin interés: el total es el precio real de la BD
        const cuota = Math.round(totalCuotas / cuotas);
        const contado = Math.round(precio * (1 - DESCUENTO_CONTADO));
        const promo3x2 = cfgSrv?.precioPorHora
          ? { horas: 3, precio: precioBase * 2, precioSinPromo: precioBase * 3, ahorro: precioBase, ahorroPct: Math.round((precioBase / (precioBase * 3)) * 1000) / 10 }
          : cfgSrv?.promo3x2;
        return {
          id: s.id,
          nombre: s.nombre,
          slug: s.id,
          icon: '🎛️',
          descripcion: (s.inclusions || []).slice(0, 4).join(' · '),
          precios: { contado, cuotas, cuota, totalCuotas, ahorro: totalCuotas - contado, moneda: s.moneda || 'ARS' },
          caracteristicas: (Array.isArray(s.caracteristicas) && s.caracteristicas.length ? s.caracteristicas : (s.inclusions || [])).slice(0, 5),
          // El desglose del pack (y extras de marketing) vive en la config local
          ...(cfgSrv?.desglose
            ? { desglose: cfgSrv.desglose, ahorroVsIndividual: cfgSrv.ahorroVsIndividual, ahorroVsIndividualPct: cfgSrv.ahorroVsIndividualPct }
            : {}),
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
      return 'db';
    }
  } catch {
    // Sin BD o sin conexión: se usan los precios locales de services.config.js
  }
  return 'config';
}

// [mes-día, título, texto, servicio, días de anticipo, template, variante]
// template: 'editorial' | 'servicio-precio' | 'canciones-grid' | 'impacto' | 'minimal'
// variante: 'cuota' | 'total' | 'promo3x2'
const FECHAS = [
  // ENERO
  ['01-03', 'Beat de la semana #1', 'Trap melódico. Armonías abiertas, 808s redondos.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['01-10', 'Beat de la semana #2', 'Drill oscuro. 808s pesados, licencia disponible.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['01-17', 'AGENDA ABIERTA', 'Abrimos agenda de enero. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['01-24', 'Beat de la semana #3', 'Reggaetón pop. Melodía pegadiza, ideal vocalistas.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['01-31', 'AGENDA ABIERTA', 'Cerramos enero. Últimos cupos del mes.', '', 0, 'servicio-precio', 'cuota'],

  // FEBRERO
  ['02-07', 'Beat de la semana #4', 'Afrobeat moderno. Percusión orgánica, royalty-free.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['02-14', 'Beat de la semana #5', 'R&B contemporáneo. Armonías modernas, drums suaves.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['02-21', 'AGENDA ABIERTA', 'Abrimos agenda de febrero. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['02-28', 'Beat de la semana #6', 'House latino. Groove infeccioso, para DJ sets.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // MARZO
  ['03-07', 'Beat de la semana #7', 'Jersey club rápido. Alta energía, para reels/TikTok.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['03-14', 'Beat de la semana #8', 'Lo-fi chill. Samples de jazz, para estudiar/trabajar.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['03-21', 'AGENDA ABIERTA', 'Abrimos agenda de marzo. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['03-28', 'Beat de la semana #9', 'Phonk agresivo. Cowbells, estilo Memphis.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // ABRIL
  ['04-04', 'Beat de la semana #10', 'UK garage revival. 2-step drums, vocal chops.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['04-11', 'Beat de la semana #11', 'Trap sinfónico. Orquesta, épico para intros.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['04-18', 'AGENDA ABIERTA', 'Abrimos agenda de abril. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['04-25', 'Beat de la semana #12', 'Pop punk moderno. Guitarras distorsionadas + 808s.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // MAYO
  ['05-02', 'Beat de la semana #13', 'Drill melancólico. Piano triste, hi-hats rápidos.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['05-09', 'Beat de la semana #14', 'Afro-house. Cantos en yoruba, espiritual.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['05-16', 'AGENDA ABIERTA', 'Abrimos agenda de mayo. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['05-23', 'Beat de la semana #15', 'Reggaetón old school. Nostalgia 2000s pura.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['05-30', 'Beat de la semana #16', 'Hyperpop glitch. Vocales pitchadas, síntesis caótica.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // JUNIO
  ['06-06', 'Beat de la semana #17', 'Boom bap clásico. Jazz sampleado, drums crudos.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['06-13', 'Beat de la semana #18', 'Future bass emotivo. Supersaws, vocal chops.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['06-20', 'AGENDA ABIERTA', 'Abrimos agenda de junio. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['06-27', 'Beat de la semana #19', 'Latin trap dembow. Flow automático.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // JULIO
  ['07-04', 'Beat de la semana #20', 'Synthwave retro. Arpegiadores, gated reverb.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['07-11', 'Beat de la semana #21', 'Drill UK. Flows veloces, estilo Central Cee.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['07-18', 'AGENDA ABIERTA', 'Abrimos agenda de julio. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['07-25', 'Beat de la semana #22', 'Ambient cinemático. Texturas para scores.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // AGOSTO
  ['08-01', 'Beat de la semana #23', 'Trap soul. Melodía emotiva, drums minimal.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['08-08', 'Beat de la semana #24', 'Dancehall moderno. Riddim contagioso.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['08-15', 'AGENDA ABIERTA', 'Abrimos agenda de agosto. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['08-22', 'Beat de la semana #25', 'Jersey club 2.0. Vocal stabs, kicks pesados.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['08-29', 'Beat de la semana #26', 'Lo-fi hip hop. Vinyl crackle, dusty drums.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // SEPTIEMBRE
  ['09-05', 'Beat de la semana #27', 'Phonk brasileño. Baile funk + trap.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['09-12', 'Beat de la semana #28', 'R&B alternativo. Harmónicas, grooves sueltos.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['09-19', 'AGENDA ABIERTA', 'Abrimos agenda de septiembre. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['09-26', 'Beat de la semana #29', 'Corridos tumbados. Guitarras acústicas + 808s.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // OCTUBRE
  ['10-03', 'Beat de la semana #30', 'Dark trap. Sintetizadores oscuros, sub-bass profundo.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['10-10', 'Beat de la semana #31', 'Afrobeat fusión. Amapiano log drums.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['10-17', 'AGENDA ABIERTA', 'Abrimos agenda de octubre. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['10-24', 'Beat de la semana #32', 'Dark trap. Atmósfera densa, sub-bass.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['10-31', 'Beat de la semana #31', 'Trap experimental. Diseño sonoro abstracto.', 'beat-personalizado', 0, 'impacto', 'cuota'],

  // NOVIEMBRE
  ['11-07', 'Beat de la semana #33', 'Indie pop. Guitarras jangly, baterías suaves.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['11-14', 'Beat de la semana #34', 'Melodic techno. Arpegios hipnóticos.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['11-21', 'AGENDA ABIERTA', 'Abrimos agenda de noviembre. Cupos limitados.', '', 0, 'servicio-precio', 'cuota'],
  ['11-28', 'Beat de la semana #35', 'Trap melódico invernal. Pads cálidos, 808s controlados.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],

  // DICIEMBRE
  ['12-05', 'Beat de la semana #36', 'Trap minimalista. Espacio negativo, hi-hats precisos.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['12-12', 'Beat de la semana #37', 'Trap progresivo. Estructura no lineal, narrativa sonora.', 'beat-personalizado', 0, 'servicio-precio', 'cuota'],
  ['12-19', 'AGENDA ABIERTA', 'Abrimos agenda de diciembre. Últimos cupos del año.', '', 0, 'servicio-precio', 'cuota'],
  ['12-24', 'Beat de la semana #38', 'Ambient trap nocturno. Texturas, field recordings.', 'beat-personalizado', 0, 'impacto', 'cuota'],
  ['12-31', 'Gracias', 'Gracias por confiar este año. ¡Nos vemos en 2026!', '', 0, 'editorial', 'cuota'],
];

function generar(year) {
  const out = [];
  const add = (fecha, titulo, texto, servicio = '', tipo = 'fecha', template = 'editorial', variante = 'cuota') => out.push({
    id: `${fecha}-${titulo}`, scheduled_at: `${fecha}T18:00:00-03:00`, tipo, titulo,
    caption: texto, servicio, off: 0, estado: 'borrador', media_url: '', ig_media_id: null,
    template, variante,
  });
  for (const entry of FECHAS) {
    const [md, titulo, texto, servicio, antes, template, variante] = entry;
    add(`${year}-${md}`, titulo, texto, servicio, 'fecha', template, variante);
    if (antes) {
      const d = new Date(`${year}-${md}T12:00Z`);
      d.setUTCDate(d.getUTCDate() - antes);
      add(d.toISOString().slice(0, 10), `Anticipo: ${titulo}`, `Se viene ${titulo}.`, servicio, 'anticipo', template, variante);
    }
  }
  for (let m = 1; m <= 12; m++) {
    const dia = m === 11 ? '05' : '01';
    add(`${year}-${String(m).padStart(2, '0')}-${dia}`, 'Agenda abierta', 'Abrimos la agenda del mes.', PACK, 'agenda', 'servicio-precio', 'cuota');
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
  // CFTEA contra el precio de lista (cuotas sin interés); el descuento de contado no es financing.
  const total = Math.round(totalCuotas * k);
  const ahorro = Math.max(0, total - c);
  const ahorroPct = total ? Math.round((ahorro / total) * 100) : 0;
  return { servicio: s.nombre, off: post.off || 0, cuotas, antes: f(total), contado: f(c),
    cuota: f(q), total: f(total), ahorro: f(ahorro), ahorroPct,
    cft: cftea(total, q, cuotas) };
}

export const VARIANTES = {
  cuota: 'A · Cuota protagonista',
  total: 'D · Precio total (3 cuotas)',
  promo3x2: 'E · Promo 3×2 (horas)',
};

// Lo que recibe <ig-story-composer>.setConfig()
export function plantillaDe(post) {
  const p = precioDe(post);
  const v = post.variante || 'cuota';
  const tpl = post.template || 'editorial';
  const svc = SERVICIOS.find((x) => x.id === post.servicio);
  const base = svc?.template;
  // Pack: el desglose itemizado es el argumento de venta; va como features + línea de ahorro.
  const totalIndividual = Array.isArray(svc?.desglose) ? svc.desglose.reduce((t, d) => t + (d.precio || 0), 0) : 0;
  const ahorroPack = svc?.ahorroVsIndividual || (totalIndividual - (svc?.precios?.totalCuotas || 0));
  const packLine = totalIndividual
    ? `Por separado ${formatearPrecio(totalIndividual)} · Ahorrás ${formatearPrecio(ahorroPack)}${svc?.ahorroVsIndividualPct ? ` (${svc.ahorroVsIndividualPct}%)` : ''}.`
    : '';
  // Sin precio: editorial simple. Con precio: el servicio es el protagonista y el precio va abajo.
  const out = { headline: post.titulo, subline: post.caption, eyebrow: post.caption, cta: base?.cta || 'Reservá tu fecha',
    promo: false, promoText: '', template: tpl, mode: v, precio: null, precioLine: '', keyword: base?.keyword || svc?.keyword || 'INFO',
    beatsCatalog: Boolean(svc?.beatsCatalog),
    features: Array.isArray(svc?.desglose)
      ? svc.desglose.map((d) => `${d.servicio} — ${formatearPrecio(d.precio)}`)
      : (Array.isArray(svc?.caracteristicas) ? svc.caracteristicas : []).slice(0, 4),
    servicioId: post.servicio || '',
    // Imagen del servicio (para que cargue automáticamente al abrir en plantilla)
    image: post.servicio && SERVICE_IMAGES[post.servicio] ? SERVICE_IMAGES[post.servicio] : '',
    useServiceImage: true };
  if (!p) return out;
  const legal = `Efectivo ${p.contado} · ${p.cuotas} cuotas de ${p.cuota} · Total ${p.total} · CFTEA ${p.cft}%`;
  // Respect the template from post (editorial, servicio-precio, canciones-grid, impacto, minimal)
  out.template = tpl;
  if (tpl === 'servicio-precio') {
    out.headline = p.servicio;
    out.cta = base?.cta || out.cta;
    out.keyword = base?.keyword || svc?.keyword || (post.servicio === 'pack-completo' ? 'PACK' : 'INFO');
    out.ctaText = svc?.template?.ctaText || '';
    out.precio = {
      cuota: p.cuota, cuotas: p.cuotas, totalCuotas: p.total, contado: p.contado,
      antes: p.antes, ahorro: p.ahorro, ahorroPct: p.ahorroPct, cft: p.cft,
      porSeparado: totalIndividual ? formatearPrecio(totalIndividual) : '',
      ahorroIndividual: totalIndividual ? formatearPrecio(ahorroPack) : '',
      ahorroIndividualPct: totalIndividual ? (svc?.ahorroVsIndividualPct || Math.round((ahorroPack / totalIndividual) * 100)) : 0,
    };
  }
  if (v === 'promo3x2') {
    const promo = svc?.promo3x2 || { horas: 3, precio: 45000, precioSinPromo: 67500, ahorro: 22500, ahorroPct: 33.3 };
    const k = 1 - (post.off || 0) / 100;
    const finalNum = Math.round(promo.precio * k);
    const sinPromo = promo.precioSinPromo;
    const ahorroNum = Math.max(0, sinPromo - finalNum);
    const pct = sinPromo ? Math.round((ahorroNum / sinPromo) * 1000) / 10 : 0;
    const cuotaNum = Math.round(finalNum / 3);
    out.mode = 'promo3x2';
    out.promo = true;
    out.promoText = '3×2 · 3 HORAS';
    out.precioLine = formatearPrecio(finalNum);
    out.precio = {
      ...out.precio,
      cuota: formatearPrecio(cuotaNum), cuotas: 3, totalCuotas: formatearPrecio(finalNum),
      contado: formatearPrecio(finalNum), antes: formatearPrecio(sinPromo),
      ahorro: formatearPrecio(ahorroNum), ahorroPct: pct, cft: 0,
      porSeparado: '', ahorroIndividual: '', ahorroIndividualPct: 0,
    };
    out.subline = [post.caption, `Promo 3×2: ${promo.horas} horas por el precio de 2.`, legal].filter(Boolean).join(' · ');
  } else if (v === 'total') {
    out.mode = 'total';
    out.precioLine = p.total;
    out.subline = [post.caption, packLine, legal].filter(Boolean).join(' · ');
    out.promo = false;
    out.promoText = 'PRECIO TOTAL';
  } else {
    // cuota (default)
    out.mode = 'cuota';
    out.precioLine = `${p.cuota} × ${p.cuotas}`;
    out.subline = [post.caption, packLine, legal].filter(Boolean).join(' · ');
    out.promo = Boolean(p.off);
    out.promoText = p.off ? `${p.off}% OFF` : `${p.cuotas} cuotas sin interés`;
  }
  return out;
}

// Llamar en la página del compositor
export function aplicarPendiente(composer) {
  const raw = sessionStorage.getItem(PENDING);
  if (!raw) return;
  sessionStorage.removeItem(PENDING);
  composer.setConfig(JSON.parse(raw));
}

// Clave de hoy (YYYY-MM-DD local): la usan los avisos diarios y la grilla.
const claveHoy = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const CSS = `
:host{display:block;max-width:760px;margin:auto;padding:16px;color:#fafafa;font:14px "Segoe UI",system-ui,sans-serif;color-scheme:dark}
h2{font:700 28px VertigoFLF,"Segoe UI",sans-serif;margin:0;flex:1;text-transform:capitalize}
header,.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
button,select,input,textarea,.file{font:inherit;color:#fafafa;background:#121215;border:1px solid rgba(255,255,255,.18);border-radius:9px;padding:8px 12px;cursor:pointer}
button{transition:transform .18s cubic-bezier(.2,.8,.2,1),background .18s,color .18s,border-color .18s}
button:active{transform:scale(.96)}
input[type=number]{width:80px}
:focus-visible{outline:2px solid #ec4899}
article{background:#0d0d0f;border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:14px;margin-top:10px;display:grid;gap:8px}
article.agenda{border-left:3px solid #ec4899}
textarea{width:100%;box-sizing:border-box}
.precio{color:#a3a3a3}.precio b{color:#ec4899;font-size:18px}
.main{background:#fafafa;color:#090909;font-weight:700}
.toggle-vista{display:flex;gap:4px;background:#121215;border:1px solid rgba(255,255,255,.18);border-radius:9px;padding:3px}
.toggle-vista button{border:none;background:transparent;padding:6px 12px;border-radius:7px;color:#a3a3a3;transition:transform .18s cubic-bezier(.2,.8,.2,1),background .18s,color .18s}
.toggle-vista button.active{background:#ec4899;color:#fff;font-weight:700}
.grid-mes{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:12px}
.dow{text-align:center;font-size:11px;color:#737373;text-transform:uppercase;letter-spacing:.08em;padding:4px 0}
.dia{position:relative;min-height:64px;background:#0d0d0f;border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:6px;font-size:12px;color:#a3a3a3;transition:border-color .15s,background .15s,transform .15s cubic-bezier(.2,.8,.2,1)}
.dia.vacia{background:transparent;border-color:transparent}
.dia.hoy{border-color:#ec4899}
.dia.tiene-evento{cursor:pointer;background:#121215;color:#fafafa}
.dia.tiene-evento:hover{border-color:rgba(236,72,153,.5);transform:translateY(-2px)}
.dia.tiene-evento:active{transform:scale(.96)}
.dia .num{font-weight:700}
.dia .puntos{position:absolute;bottom:6px;left:6px;right:6px;display:flex;gap:3px;flex-wrap:wrap;align-items:center}
.punto{width:7px;height:7px;border-radius:50%;background:#ec4899}
.punto.agenda{background:#5AA9FF}
.punto.grid{background:#34d399}        /* canciones-grid: verde */
.punto.impact{background:#f87171}       /* impacto: rojo */
.punto.editorial{background:#a855f7}    /* editorial: púrpura */
.punto.minimal{background:#fbbf24}      /* minimal: ámbar */
.punto.agenda{background:#5AA9FF}       /* agenda: azul */
.punto.mas{width:auto;height:auto;border-radius:6px;background:transparent;font-size:10px;color:#ec4899;font-weight:700}
.overlay{position:fixed;inset:0;z-index:500;background:rgba(0,0,0,.6);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:16px;opacity:0;transition:opacity .25s ease;overflow:hidden}
.overlay.visible{opacity:1}
.overlay-panel{width:min(560px,100%);max-width:100%;min-width:0;margin:0 auto;max-height:82vh;overflow-y:auto;overflow-x:hidden;box-sizing:border-box;background:#0d0d0f;border:1px solid rgba(255,255,255,.12);border-radius:16px;padding:16px;box-shadow:0 24px 80px rgba(0,0,0,.7)}
.overlay-panel article{min-width:0;max-width:100%;box-sizing:border-box}
.overlay-panel textarea,.overlay-panel input,.overlay-panel select{min-width:0;max-width:100%;box-sizing:border-box}
.overlay-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.overlay-head strong{font-size:15px;text-transform:capitalize}
@media (max-width:560px){.dia{min-height:48px;font-size:11px}.overlay-panel{width:100%;padding:10px}}
.grid-mes{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;margin-top:12px;transition:opacity .3s cubic-bezier(.2,.8,.2,1),transform .3s cubic-bezier(.2,.8,.2,1)}
.grid-mes.salida{opacity:0;transform:translateX(-20px)}
.grid-mes.entrada{opacity:1;transform:translateX(0)}
.lista-vista{opacity:0;transform:translateX(20px);transition:opacity .3s cubic-bezier(.2,.8,.2,1),transform .3s cubic-bezier(.2,.8,.2,1)}
.lista-vista.visible{opacity:1;transform:translateX(0)}
.toggle-vista button.active{background:#ec4899;border-color:#ec4899;color:#fff}
.scheduled-list{display:flex;flex-direction:column;gap:10px;margin-top:12px}
.scheduled{background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.08);border-radius:10px;padding:12px}
.scheduled.pending{border-color:rgba(236,72,153,.4)}
.scheduled.published{border-color:rgba(34,197,94,.4);opacity:.7}
.scheduled.failed{border-color:rgba(248,113,113,.4)}
.scheduled-head{display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;font-size:13px}
.badge{font-size:11px;padding:2px 8px;border-radius:999px;font-weight:700;text-transform:uppercase}
.badge.pending{background:rgba(236,72,153,.2);color:#f472b6}
.badge.published{background:rgba(34,197,94,.2);color:#4ade80}
.badge.failed{background:rgba(248,113,113,.2);color:#f87171}
.caption{font-size:13px;color:#ccc;margin:6px 0;white-space:pre-wrap}
.scheduled-actions{display:flex;gap:8px;justify-content:flex-end}
.recip-tab{padding:6px 12px;background:transparent;border:1px solid #333;border-radius:6px;font-size:12px;color:#aaa;cursor:pointer;transition:.15s}
.recip-tab:hover{border-color:#555;color:#fff}
.recip-tab.active{background:#ec4899;border-color:#ec4899;color:#fff}
.reciprocity-content table tr:hover{background:rgba(255,255,255,.03)}
.reciprocity-content table tr.selected{background:rgba(236,72,153,.15)}
.reciprocity-content td a:hover{text-decoration:underline}
.reciprocity-content th{font-weight:500}`;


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
    // Si estamos en diciembre, empezar en diciembre del año actual (no enero del próximo)
    // Si el atributo year está forzado, respetarlo
    const attrYear = Number(this.getAttribute('year'));
    if (attrYear) {
      this.year = attrYear;
      this.mes = 0;
    } else if (hoy.getMonth() === 11) {
      // Diciembre: mostrar diciembre del año actual
      this.year = hoy.getFullYear();
      this.mes = 11;
    } else {
      this.year = hoy.getFullYear();
      this.mes = hoy.getMonth(); // Empezar en el mes actual
    }
    this.vista = 'mes'; // 'mes' = vista general (grilla) · 'lista' = tarjetas
    try { this.edits = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { this.edits = {}; }
    this.render(); // fire and forget - async render
    // Avisos del día (una vez por día): al conectar y cuando llegan los servicios
    this._avisarHoy();
    // Precios reales de la BD: re-renderiza cuando llegan
    cargarServiciosDelBunker().then((estado) => {
      this._estadoServicios = estado;
      if (this.shadowRoot) this.render();
      this._avisarHoy();
    });
    // Escuchar eventos guardados desde el composer (cross-tab)
    window.addEventListener('ig-calendar:event-saved', (e) => {
      this.render();
    });
    // También escuchar storage events para sync entre pestañas
    window.addEventListener('storage', (e) => {
      if (e.key === CUSTOM_EVENTS_KEY) this.render();
    });
  }

  // Custom events management
  getCustomEvents() {
    try {
      return JSON.parse(localStorage.getItem(CUSTOM_EVENTS_KEY)) || [];
    } catch {
      return [];
    }
  }

  saveCustomEvents(events) {
    localStorage.setItem(CUSTOM_EVENTS_KEY, JSON.stringify(events));
  }

  addCustomEvent(event) {
    const events = this.getCustomEvents();
    events.push(event);
    this.saveCustomEvents(events);
    const overlay = this.shadowRoot?.querySelector('.overlay');
    if (overlay) overlay.remove();
    this.render();
  }

  removeCustomEvent(id) {
    const events = this.getCustomEvents().filter((e) => e.id !== id);
    this.saveCustomEvents(events);
    // Si se elimina desde el overlay del día, cerrarlo para no re-adjuntar una tarjeta vieja.
    const overlay = this.shadowRoot?.querySelector('.overlay');
    if (overlay) overlay.remove();
    this.render();
  }

  get posts() {
    const generated = generar(this.year)
      .map((p) => ({ ...p, ...this.edits[p.id] }));
    const customEvents = this.getCustomEvents();
    return [...generated, ...customEvents].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
  }

  set_(id, patch) {
    this.edits[id] = { ...this.edits[id], ...patch };
    localStorage.setItem(KEY, JSON.stringify(this.edits));
  }

  abrir(post) {
    // Para eventos personalizados, usar la plantilla guardada si existe
    const config = post.plantillaGuardada ? { ...post.plantillaGuardada } : plantillaDe(post);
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

  // Descargar plantilla de un evento específico
  descargarPlantilla(post) {
    const config = plantillaDe(post);
    const data = {
      post: { ...post, plantilla: config },
      config,
      exportedAt: new Date().toISOString(),
    };
    const a = h('a', {
      href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })),
      download: `plantilla-${post.id.replace(/[:.]/g, '-')}.json`,
    });
    a.click();
    URL.revokeObjectURL(a.href);
  }

  // Guardar configuración actual del composer como evento personalizado
  guardarComoEvento(config, fecha, titulo) {
    const scheduled_at = `${fecha}T18:00:00-03:00`;
    const id = `custom-${fecha}-${titulo.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}`;
    const event = {
      id,
      scheduled_at,
      tipo: 'custom',
      titulo,
      caption: config.subline || '',
      servicio: config.servicioId || '',
      off: 0,
      estado: 'borrador',
      media_url: config.image || '',
      ig_media_id: null,
      // Guardar la plantilla completa para poder recuperarla
      plantillaGuardada: config,
    };
    this.addCustomEvent(event);
    return event;
  }

  // Botón "Activar avisos": pide permiso de notificaciones y confirma con un aviso de prueba.
  async activarAvisos() {
    if (typeof Notification === 'undefined') {
      this._avisoAvisos = 'Tu navegador no soporta avisos del calendario.';
      this.render();
      return;
    }
    if (Notification.permission === 'granted') {
      this._avisoAvisos = 'Avisos activados ✓';
      this._notificarPrueba();
    } else if (Notification.permission === 'default') {
      const permiso = await new Promise((resolve) => {
        const r = Notification.requestPermission((p) => resolve(p));
        if (r && typeof r.then === 'function') r.then(resolve);
      });
      if (permiso === 'granted') {
        this._avisoAvisos = 'Avisos activados ✓';
        this._notificarPrueba();
      } else {
        this._avisoAvisos = 'Bloqueaste los avisos del calendario. Revisá la configuración de notificaciones de este sitio.';
      }
    } else {
      this._avisoAvisos = 'Los avisos están bloqueados en el navegador. Revisá la configuración de notificaciones de este sitio.';
    }
    this.render();
  }

  _notificarPrueba() {
    const n = new Notification('El Búnker Tools', { body: 'Avisos activados. Hoy verás lo que toca publicar.', icon: undefined });
    n.onclick = () => { window.focus(); n.close(); };
  }

  // "Hoy tenés que publicar": un aviso por día (si hay eventos) + evento para el PWA.
  _avisarHoy() {
    try {
      const key = claveHoy();
      const flag = `ig-calendar:notified:${key}`;
      if (localStorage.getItem(flag)) return;
      const eventos = this.posts.filter((p) => p.scheduled_at.startsWith(key));
      if (!eventos.length) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
      const lineas = eventos.slice(0, 2).map((p) => {
        const t = plantillaDe(p);
        return t.precio ? `${p.titulo} · ${t.headline} — ${t.precio.cuotas} cuotas de ${t.precio.cuota}` : p.titulo;
      });
      const body = lineas.join('\n');
      localStorage.setItem(flag, '1');
      const n = new Notification('Hoy tenés que publicar', { body });
      n.onclick = () => { window.focus(); n.close(); };
      // El service worker del PWA puede mostrarla también (misma bandera: una vez por día)
      window.dispatchEvent(new CustomEvent('bunker:notify-today', { detail: { title: 'Hoy tenés que publicar', body, url: '/calendario' } }));
    } catch {
      // Sin localStorage o sin soporte de notificaciones: no avisamos
    }
  }

  _toast(msg, isError = false) {
    const el = document.createElement('div');
    el.textContent = msg;
    el.style.cssText = `position:fixed;bottom:24px;right:24px;z-index:9999;padding:12px 20px;border-radius:10px;font-size:13px;font-weight:600;color:#fff;background:${isError ? '#f87171' : '#34d399'};box-shadow:0 8px 24px rgba(0,0,0,.5);animation:slideIn .2s ease`;
    document.body.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transform = 'translateY(10px)'; el.style.transition = '.2s'; setTimeout(() => el.remove(), 200); }, 2000);
  }

  // Card for list view - uses REAL offscreen story preview
  async _crearTarjetaLista(post) {
    const vista = plantillaDe(post);
    const isCustom = post.id?.startsWith('custom-') || this.getCustomEvents().some((e) => e.id === post.id);
    const cambiar = (patch) => { this.set_(post.id, patch); this.render(); };
    const precio = precioDe(post);

    // Template icon/color
    const templateIcons = {
      'servicio-precio': '💜',
      'editorial': '🟣',
      'canciones-grid': '🟢',
      'impacto': '🔴',
      'minimal': '🟠',
      'agenda': '🔵',
    };
    const templateLabels = {
      'servicio-precio': 'Servicio + Precio',
      'editorial': 'Editorial',
      'canciones-grid': 'Grid Canciones',
      'impacto': 'Impacto',
      'minimal': 'Minimal',
      'agenda': 'Agenda',
    };
    const tplIcon = templateIcons[vista.template] || '📄';
    const tplLabel = templateLabels[vista.template] || vista.template;

    // Quick actions
    const copyCTA = () => {
      const txt = vista.ctaText || vista.cta || `Mandá "${vista.keyword || 'INFO'}" por DM`;
      navigator.clipboard.writeText(txt)
        .then(() => this._toast('CTA copiado'))
        .catch(() => this._toast('Error copiando', true));
    };

    const actions = [
      h('button', { className: 'main', textContent: 'Abrir en plantilla', onclick: () => this.abrir(post) }),
      h('button', { textContent: '📝 CTA', onclick: copyCTA, title: 'Copiar texto CTA' }),
    ];

    if (isCustom) {
      actions.push(h('button', {
        textContent: '🗑 Eliminar',
        style: 'background:#2a0a0a;border-color:#f87171;color:#f87171',
        onclick: () => { if (confirm('Eliminar este evento personalizado?')) this.removeCustomEvent(post.id); }
      }));
    }

    // Create placeholder for real preview
    const previewContainerId = `preview-container-${post.id.replace(/[^a-zA-Z0-9]/g, '-')}`;
    let previewDataURL = '';
    let previewError = false;

    // Generate REAL story preview using ig-story-composer offscreen (async)
    const loadRealPreview = async () => {
      try {
        previewDataURL = await IgStoryComposer.renderOffscreenDataURL(vista, {
          width: 1080,
          ratio: vista.ratio || '9:16'
        });
        previewError = false;
      } catch (e) {
        console.error('[Calendar] List preview render failed:', e);
        previewError = true;
      }
      // Update the preview container
      const container = this.shadowRoot?.querySelector(`#${previewContainerId}`);
      if (container) {
        container.innerHTML = '';
        if (previewDataURL) {
          container.appendChild(h('img', {
            src: previewDataURL,
            alt: `Preview real de ${post.titulo}`,
            style: 'border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.5);background:#090909;border:1px solid #222;max-width:100%;width:100%;height:auto;aspect-ratio:9/16;object-fit:cover'
          }));
        } else {
          container.appendChild(h('div', {
            style: 'aspect-ratio:9/16;border-radius:8px;background:#090909;border:1px solid #222;display:flex;align-items:center;justify-content:center;color:#666;font-size:12px',
            textContent: previewError ? 'Error generando preview' : 'Generando preview...'
          }));
        }
        // Update label
        const label = container.nextElementSibling;
        if (label) {
          label.textContent = previewDataURL ? '✨ Preview real (1080×1920)' : '⚠ Preview no disponible';
          label.textContent += ' · ' + tplIcon + ' ' + tplLabel + ' · ' + (vista.mode || vista.template);
        }
      }
    };

    // Start loading preview immediately (don't await)
    loadRealPreview();

    // Initial preview container (will be replaced by loadRealPreview)
    const previewContainer = h('div', {
      id: previewContainerId,
      style: 'margin-bottom:12px;text-align:center'
    }, h('div', {
      style: 'aspect-ratio:9/16;border-radius:8px;background:#090909;border:1px solid #222;display:flex;align-items:center;justify-content:center;color:#666;font-size:12px',
      textContent: 'Generando preview real...'
    }));

    const previewLabel = h('div', {
      style: 'margin-top:6px;font-size:11px;color:#666'
    }, '⏳ Cargando preview real...');

    // Build the article
    const article = h('article', { className: post.tipo },
      h('strong', { textContent: post.titulo }),

      // REAL STORY PREVIEW - using offscreen rendered image
      previewContainer,
      previewLabel,

      // Quick CTA copy
      h('div', { style: 'margin-bottom:8px;padding:8px 12px;background:rgba(236,72,153,.1);border-radius:6px;border:1px solid rgba(236,72,153,.3);font-size:12px;color:#ec4899;font-weight:600;display:flex;align-items:center;gap:8px' },
        h('span', { style: 'flex:1;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' },
          (vista.ctaText || vista.cta || `Mandá "${vista.keyword || 'INFO'}" por DM`).slice(0, 50)
        ),
        h('button', { textContent: '📋', onclick: copyCTA, style: 'padding:2px 8px;font-size:11px;background:#1a1a1a;border:1px solid #333;border-radius:4px;cursor:pointer', title: 'Copiar CTA' })
      ),

      // EDIT FORM
      h('div', { className: 'row' },
        h('input', { type: 'datetime-local', ariaLabel: 'Fecha', value: post.scheduled_at.slice(0, 16),
          onchange: (e) => e.target.value && cambiar({ scheduled_at: `${e.target.value}:00-03:00` }) }),
        h('select', { ariaLabel: 'Servicio', onchange: (e) => cambiar({ servicio: e.target.value }) },
          h('option', { value: '', textContent: 'Sin precio' }),
          ...SERVICIOS.map((s) => h('option', { value: s.id, textContent: s.nombre }))),
        h('input', { type: 'number', min: 0, max: 90, value: post.off, ariaLabel: '% de descuento',
          onchange: (e) => cambiar({ off: Math.min(90, Math.max(0, Number(e.target.value) || 0)) }) }),
        h('span', { textContent: '% off' })),
      h('textarea', { rows: 2, value: post.caption, ariaLabel: 'Texto', onchange: (e) => this.set_(post.id, { caption: e.target.value }) }),
      h('div', { className: 'row' },
        h('select', { ariaLabel: 'Variante', onchange: (e) => cambiar({ variante: e.target.value }) },
          ...Object.entries(VARIANTES).map(([value, textContent]) => h('option', { value, textContent }))),
        isCustom && post.plantillaGuardada ? h('span', { className: 'precio', style: 'font-size:11px;color:#5AA9FF', textContent: '💾 Plantilla guardada' }) : ''),
      h('div', { className: 'precio' }, h('b', { textContent: vista.headline }), h('div', { textContent: vista.subline })),
      h('div', { className: 'row' },
        h('label', {}, 'Consultas ', h('input', { type: 'number', min: 0, value: post.consultas || 0, onchange: (e) => cambiar({ consultas: Number(e.target.value) || 0 }) })),
        h('label', {}, 'Ventas ', h('input', { type: 'number', min: 0, value: post.ventas || 0, onchange: (e) => cambiar({ ventas: Number(e.target.value) || 0 }) }))),
      h('div', { className: 'row' }, ...actions)
    );

    // Set select values after creation
    const serviceSelect = article.querySelector('select[aria-label="Servicio"]');
    if (serviceSelect) serviceSelect.value = post.servicio || '';

    const varianteSelect = article.querySelector('select[aria-label="Variante"]');
    if (varianteSelect) varianteSelect.value = post.variante || 'cuota';

    return article;
  }

  // Synchronous card for backward compatibility - now uses async preview loading
  card(p) {
    // Return a placeholder article that will be replaced by async version
    // This is a temporary fallback - the list view should use _crearTarjetaLista
    const vista = plantillaDe(p);
    const isCustom = p.id?.startsWith('custom-') || this.getCustomEvents().some((e) => e.id === p.id);
    const cambiar = (patch) => { this.set_(p.id, patch); this.render(); };
    const precio = precioDe(p);

    const templateIcons = {
      'servicio-precio': '💜',
      'editorial': '🟣',
      'canciones-grid': '🟢',
      'impacto': '🔴',
      'minimal': '🟠',
      'agenda': '🔵',
    };
    const templateLabels = {
      'servicio-precio': 'Servicio + Precio',
      'editorial': 'Editorial',
      'canciones-grid': 'Grid Canciones',
      'impacto': 'Impacto',
      'minimal': 'Minimal',
      'agenda': 'Agenda',
    };
    const tplIcon = templateIcons[vista.template] || '📄';
    const tplLabel = templateLabels[vista.template] || vista.template;

    const copyCTA = () => {
      const txt = vista.ctaText || vista.cta || `Mandá "${vista.keyword || 'INFO'}" por DM`;
      navigator.clipboard.writeText(txt)
        .then(() => this._toast('CTA copiado'))
        .catch(() => this._toast('Error copiando', true));
    };

    const actions = [
      h('button', { className: 'main', textContent: 'Abrir en plantilla', onclick: () => this.abrir(p) }),
      h('button', { textContent: '📝 CTA', onclick: copyCTA, title: 'Copiar texto CTA' }),
    ];

    if (isCustom) {
      actions.push(h('button', {
        textContent: '🗑 Eliminar',
        style: 'background:#2a0a0a;border-color:#f87171;color:#f87171',
        onclick: () => { if (confirm('Eliminar este evento personalizado?')) this.removeCustomEvent(p.id); }
      }));
    }

    // Placeholder for real preview (will load async) - COLLAPSED by default
    const previewContainerId = `preview-${p.id.replace(/[^a-zA-Z0-9]/g, '-')}`;
    const previewContainer = h('details', { style: 'margin-bottom:12px;text-align:center' },
      h('summary', { style: 'cursor:pointer;padding:8px 12px;background:rgba(236,72,153,.1);border:1px solid rgba(236,72,153,.3);border-radius:6px;font-size:11px;color:#ec4899;font-weight:600;display:flex;align-items:center;gap:8px;justify-content:center' },
        h('span', { style: 'font-size:14px' }, '👁️'),
        ' Ver preview real (click para expandir)'
      ),
      h('div', { style: 'margin-top:8px;text-align:center' },
        h('div', {
          id: previewContainerId,
          style: 'aspect-ratio:9/16;border-radius:8px;background:#090909;border:1px solid #222;display:flex;align-items:center;justify-content:center;color:#666;font-size:12px;max-width:100%'
        }, 'Generando preview real...'),
        h('div', { style: 'margin-top:6px;font-size:11px;color:#666' }, '⏳ Cargando preview real...')
      )
    );

    // Load real preview async
    setTimeout(async () => {
      try {
        const dataURL = await IgStoryComposer.renderOffscreenDataURL(vista, {
          width: 1080,
          ratio: vista.ratio || '9:16'
        });
        const container = this.shadowRoot?.querySelector(`#${previewContainerId}`);
        if (container) {
          container.innerHTML = '';
          container.appendChild(h('img', {
            src: dataURL,
            alt: `Preview real de ${p.titulo}`,
            style: 'border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.5);background:#090909;border:1px solid #222;max-width:100%;width:100%;height:auto;aspect-ratio:9/16;object-fit:cover'
          }));
          const label = container.nextElementSibling;
          if (label) {
            label.textContent = '✨ Preview real (1080×1920) · ' + tplIcon + ' ' + tplLabel + ' · ' + (vista.mode || vista.template);
          }
        }
      } catch (e) {
        console.error('[Calendar] Preview render failed:', e);
        const container = this.shadowRoot?.querySelector(`#${previewContainerId}`);
        if (container) {
          container.innerHTML = '';
          container.appendChild(h('div', {
            style: 'aspect-ratio:9/16;border-radius:8px;background:#090909;border:1px solid #222;display:flex;align-items:center;justify-content:center;color:#f87171;font-size:12px',
            textContent: 'Error generando preview'
          }));
        }
      }
    }, 0);

    return h('article', { className: p.tipo },
      h('strong', { textContent: p.titulo }),
      previewContainer,
      h('div', { style: 'margin-bottom:8px;padding:8px 12px;background:rgba(236,72,153,.1);border-radius:6px;border:1px solid rgba(236,72,153,.3);font-size:12px;color:#ec4899;font-weight:600;display:flex;align-items:center;gap:8px' },
        h('span', { style: 'flex:1;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' },
          (vista.ctaText || vista.cta || `Mandá "${vista.keyword || 'INFO'}" por DM`).slice(0, 50)
        ),
        h('button', { textContent: '📋', onclick: copyCTA, style: 'padding:2px 8px;font-size:11px;background:#1a1a1a;border:1px solid #333;border-radius:4px;cursor:pointer', title: 'Copiar CTA' })
      ),
      h('div', { className: 'row' },
        h('input', { type: 'datetime-local', ariaLabel: 'Fecha', value: p.scheduled_at.slice(0, 16),
          onchange: (e) => e.target.value && cambiar({ scheduled_at: `${e.target.value}:00-03:00` }) }),
        h('select', { ariaLabel: 'Servicio', onchange: (e) => cambiar({ servicio: e.target.value }) },
          h('option', { value: '', textContent: 'Sin precio' }),
          ...SERVICIOS.map((s) => h('option', { value: s.id, textContent: s.nombre }))),
        h('input', { type: 'number', min: 0, max: 90, value: p.off, ariaLabel: '% de descuento',
          onchange: (e) => cambiar({ off: Math.min(90, Math.max(0, Number(e.target.value) || 0)) }) }),
        h('span', { textContent: '% off' })),
      h('textarea', { rows: 2, value: p.caption, ariaLabel: 'Texto', onchange: (e) => this.set_(p.id, { caption: e.target.value }) }),
      h('div', { className: 'row' },
        h('select', { ariaLabel: 'Variante', onchange: (e) => cambiar({ variante: e.target.value }) },
          ...Object.entries(VARIANTES).map(([value, textContent]) => h('option', { value, textContent }))),
        isCustom && p.plantillaGuardada ? h('span', { className: 'precio', style: 'font-size:11px;color:#5AA9FF', textContent: '💾 Plantilla guardada' }) : ''),
      precio ? h('div', { className: 'precio' }, h('b', { textContent: vista.headline }), h('div', { textContent: vista.subline })) : '',
      h('div', { className: 'row' },
        h('label', {}, 'Consultas ', h('input', { type: 'number', min: 0, value: p.consultas || 0, onchange: (e) => cambiar({ consultas: Number(e.target.value) || 0 }) })),
        h('label', {}, 'Ventas ', h('input', { type: 'number', min: 0, value: p.ventas || 0, onchange: (e) => cambiar({ ventas: Number(e.target.value) || 0 }) }))),
      h('div', { className: 'row' }, ...actions)
    );
  }

  async render() {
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
    const toggle = h('div', { className: 'toggle-vista', role: 'group', ariaLabel: 'Vista del calendario' },
      h('button', { textContent: 'Mes', className: this.vista === 'mes' ? 'active' : '', onclick: () => { this.vista = 'mes'; this.render(); } }),
      h('button', { textContent: 'Lista', className: this.vista === 'lista' ? 'active' : '', onclick: () => { this.vista = 'lista'; this.render(); } }),
      h('button', { textContent: 'Programados', className: this.vista === 'programados' ? 'active' : '', onclick: () => { this.vista = 'programados'; this.render(); } }));

    // Instagram connection status
    let igUser = null;
    try {
      const res = await fetch('/api/ig/status');
      const data = await res.json();
      if (data.connected) igUser = data;
    } catch {}

    const igBtn = igUser
      ? h('button', { textContent: `IG: @${igUser.igUsername}`, style: 'background:#0d7377;border-color:#14a3a8;color:#fff', onclick: () => this._showIGPanel() })
      : h('button', { textContent: 'Conectar Instagram', className: 'main', onclick: () => window.open('/api/ig/auth', '_blank', 'width=600,height=700') });

    // Preservar el overlay abierto (morph) entre re-renders
    const overlayPrevio = this.shadowRoot.querySelector('.overlay');

    let contenido;
    if (this.vista === 'mes') {
      contenido = [this._gridMes(mm)];
    } else if (this.vista === 'lista') {
      const postsDelMes = this.posts.filter((p) => p.scheduled_at.startsWith(mm));
      contenido = await Promise.all(postsDelMes.map((p) => this._crearTarjetaLista(p)));
    } else { // 'programados'
      contenido = [await this._renderScheduledPosts()];
    }

    this.shadowRoot.replaceChildren(
      h('style', { textContent: CSS }),
      h('header', {},
        h('button', { textContent: '‹', ariaLabel: 'Mes anterior', onclick: () => mover(-1) }),
        h('h2', { textContent: nombre }),
        h('button', { textContent: '›', ariaLabel: 'Mes siguiente', onclick: () => mover(1) }),
        toggle,
        igBtn,
        h('button', { textContent: 'Exportar JSON', onclick: () => this.exportar() }),
        h('button', { textContent: 'Activar avisos', onclick: () => this.activarAvisos() })),
      aviso,
      this._avisoAvisos ? h('p', { className: 'precio', style: 'font-size:13px;margin:0 0 6px', textContent: this._avisoAvisos }) : '',
      h('p', { className: 'precio', textContent: resumen }),
      ...contenido);
    if (overlayPrevio) this.shadowRoot.appendChild(overlayPrevio);
  }

  async _renderScheduledPosts() {
    try {
      const res = await fetch('/api/ig/scheduled');
      const posts = await res.json();
      const container = h('div', { className: 'scheduled-list' });
      if (!posts.length) {
        container.appendChild(h('p', { style: 'text-align:center;color:#888;padding:40px', textContent: 'No hay publicaciones programadas' }));
        return container;
      }
      for (const p of posts.sort((a,b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))) {
        const card = h('article', { className: `scheduled ${p.status}` }, [
          h('div', { className: 'scheduled-head' },
            h('strong', { textContent: `${p.mediaType} · ${new Date(p.scheduledAt).toLocaleString('es-AR')}` }),
            h('span', { className: `badge ${p.status}`, textContent: p.status })
          ),
          h('p', { className: 'caption', textContent: p.caption?.slice(0, 200) || '' }),
          h('div', { className: 'scheduled-actions' },
            h('button', { textContent: 'Cancelar', onclick: async () => {
              if (!confirm('Cancelar esta publicación?')) return;
              await fetch(`/api/ig/scheduled?id=${encodeURIComponent(p.id)}`, { method: 'DELETE' });
              this.render();
            }})
          )
        ]);
        container.appendChild(card);
      }
      return container;
    } catch (e) {
      return h('p', { style: 'color:#f87171', textContent: `Error cargando programados: ${e.message}` });
    }
  }

  _showIGPanel() {
    const overlay = h('div', { className: 'overlay' });
    const panel = h('div', { className: 'overlay-panel', style: 'max-width:600px;max-height:85vh' }, [
      h('div', { className: 'overlay-head' },
        h('strong', { textContent: 'Instagram Graph API' }),
        h('button', { textContent: 'Cerrar', onclick: () => overlay.remove() })
      ),
      
      // Connection status
      h('div', { id: 'ig-connection-status', style: 'margin-bottom:16px' }, [
        h('p', { style: 'font-size:13px;color:#aaa', textContent: 'Cargando estado...' })
      ]),
      
      // Tabs for reciprocity
      h('div', { className: 'reciprocity-tabs', style: 'display:flex;gap:4px;margin-bottom:12px;border-bottom:1px solid #333;padding-bottom:8px' }, [
        h('button', { className: 'recip-tab active', dataset: { tab: 'mutual' }, textContent: 'Mutuos', onclick: (e) => this._switchRecipTab(e.target.dataset.tab) }),
        h('button', { className: 'recip-tab', dataset: { tab: 'notFollowingBack' }, textContent: 'No me siguen', onclick: (e) => this._switchRecipTab(e.target.dataset.tab) }),
        h('button', { className: 'recip-tab', dataset: { tab: 'notFollowedBack' }, textContent: 'No los sigo', onclick: (e) => this._switchRecipTab(e.target.dataset.tab) }),
        h('button', { className: 'recip-tab', dataset: { tab: 'allFollowing' }, textContent: 'Siguiendo', onclick: (e) => this._switchRecipTab(e.target.dataset.tab) }),
        h('button', { className: 'recip-tab', dataset: { tab: 'allFollowers' }, textContent: 'Seguidores', onclick: (e) => this._switchRecipTab(e.target.dataset.tab) }),
      ]),
      
      // Sync button
      h('div', { style: 'display:flex;gap:8px;margin-bottom:12px;flex-wrap:wrap' }, [
        h('button', { className: 'main', textContent: '🔄 Sincronizar ahora', onclick: async () => {
          const btn = overlay.querySelector('button[onclick*="Sincronizar"]');
          btn.disabled = true; btn.textContent = 'Sincronizando...';
          const res = await fetch('/api/ig/reciprocity/sync', { method: 'POST' });
          const data = await res.json();
          btn.disabled = false; btn.textContent = '🔄 Sincronizar ahora';
          this._loadReciprocityData(overlay);
        }}),
        h('button', { textContent: '📋 Abrir perfil', style: 'background:#1a1a1a;border:1px solid #333', onclick: () => {
          const sel = overlay.querySelector('[data-selected-user]');
          if (sel) window.open(`https://instagram.com/${sel.dataset.selectedUser}`, '_blank');
        }}),
      ]),
      
      // Reciprocity content
      h('div', { id: 'reciprocity-content', style: 'max-height:50vh;overflow-y:auto' }, [
        h('p', { style: 'text-align:center;color:#888;padding:20px', textContent: 'Cargando...' })
      ]),
      
      h('hr', { style: 'margin:16px 0;border-color:#333' }),
      
      // Disconnect
      h('button', { className: 'main', textContent: 'Desconectar Instagram', style: 'background:#2a0a0a;border-color:#f87171;color:#f87171;width:100%', onclick: async () => {
        if (!confirm('Desconectar Instagram? Perderás los tokens guardados.')) return;
        await fetch('/api/ig/disconnect', { method: 'POST' });
        overlay.remove();
        this.render();
      }}),
      h('p', { style: 'font-size:12px;color:#888;margin-top:16px;text-align:center', textContent: 'Los posts programados se publican automáticamente via worker (cron cada minuto).' })
    ]);
    overlay.appendChild(panel);
    this.shadowRoot.appendChild(overlay);
    requestAnimationFrame(() => {
      overlay.classList.add('visible');
      this._loadConnectionStatus(overlay);
      this._loadReciprocityData(overlay);
    });
  }

  _switchRecipTab(tab) {
    const overlay = this.shadowRoot.querySelector('.overlay');
    if (!overlay) return;
    overlay.querySelectorAll('.recip-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    this._renderRecipTab(overlay, tab);
  }

  async _loadConnectionStatus(overlay) {
    try {
      const res = await fetch('/api/ig/status');
      const data = await res.json();
      const el = overlay.querySelector('#ig-connection-status');
      if (data.connected) {
        el.innerHTML = `
          <div style="display:flex;align-items:center;gap:12px;padding:12px;background:rgba(34,197,94,.1);border:1px solid rgba(34,197,94,.3);border-radius:8px">
            <span style="font-size:20px">✅</span>
            <div>
              <strong style="color:#4ade80">@${data.igUsername}</strong>
              <div style="font-size:12px;color:#888">${data.followers?.toLocaleString()} seguidores · ${data.mediaCount} posts</div>
              <div style="font-size:11px;color:#666">Token expira: ${new Date(data.tokenExpiresAt).toLocaleString('es-AR')}</div>
            </div>
          </div>`;
      } else {
        el.innerHTML = `<div style="padding:12px;background:rgba(248,113,113,.1);border:1px solid rgba(248,113,113,.3);border-radius:8px;color:#f87171">❌ No conectado: ${data.error || 'Desconocido'}</div>`;
      }
    } catch (e) {
      overlay.querySelector('#ig-connection-status').innerHTML = `<div style="color:#f87171">Error: ${e.message}</div>`;
    }
  }

  async _loadReciprocityData(overlay) {
    try {
      const res = await fetch('/api/ig/reciprocity');
      const data = await res.json();
      this._reciprocityCache = data;
      this._renderRecipTab(overlay, 'mutual');
      // Update counts on tabs
      const tabLabels = {
        mutual: 'Mutuos',
        notFollowingBack: 'No me siguen',
        notFollowedBack: 'No los sigo',
        allFollowing: 'Siguiendo',
        allFollowers: 'Seguidores',
      };
      const tabs = overlay.querySelectorAll('.recip-tab');
      tabs.forEach(btn => {
        const tab = btn.dataset.tab;
        const count = data.counts[tab] ?? (tab === 'allFollowing' ? data.counts.following : tab === 'allFollowers' ? data.counts.followers : 0);
        if (count !== undefined) btn.textContent = `${tabLabels[tab] || tab} (${count})`;
      });
    } catch (e) {
      overlay.querySelector('#reciprocity-content').innerHTML = `<div style="color:#f87171;text-align:center;padding:20px">Error: ${e.message}</div>`;
    }
  }

  _renderRecipTab(overlay, tab) {
    const data = this._reciprocityCache;
    if (!data) return;
    const container = overlay.querySelector('#reciprocity-content');
    
    // Build the correct list for each tab
    let list = [];
    let statusText = '';
    if (tab === 'mutual') {
      list = data.lists.mutual || [];
      statusText = '✓ Se siguen mutuamente';
    } else if (tab === 'notFollowingBack') {
      list = data.lists.notFollowingBack || [];
      statusText = 'Tú los sigues · Ellos NO te siguen';
    } else if (tab === 'notFollowedBack') {
      list = data.lists.notFollowedBack || [];
      statusText = 'Ellos te siguen · Tú NO los sigues';
    } else if (tab === 'allFollowing') {
      // Combine mutual + notFollowingBack = all following
      list = [...(data.lists.mutual || []), ...(data.lists.notFollowingBack || [])];
      statusText = 'Siguiendo';
    } else if (tab === 'allFollowers') {
      // Combine mutual + notFollowedBack = all followers
      list = [...(data.lists.mutual || []), ...(data.lists.notFollowedBack || [])];
      statusText = 'Seguidores';
    }
    
    if (!list.length) {
      container.innerHTML = `<p style="text-align:center;color:#888;padding:20px">Sin datos en esta pestaña</p>`;
      return;
    }
    
    // Deduplicate by ID (in case mutual appears in both)
    const seen = new Set();
    list = list.filter(u => {
      if (seen.has(u.id)) return false;
      seen.add(u.id);
      return true;
    });
    
    container.innerHTML = '';
    const table = h('table', { style: 'width:100%;border-collapse:collapse;font-size:13px' });
    const header = h('thead', {}, h('tr', { style: 'border-bottom:1px solid #333;position:sticky;top:0;background:#0d0d0f;z-index:1' }, [
      h('th', { style: 'padding:8px;text-align:left;color:#888;font-weight:500' }, '@usuario'),
      h('th', { style: 'padding:8px;text-align:left;color:#888;font-weight:500' }, statusText),
    ]));
    table.appendChild(header);
    const tbody = h('tbody', {});
    for (const user of list) {
      const row = h('tr', { style: 'border-bottom:1px solid #222;cursor:pointer', dataset: { userId: user.id, username: user.username } }, [
        h('td', { style: 'padding:10px 8px' }, [
          h('a', { href: `https://instagram.com/${user.username}`, target: '_blank', rel: 'noopener', style: 'color:#ec4899;text-decoration:none;font-weight:600', textContent: `@${user.username}` })
        ]),
        h('td', { style: 'padding:10px 8px;color:#aaa;font-size:12px' }, statusText),
      ]);
      row.onclick = () => {
        container.querySelectorAll('tr').forEach(r => r.classList.remove('selected'));
        row.classList.add('selected');
        row.dataset.selectedUser = user.username;
      };
      tbody.appendChild(row);
    }
    table.appendChild(tbody);
    container.appendChild(table);
  }

  // Vista general: grilla del mes con marcadores de eventos
  _gridMes(mm) {
    const [y, m] = mm.split('-').map(Number);
    const startDow = (new Date(y, m - 1, 1).getDay() + 6) % 7; // lunes = 0
    const dias = new Date(y, m, 0).getDate();
    const now = new Date();
    const hoyKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const porDia = new Map();
    for (const p of this.posts) {
      const k = p.scheduled_at.slice(0, 10);
      if (!porDia.has(k)) porDia.set(k, []);
      porDia.get(k).push(p);
    }
    const nodes = [];
    for (const d of ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom']) {
      nodes.push(h('div', { className: 'dow', textContent: d }));
    }
    for (let i = 0; i < startDow; i++) nodes.push(h('div', { className: 'dia vacia' }));
    for (let d = 1; d <= dias; d++) {
      const key = `${mm}-${String(d).padStart(2, '0')}`;
      const evs = porDia.get(key) || [];
      const cell = h('div', {
        className: `dia${evs.length ? ' tiene-evento' : ''}${key === hoyKey ? ' hoy' : ''}`,
        title: evs.length ? evs.map((e) => e.titulo).join(' · ') : '',
      }, h('span', { className: 'num', textContent: String(d) }));
      cell.dataset.dia = key; // dataset es de solo lectura: se asigna propiedad por propiedad
      if (evs.length) {
        const puntos = h('div', { className: 'puntos' });
        for (const ev of evs.slice(0, 4)) {
          // Color del punto según template
          const templateColor = 
            ev.template === 'servicio-precio' ? '' :  // rosa/default
            ev.template === 'canciones-grid' ? ' grid' :
            ev.template === 'impacto' ? ' impact' :
            ev.template === 'editorial' ? ' editorial' :
            ev.template === 'minimal' ? ' minimal' : '';
          const tipoClass = ev.tipo === 'agenda' ? ' agenda' : '';
          puntos.appendChild(h('span', { className: `punto${templateColor}${tipoClass}` }));
        }
        if (evs.length > 4) puntos.appendChild(h('span', { className: 'punto mas', textContent: `+${evs.length - 4}` }));
        cell.appendChild(puntos);
      }
      // Permitir click en cualquier día (con o sin eventos)
      cell.addEventListener('click', () => this._abrirDia(key, cell));
      nodes.push(cell);
    }
    return h('div', { className: 'grid-mes' }, ...nodes);
  }

  // Crear tarjeta con preview REAL usando ig-story-composer offscreen
  async _crearTarjetaConPreviewReal(post) {
    const vista = plantillaDe(post);
    const isCustom = post.id?.startsWith('custom-') || this.getCustomEvents().some((e) => e.id === post.id);
    const cambiar = (patch) => { this.set_(post.id, patch); this.render(); };

    // Template icon/color
    const templateIcons = {
      'servicio-precio': '💜',
      'editorial': '🟣',
      'canciones-grid': '🟢',
      'impacto': '🔴',
      'minimal': '🟠',
      'agenda': '🔵',
    };
    const templateLabels = {
      'servicio-precio': 'Servicio + Precio',
      'editorial': 'Editorial',
      'canciones-grid': 'Grid Canciones',
      'impacto': 'Impacto',
      'minimal': 'Minimal',
      'agenda': 'Agenda',
    };
    const tplIcon = templateIcons[vista.template] || '📄';
    const tplLabel = templateLabels[vista.template] || vista.template;

    // Generate REAL story preview using ig-story-composer offscreen
    let previewDataURL = '';
    let previewError = false;
    
    try {
      previewDataURL = await IgStoryComposer.renderOffscreenDataURL(vista, { 
        width: 1080, 
        ratio: vista.ratio || '9:16' 
      });
    } catch (e) {
      console.error('[Calendar] Preview render failed:', e);
      previewError = true;
    }

    // Quick actions
    const copyCTA = () => {
      const txt = vista.ctaText || vista.cta || `Mandá "${vista.keyword || 'INFO'}" por DM`;
      navigator.clipboard.writeText(txt)
        .then(() => this._toast('CTA copiado'))
        .catch(() => this._toast('Error copiando', true));
    };
    
    const actions = [
      h('button', { className: 'main', textContent: 'Abrir en plantilla', onclick: () => this.abrir(post) }),
      h('button', { textContent: '📝 CTA', onclick: copyCTA, title: 'Copiar texto CTA' }),
    ];
    
    if (isCustom) {
      actions.push(h('button', { 
        textContent: '🗑 Eliminar', 
        style: 'background:#2a0a0a;border-color:#f87171;color:#f87171',
        onclick: () => { if (confirm('Eliminar este evento personalizado?')) this.removeCustomEvent(post.id); }
      }));
    }

    // Create the card with REAL preview image
    const article = h('article', { className: post.tipo },
      h('strong', { textContent: post.titulo }),
      
      // REAL STORY PREVIEW - using offscreen rendered image
      h('div', { style: 'margin-bottom:12px;text-align:center' },
        previewDataURL 
          ? h('img', { 
              src: previewDataURL,
              alt: `Preview real de ${post.titulo}`,
              style: 'border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,.5);background:#090909;border:1px solid #222;max-width:100%;width:100%;height:auto;aspect-ratio:9/16;object-fit:cover' 
            })
          : h('div', { 
              style: 'aspect-ratio:9/16;border-radius:8px;background:#090909;border:1px solid #222;display:flex;align-items:center;justify-content:center;color:#666;font-size:12px',
              textContent: previewError ? 'Error generando preview' : 'Generando preview...'
            }),
        h('div', { style: 'margin-top:6px;font-size:11px;color:#666' }, 
          previewDataURL ? '✨ Preview real (1080×1920)' : '⚠ Preview no disponible',
          ' · ', tplIcon + ' ' + tplLabel + ' · ' + (vista.mode || vista.template))
      ),
      
      // Quick CTA copy
      h('div', { style: 'margin-bottom:8px;padding:8px 12px;background:rgba(236,72,153,.1);border-radius:6px;border:1px solid rgba(236,72,153,.3);font-size:12px;color:#ec4899;font-weight:600;display:flex;align-items:center;gap:8px' },
        h('span', { style: 'flex:1;text-align:left;white-space:nowrap;overflow:hidden;text-overflow:ellipsis' }, 
          (vista.ctaText || vista.cta || `Mandá "${vista.keyword || 'INFO'}" por DM`).slice(0, 50)
        ),
        h('button', { textContent: '📋', onclick: copyCTA, style: 'padding:2px 8px;font-size:11px;background:#1a1a1a;border:1px solid #333;border-radius:4px;cursor:pointer', title: 'Copiar CTA' })
      ),
      
      // EDIT FORM (same as card())
      h('div', { className: 'row' },
        h('input', { type: 'datetime-local', ariaLabel: 'Fecha', value: post.scheduled_at.slice(0, 16),
          onchange: (e) => e.target.value && cambiar({ scheduled_at: `${e.target.value}:00-03:00` }) }),
        h('select', { ariaLabel: 'Servicio', onchange: (e) => cambiar({ servicio: e.target.value }) },
          h('option', { value: '', textContent: 'Sin precio' }),
          ...SERVICIOS.map((s) => h('option', { value: s.id, textContent: s.nombre }))),
        h('input', { type: 'number', min: 0, max: 90, value: post.off, ariaLabel: '% de descuento',
          onchange: (e) => cambiar({ off: Math.min(90, Math.max(0, Number(e.target.value) || 0)) }) }),
        h('span', { textContent: '% off' })),
      h('textarea', { rows: 2, value: post.caption, ariaLabel: 'Texto', onchange: (e) => this.set_(post.id, { caption: e.target.value }) }),
      h('div', { className: 'row' }, 
        h('select', { ariaLabel: 'Variante', onchange: (e) => cambiar({ variante: e.target.value }) },
          ...Object.entries(VARIANTES).map(([value, textContent]) => h('option', { value, textContent }))),
        isCustom && post.plantillaGuardada ? h('span', { className: 'precio', style: 'font-size:11px;color:#5AA9FF', textContent: '💾 Plantilla guardada' }) : ''),
      h('div', { className: 'precio' }, h('b', { textContent: vista.headline }), h('div', { textContent: vista.subline })),
      h('div', { className: 'row' }, 
        h('label', {}, 'Consultas ', h('input', { type: 'number', min: 0, value: post.consultas || 0, onchange: (e) => cambiar({ consultas: Number(e.target.value) || 0 }) })),
        h('label', {}, 'Ventas ', h('input', { type: 'number', min: 0, value: post.ventas || 0, onchange: (e) => cambiar({ ventas: Number(e.target.value) || 0 }) }))),
      h('div', { className: 'row' }, ...actions)
    );

    // Set the service select value after creation
    const serviceSelect = article.querySelector('select[aria-label="Servicio"]');
    if (serviceSelect) serviceSelect.value = post.servicio || '';
    
    const varianteSelect = article.querySelector('select[aria-label="Variante"]');
    if (varianteSelect) varianteSelect.value = post.variante || 'cuota';

    return article;
  }

  // Morph (FLIP): la celda del día se transforma en la tarjeta del evento,
  // con la misma suavidad del hamburguesa → X.
  async _abrirDia(dayKey, cell) {
    const eventos = this.posts.filter((p) => p.scheduled_at.startsWith(dayKey));
    const [y, m, d] = dayKey.split('-');
    const fecha = new Date(Number(y), Number(m) - 1, Number(d)).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' });
    const overlay = h('div', { className: 'overlay' });
    const panel = h('div', { className: 'overlay-panel' },
      h('div', { className: 'overlay-head' },
        h('strong', { textContent: fecha }),
        h('button', { textContent: '✕ Cerrar', onclick: () => cerrar() })));
    
    if (eventos.length) {
      for (const ev of eventos) panel.appendChild(await this._crearTarjetaConPreviewReal(ev));
    } else {
      // Día sin eventos: mostrar formulario para crear uno nuevo
      panel.appendChild(this._formNuevoEvento(dayKey));
    }
    
    overlay.appendChild(panel);
    this.shadowRoot.appendChild(overlay);

    let closed = false;
    const flip = (el, destino) => {
      const first = destino.getBoundingClientRect();
      const last = el.getBoundingClientRect();
      const dx = (first.left + first.width / 2) - (last.left + last.width / 2);
      const dy = (first.top + first.height / 2) - (last.top + last.height / 2);
      const sx = Math.max(first.width / last.width, 0.04);
      const sy = Math.max(first.height / last.height, 0.04);
      return `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    };
    const cerrar = () => {
      if (closed) return;
      closed = true;
      window.removeEventListener('keydown', onKey);
      const cellNow = this.shadowRoot.querySelector(`[data-dia="${dayKey}"]`);
      if (cellNow) {
        panel.style.transition = 'transform .3s cubic-bezier(.2,.8,.2,1), opacity .28s ease';
        panel.style.transform = flip(panel, cellNow);
        panel.style.opacity = '0';
      }
      overlay.classList.remove('visible');
      const done = () => overlay.remove();
      panel.addEventListener('transitionend', done, { once: true });
      setTimeout(done, 420);
    };
    const onKey = (e) => { if (e.key === 'Escape') cerrar(); };
    window.addEventListener('keydown', onKey);
    overlay.addEventListener('click', (e) => { if (e.target === overlay) cerrar(); });

    requestAnimationFrame(() => {
      overlay.classList.add('visible');
      if (cell && cell.isConnected) {
        panel.style.transformOrigin = 'center center';
        panel.style.transform = flip(panel, cell);
        panel.style.opacity = '0.3';
        void panel.offsetWidth; // reflow: fija el estado inicial del morph
        panel.style.transition = 'transform .32s cubic-bezier(.2,.8,.2,1), opacity .26s ease';
        panel.style.transform = 'translate(0px, 0px) scale(1, 1)';
        panel.style.opacity = '1';
      }
    });
  }

  _formNuevoEvento(dayKey) {
    const article = h('article', { className: 'custom' });
    const tituloInput = h('input', { type: 'text', placeholder: 'Título del evento (ej: Subir beat)', style: 'width:100%' });
    const captionInput = h('textarea', { rows: 2, placeholder: 'Texto / caption para la historia', style: 'width:100%' });
    const servicioSelect = h('select', { style: 'width:100%' },
      h('option', { value: '', textContent: 'Sin servicio / precio' }),
      ...SERVICIOS.map((s) => h('option', { value: s.id, textContent: s.nombre })));
    const tipoSelect = h('select', { style: 'width:100%' },
      h('option', { value: 'custom', textContent: 'Evento personalizado' }),
      h('option', { value: 'fecha', textContent: 'Fecha conmemorativa' }),
      h('option', { value: 'agenda', textContent: 'Agenda abierta' }));
    
    const crear = () => {
      const titulo = tituloInput.value.trim();
      if (!titulo) { alert('Poné un título'); return; }
      const scheduled_at = `${dayKey}T18:00:00-03:00`;
      const id = `custom-${dayKey}-${titulo.replace(/\s+/g, '-').toLowerCase()}-${Date.now()}`;
      const event = {
        id,
        scheduled_at,
        tipo: tipoSelect.value,
        titulo,
        caption: captionInput.value.trim(),
        servicio: servicioSelect.value,
        off: 0,
        estado: 'borrador',
        media_url: '',
        ig_media_id: null,
      };
      this.addCustomEvent(event);
      cerrarOverlay();
    };
    
    const btnCrear = h('button', { className: 'main', textContent: '➕ Crear evento', onclick: crear });
    const btnAbrirComposer = h('button', { textContent: '🎨 Armar en Composer', onclick: () => {
      // Abrir composer con fecha preseleccionada
      sessionStorage.setItem('ig-calendar:prefill-date', dayKey);
      location.href = this.getAttribute('composer-url') || '/historia';
    }});
    
    article.append(
      h('label', {}, 'Título ', tituloInput),
      h('label', {}, 'Caption ', captionInput),
      h('label', {}, 'Servicio ', servicioSelect),
      h('label', {}, 'Tipo ', tipoSelect),
      h('div', { className: 'row' }, btnCrear, btnAbrirComposer)
    );
    
    const overlay = this.shadowRoot.querySelector('.overlay');
    const cerrarOverlay = () => {
      if (overlay) {
        overlay.classList.remove('visible');
        setTimeout(() => overlay.remove(), 280);
      }
    };
    
    return article;
  }
}

customElements.define('ig-calendar', IgCalendar);
