// El Búnker · micro-interacciones compartidas: press + ripple + FLIP en paneles.
// El easing es el mismo del morph calendario→tarjeta del evento.
const EASE = 'cubic-bezier(.2,.8,.2,1)';
// Override para probar las animaciones en entornos con prefers-reduced-motion: reduce
// (p. ej. ?motion=on). Por defecto se honra la preferencia del sistema.
const forceMotion = new URLSearchParams(location.search).get('motion') === 'on';
const reduced = !forceMotion && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const SELECTOR = 'button, .btn, a.btn, [data-morph]';

// Marca los botones elegibles para el press/ripple
function attachPress(root = document) {
  root.querySelectorAll(SELECTOR).forEach((el) => el.classList.add('mbtn'));
}

// Ripple desde el punto del tap
document.addEventListener(
  'pointerdown',
  (e) => {
    const el = e.target.closest?.(SELECTOR);
    if (!el || reduced) return;
    const r = el.getBoundingClientRect();
    const d = Math.max(r.width, r.height) * 2;
    const s = document.createElement('span');
    s.className = 'mripple';
    s.style.width = s.style.height = `${d}px`;
    s.style.left = `${e.clientX - r.left - d / 2}px`;
    s.style.top = `${e.clientY - r.top - d / 2}px`;
    if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    if (getComputedStyle(el).overflow !== 'hidden') el.style.overflow = 'hidden';
    el.appendChild(s);
    setTimeout(() => s.remove(), 560);
  },
  { passive: true },
);

// FLIP: paneles con [data-morph-open="#id"] se abren/cierran creciendo desde el botón
function panelOpenState(panel) {
  if (!panel) return false;
  if (panel.hasAttribute('open')) return true; // <details>
  return panel.classList.contains('open') || panel.classList.contains('visible');
}

function flipFrom(trigger, panel, opening) {
  if (reduced || !panel) return;
  const first = trigger.getBoundingClientRect();
  const last = panel.getBoundingClientRect();
  const dx = first.left + first.width / 2 - (last.left + last.width / 2);
  const dy = first.top + first.height / 2 - (last.top + last.height / 2);
  const sx = Math.max(first.width / last.width, 0.04);
  const sy = Math.max(first.height / last.height, 0.04);
  panel.style.transformOrigin = 'center center';
  if (opening) {
    panel.style.transition = 'none';
    panel.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    panel.style.opacity = '0.3';
    void panel.offsetWidth; // reflow: fija el estado inicial del morph
    panel.style.transition = `transform .32s ${EASE}, opacity .26s ease`;
    panel.style.transform = 'translate(0, 0) scale(1, 1)';
    panel.style.opacity = '1';
  } else {
    panel.style.transition = `transform .3s ${EASE}, opacity .28s ease`;
    panel.style.transform = `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`;
    panel.style.opacity = '0';
    setTimeout(() => {
      panel.style.transition = 'none';
      panel.style.transform = '';
      panel.style.opacity = '';
    }, 320);
  }
}

let preState = null;
// Fase capture: lee el estado ANTES de que el toggle por defecto ocurra
document.addEventListener(
  'click',
  (e) => {
    const t = e.target.closest?.('[data-morph-open]');
    if (!t) return;
    const panel = document.querySelector(t.getAttribute('data-morph-open'));
    if (!panel) return;
    preState = panelOpenState(panel);
  },
  true,
);

// Fase bubble: el toggle ya ocurrió; anima hacia el nuevo estado
document.addEventListener('click', (e) => {
  const t = e.target.closest?.('[data-morph-open]');
  if (!t) return;
  const panel = document.querySelector(t.getAttribute('data-morph-open'));
  if (!panel) return;
  const post = panelOpenState(panel);
  if (preState === null || preState === post) {
    preState = null;
    return;
  }
  flipFrom(t, panel, post);
  preState = null;
});

attachPress();