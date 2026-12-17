// Telegram Webhook Handler for El Búnker
// Receives updates from Telegram and processes commands

const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME;

const TELEGRAM_API = `https://api.telegram.org/bot${BOT_TOKEN}`;

async function sendMessage(text, options = {}) {
  if (!BOT_TOKEN || !CHAT_ID) return { ok: false, error: 'Missing config' };
  
  try {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: CHAT_ID,
        text,
        parse_mode: 'HTML',
        disable_web_page_preview: true
      })
    });
    return res.json();
  } catch (e) {
    console.error('[Telegram] sendMessage failed:', e);
    return { ok: false, error: e.message };
  }
}

async function handleCommand(text, chatId) {
  const cmd = text.trim().split(' ')[0].toLowerCase();
  
  switch (cmd) {
    case '/start':
      return sendMessage(
        '🤖 <b>Bot de El Búnker</b>\n\n' +
        'Te avisaré 1 día antes y el mismo día de cada evento del calendario.\n\n' +
        'Comandos:\n' +
        '• /hoy — Eventos de hoy\n' +
        '• /manana — Eventos de mañana\n' +
        '• /semana — Eventos de la semana\n' +
        '• /ayuda — Esta ayuda',
        { parse_mode: 'HTML' }
      );
      
    case '/hoy':
      return sendMessage('🔔 <b>Eventos de hoy</b>\n\n' + await getEventsText('today'));
      
    case '/manana':
      return sendMessage('⏰ <b>Eventos de mañana</b>\n\n' + await getEventsText('tomorrow'));
      
    case '/semana':
      return sendMessage('📅 <b>Eventos de la semana</b>\n\n' + await getEventsText('week'));
      
    case '/ayuda':
      return sendMessage(
        '🤖 <b>Bot de El Búnker - Ayuda</b>\n\n' +
        '• /hoy — Ver eventos de hoy\n' +
        '• /manana — Ver eventos de mañana\n' +
        '• /semana — Ver eventos de la semana\n' +
        '• /ayuda — Esta ayuda',
        { parse_mode: 'HTML' }
      );
      
    default:
      return sendMessage('Comando no reconocido. Usa /ayuda para ver comandos.');
  }
}

async function getEventsText(type) {
  // In production, fetch from the calendar API
  // For now return placeholder
  if (type === 'today') return '📅 No hay eventos programados para hoy.';
  if (type === 'tomorrow') return '📅 No hay eventos programados para mañana.';
  return '📅 No hay eventos programados esta semana.';
}

async function handleCallbackQuery(callbackQuery) {
  const data = callbackQuery.data;
  const chatId = callbackQuery.message.chat.id;
  const messageId = callbackQuery.message.message_id;
  
  if (data.startsWith('event_')) {
    const eventId = data.split('_')[1];
    // Handle event details
    return sendMessage(`Evento: ${eventId}`, { chat_id: chatId });
  }
}

export default async function handler(req, res) {
  // Verify webhook secret if configured
  const secret = req.headers['x-telegram-bot-api-secret-token'];
  if (process.env.TELEGRAM_WEBHOOK_SECRET && secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
    return res.status(401).json({ ok: false, error: 'Invalid secret' });
  }
  
  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }
  
  const update = req.body;
  
  try {
    if (update.message) {
      const chatId = update.message.chat.id;
      // Only respond to authorized chat
      if (String(update.message.chat.id) !== process.env.TELEGRAM_CHAT_ID) {
        return res.json({ ok: true });
      }
      
      if (update.message.text?.startsWith('/')) {
        await handleCommand(update.message.text, update.message.chat.id);
      }
    } else if (update.callback_query) {
      await handleCallbackQuery(update.callback_query);
    }
    
    res.json({ ok: true });
  } catch (e) {
    console.error('[Telegram Webhook] Error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
}

export { sendMessage };