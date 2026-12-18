/* El Búnker Tools — PWA registration & install/notify helpers (ES module)
 * Expone window.BunkerPWA = { install, canInstall, notify, askPermission }
 * Añade botones flotantes "Instalar app" / "Activar avisos".
 */

const SW_PATH = '/sw.js';
const ICON_192 = '/pwa/icons/icon-192.png';

let deferredPrompt = null;
let swRegistration = null;

// ---------- Service worker ----------

let reloadingForUpdate = false;

async function registerSW() {
  if (!('serviceWorker' in navigator)) return null;
  if (location.protocol === 'file:') return null;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (reloadingForUpdate) return;
    reloadingForUpdate = true;
    window.location.reload();
  });
  try {
    const registration = await navigator.serviceWorker.register(SW_PATH, {
      scope: '/',
      type: 'module',
    });
    swRegistration = registration;
    if (registration.waiting) registration.waiting.postMessage({ type: 'SKIP_WAITING' });
    registration.update?.().catch(() => {});
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') registration.update?.().catch(() => {});
    });
    return registration;
  } catch (err) {
    console.warn('[BunkerPWA] Service worker registration failed:', err);
    return null;
  }
}

// ---------- Install prompt ----------

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  renderInstallButton();
});

window.addEventListener('appinstalled', () => {
  deferredPrompt = null;
  removeFloatingButtons();
});

function canInstall() {
  return deferredPrompt !== null;
}

async function install() {
  if (!deferredPrompt) return false;
  deferredPrompt.prompt();
  try {
    const choice = await deferredPrompt.userChoice;
    deferredPrompt = null;
    removeFloatingButtons();
    return choice && choice.outcome === 'accepted';
  } catch {
    return false;
  }
}

// ---------- Notifications ----------

async function askPermission() {
  if (!('Notification' in window)) return 'unsupported';
  if (Notification.permission !== 'default') return Notification.permission;
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

async function notify(title, body, url) {
  if (!('Notification' in window)) return null;
  if (Notification.permission !== 'granted') return null;

  const registration = swRegistration || (await registerSW());
  const data = url ? { url } : undefined;
  const options = {
    body: body || '',
    icon: ICON_192,
    badge: ICON_192,
    data,
  };

  if (registration && registration.showNotification) {
    try {
      return await registration.showNotification(title, options);
    } catch (err) {
      console.warn('[BunkerPWA] showNotification failed:', err);
    }
  }
  try {
    return new Notification(title, options);
  } catch {
    return null;
  }
}

window.addEventListener('bunker:notify-today', (event) => {
  const detail = event && event.detail ? event.detail : {};
  if (detail.title || detail.body) {
    notify(detail.title || 'El Búnker Tools', detail.body, detail.url);
  }
});

// ---------- Floating buttons ----------

const STYLE_ID = 'bunker-pwa-styles';
const INSTALL_BTN_ID = 'bunker-pwa-install';
const NOTIFY_BTN_ID = 'bunker-pwa-notify';

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
    .bunker-pwa-btn {
      position: fixed;
      bottom: 16px;
      z-index: 2147483000;
      display: inline-flex;
      align-items: center;
      gap: 8px;
      padding: 10px 18px;
      border: 1px solid rgba(236, 72, 153, 0.45);
      border-radius: 9999px;
      background: #18181b;
      color: #fafafa;
      font: 500 13px/1 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      cursor: pointer;
      box-shadow: 0 4px 16px rgba(0, 0, 0, 0.5);
      transition: background 0.15s ease, border-color 0.15s ease;
    }
    .bunker-pwa-btn:hover { background: #27272a; border-color: #ec4899; }
    .bunker-pwa-btn .bunker-pwa-dot {
      width: 8px;
      height: 8px;
      border-radius: 50%;
      background: #ec4899;
      flex: none;
    }
    #${INSTALL_BTN_ID} { right: 16px; }
    #${NOTIFY_BTN_ID} { right: 148px; }
  `;
  document.head.appendChild(style);
}

function renderInstallButton() {
  if (!canInstall()) return;
  if (document.getElementById(INSTALL_BTN_ID)) return;
  ensureStyles();
  const btn = document.createElement('button');
  btn.id = INSTALL_BTN_ID;
  btn.className = 'bunker-pwa-btn';
  btn.type = 'button';
  btn.innerHTML = '<span class="bunker-pwa-dot" aria-hidden="true"></span>Instalar app';
  btn.addEventListener('click', () => install());
  document.body.appendChild(btn);
  renderNotifyButton();
}

function renderNotifyButton() {
  if (!('Notification' in window)) return;
  if (Notification.permission !== 'default') return;
  if (document.getElementById(NOTIFY_BTN_ID)) return;
  ensureStyles();
  const btn = document.createElement('button');
  btn.id = NOTIFY_BTN_ID;
  btn.className = 'bunker-pwa-btn';
  btn.type = 'button';
  btn.innerHTML = '<span class="bunker-pwa-dot" aria-hidden="true"></span>Activar avisos';
  btn.addEventListener('click', async () => {
    const state = await askPermission();
    if (state === 'granted') btn.remove();
  });
  document.body.appendChild(btn);
}

function removeFloatingButtons() {
  const installBtn = document.getElementById(INSTALL_BTN_ID);
  if (installBtn) installBtn.remove();
  const notifyBtn = document.getElementById(NOTIFY_BTN_ID);
  if (notifyBtn) notifyBtn.remove();
}

// ---------- Boot ----------

window.BunkerPWA = { install, canInstall, notify, askPermission };

function boot() {
  registerSW();
  // Si el prompt ya ocurrió antes de cargar este módulo, no hay forma de
  // recuperarlo; los botones se muestran solo en eventos futuros.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderNotifyButton);
  } else {
    renderNotifyButton();
  }
}

boot();

export { install, canInstall, notify, askPermission };