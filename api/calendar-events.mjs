// Calendar Events API for Telegram bot notifications
// Returns all calendar events for Telegram bot to check upcoming dates

import { generar } from "../ig-calendar/ig-calendar.js";
import { plantillaDe, precioDe } from "../ig-story/services.config.js";

const KEY = 'ig-calendar:v1';
const PACK = 'mezcla-mastering';

function getStoredEdits() {
  // In serverless environment, we can't access localStorage
  // Return empty edits for now - events are based on generated calendar
  return {};
}

function getPosts(year = null) {
  const currentYear = year || new Date().getFullYear();
  const edits = getStoredEdits();
  return generar(currentYear)
    .map((p) => ({ ...p, ...edits[p.id] }))
    .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at));
}

export default async function handler(req, res) {
  // Verify auth
  const auth = req.headers?.authorization || req.headers?.Authorization;
  const cronSecret = process.env.CRON_SECRET;
  
  if (cronSecret) {
    const authHeader = req.headers?.authorization || req.headers?.Authorization;
    if (authHeader !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ ok: false, error: 'Unauthorized' });
    }
  }
  
  try {
    const year = parseInt(req.query?.year) || new Date().getFullYear();
    const posts = getPosts(year);
    
    // Enrich with plantilla data
    const events = posts.map((p) => {
      const tpl = plantillaDe(p);
      const precio = precioDe(p);
      return {
        ...p,
        plantilla: tpl,
        precio: precio,
        // Add computed fields for easier filtering
        event_date: p.scheduled_at?.slice(0, 10),
        event_time: p.scheduled_at?.slice(11, 16),
        is_today: p.scheduled_at?.startsWith(new Date().toISOString().slice(0, 10)),
        is_tomorrow: p.scheduled_at?.startsWith(
          new Date(Date.now() + 86400000).toISOString().slice(0, 10)
        )
      };
    });
    
    res.json({
      ok: true,
      year,
      count: events.length,
      events
    });
  } catch (e) {
    console.error('[Calendar Events API] Error:', e);
    res.status(500).json({ ok: false, error: e.message });
  }
}