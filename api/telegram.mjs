// Telegram Bot API handler for El Búnker
// Handles webhook and sends notifications for calendar events

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const CRON_SECRET = process.env.CRON_SECRET;

if (!BOT_TOKEN || !CHAT_ID) {
  console.warn('[Telegram] Missing TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID');
}

const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`;

async function sendMessage(text, options = {}) {
  if (!BOT_TOKEN || !CHAT_ID) return { ok: false, error: 'Missing config' };
  
  try {
    const res = await fetch(`${TELEGRAM_API}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
        ...options
      })
    });
    return res.json();
  } catch (e) {
    console.error('[Telegram] sendMessage failed:', e);
    return { ok: false, error: e.message };
  }
}

async function sendPhoto(photoUrl, caption = '') {
  if (!BOT_TOKEN || !CHAT_ID) return { ok: false, error: 'Missing config' };
  
  try {
    const res = await fetch(`${TELEGRAM_API}/sendPhoto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        photo: photoUrl,
        caption,
        parse_mode: 'HTML'
      })
    });
    return res.json();
  } catch (e) {
    console.error('[Telegram] sendPhoto failed:', e);
    return { ok: false, error: e.message };
  }
}

function formatEventMessage(event, type = 'today') {
  const prefix = type === 'today' ? '🔔 <b>¡Hoy!</b>' : '⏰ <b>Mañana</b>';
  const service = event.servicio ? ` — <b>${event.servicio}</b>` : '';
  const discount = event.off ? ` (${event.off}% OFF)` : '';
  
  return `${prefix}\n${event.titulo}${service}${discount}\n\n${event.caption || ''}`;
}

async function checkAndNotifyEvents() {
  const KEY = 'ig-calendar:v1';
  let events = [];
  
  try {
    // In a serverless environment, we can't access localStorage directly
    // We'll fetch from the API instead
    const response = await fetch(`${process.env.BUNKER_SITE_URL || 'https://posts.elbunker.com.ar'}/api/calendar-events`, {
      headers: { 'Authorization': `Bearer ${CRON_SECRET}` }
    });
    
    if (response.ok) {
      const data = await response.json();
      events = data.events || [];
    }
  } catch (e) {
    console.error('[Telegram] Failed to fetch calendar events:', e);
    return { ok: false, error: e.message };
  }
  
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  
  const todayStr = today.toISOString().slice(0, 10);
  const tomorrowStr = tomorrow.toISOString().slice(0, 10);
  
  const todayEvents = [];
  const tomorrowEvents = [];
  
  for (const event of events) {
    const eventDate = event.scheduled_at?.slice(0, 10);
    if (eventDate === todayStr) todayEvents.push(event);
    if (eventDate === tomorrowStr) tomorrowEvents.push(event);
  }
  
  const results = [];
  
  // Notify for today's events
  for (const event of todayEvents) {
    const msg = formatEventMessage(event, 'today');
    const result = await sendMessage(msg);
    results.push({ event: event.titulo, type: 'today', ...result });
  }
  
  // Notify for tomorrow's events
  for (const event of tomorrowEvents) {
    const msg = formatEventMessage(event, 'tomorrow');
    const result = await sendMessage(msg);
    results.push({ event: event.titulo, type: 'tomorrow', ...result });
  }
  
  return { ok: true, results };
}

export default async function handler(req, res) {
  // Verify cron secret
  const auth = req.headers?.authorization || req.headers?.Authorization;
  if (auth !== `Bearer ${CRON_SECRET}`) {
    return res.status(401).json({ ok: false, error: 'Unauthorized' });
  }
  
  // Handle webhook
  if (req.method === 'POST' && req.body) {
    // Handle Telegram webhook updates if needed
    return res.json({ ok: true });
  }
  
  // Run scheduled check
  try {
    const result = await checkAndNotifyEvents();
    res.json({ ok: true, ...result });
  } catch (e) {
    console.error('[Telegram] Cron failed:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
}

export { sendMessage, sendPhoto, checkAndNotifyEvents };