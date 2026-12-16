import { putBeats } from "../../lib/b2.mjs";
import { listBeats } from "../../server-unified.mjs";

export default async function handler(req, res) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`)
    return res.status(401).end();

  try {
    console.log("[cron] Starting beat sync...");
    const { beats } = await listBeats();
    console.log(`[cron] Got ${beats?.length} beats from scraper`);
    await putBeats(beats);
    console.log("[cron] Successfully uploaded to B2");
    res.json({ ok: true, count: beats.length, updatedAt: Date.now() });
  } catch (e) {
    console.error("[cron] FAILED:", e);
    res.status(500).json({ ok: false, error: e.message, stack: e.stack });
  }
}