import { putBeats } from "../lib/b2.mjs";
import { listBeats } from "../server-unified.mjs";

export default async function handler(req, res) {
  const auth = req.headers?.authorization || req.headers?.Authorization;
  if (auth !== `Bearer ${process.env.CRON_SECRET}`)
    return res.status(401).end();

  try {
    console.log("[cron] Starting beat sync...");
    console.log("[cron] ENV check:", { 
      hasB2Endpoint: !!process.env.B2_ENDPOINT,
      hasB2Region: !!process.env.B2_REGION,
      hasB2Bucket: !!process.env.B2_BUCKET_NAME,
      hasB2KeyId: !!process.env.B2_KEY_ID,
      hasB2AppKey: !!process.env.B2_APPLICATION_KEY,
    });
    
    const { beats } = await listBeats("", { force: true });
    console.log(`[cron] Got ${beats?.length} beats from scraper`);
    
    await putBeats(beats);
    console.log("[cron] Successfully uploaded to B2");
    res.json({ ok: true, count: beats.length, updatedAt: Date.now() });
  } catch (e) {
    console.error("[cron] FAILED:", e);
    res.status(500).json({ ok: false, error: e.message, stack: e.stack });
  }
}