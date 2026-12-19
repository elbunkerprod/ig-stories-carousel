/**
 * Instagram Publish Worker
 * Runs every minute, processes due scheduled posts.
 * Usage: node ig-publish-worker.mjs
 * Or add to cron: * * * * * cd /path && node ig-publish-worker.mjs >> logs/ig-worker.log 2>&1
 */

import { processDuePosts, getConnectionStatus } from "./lib/ig-api.mjs";

async function run() {
  console.log(`[${new Date().toISOString()}] IG Publish Worker starting...`);
  const status = await getConnectionStatus();
  if (!status.connected) {
    console.log("[IG] Not connected, skipping.");
    return;
  }
  console.log(`[IG] Connected as @${status.igUsername} (${status.igUserId})`);

  const queue = await processDuePosts();
  const pending = queue.filter((p) => p.status === "pending").length;
  const published = queue.filter((p) => p.status === "published").length;
  const failed = queue.filter((p) => p.status === "failed").length;
  console.log(`[IG] Queue: ${pending} pending, ${published} published, ${failed} failed`);
}

run().catch((e) => {
  console.error("[IG] Worker error:", e);
  process.exit(1);
});