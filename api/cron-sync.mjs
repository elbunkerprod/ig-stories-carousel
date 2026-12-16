import { putBeats } from "../../lib/b2.mjs";
import { listBeats } from "../../server-unified.mjs";

export default async function handler(req, res) {
  if (req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`)
    return res.status(401).end();

  try {
    const { beats } = await listBeats();
    await putBeats(beats);
    res.json({ ok: true, count: beats.length, updatedAt: Date.now() });
  } catch (e) {
    console.error("Cron sync failed:", e);
    res.status(500).json({ ok: false, error: e.message });
  }
}