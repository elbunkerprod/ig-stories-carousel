/**
 * Instagram Graph API integration
 * - OAuth flow (auth URL, callback, token exchange)
 * - Long-lived token management (60d + auto-refresh)
 * - Media container creation + scheduled publishing
 * - Webhook verification + handlers (follow/unfollow/mention/comment)
 */

import { readFile, writeFile } from "fs/promises";
import { join } from "path";
import crypto from "crypto";

const ROOT = process.cwd();
const TOKEN_FILE = join(ROOT, "data", "ig-tokens.json");
const ENCRYPTION_KEY = process.env.IG_TOKEN_ENC_KEY || "dev-key-change-in-production-32b!";

// --- Config from env ---
export const IG_CONFIG = {
  appId: process.env.IG_APP_ID || "",
  appSecret: process.env.IG_APP_SECRET || "",
  redirectUri: process.env.IG_REDIRECT_URI || "http://localhost:4321/api/ig/callback",
  scopes: [
    "instagram_graph_user_profile",
    "instagram_graph_user_media",
    "pages_show_list",
    "pages_read_engagement",
    "instagram_content_publish",
    "instagram_manage_comments",
    "instagram_manage_insights",
  ],
  graphVersion: "v20.0",
  graphBase: "https://graph.facebook.com",
};

// --- Simple AES-256-GCM encryption for token storage ---
function encrypt(text) {
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(ENCRYPTION_KEY, "salt", 32);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return Buffer.concat([iv, authTag, enc]).toString("base64");
}

function decrypt(encB64) {
  const buf = Buffer.from(encB64, "base64");
  const iv = buf.subarray(0, 12);
  const authTag = buf.subarray(12, 28);
  const data = buf.subarray(28);
  const key = crypto.scryptSync(ENCRYPTION_KEY, "salt", 32);
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
}

// --- Token persistence ---
async function loadTokens() {
  try {
    const raw = await readFile(TOKEN_FILE, "utf8");
    const parsed = JSON.parse(raw);
    return {
      accessToken: parsed.accessToken ? decrypt(parsed.accessToken) : null,
      refreshToken: parsed.refreshToken ? decrypt(parsed.refreshToken) : null,
      expiresAt: parsed.expiresAt || 0,
      igUserId: parsed.igUserId || null,
      pageId: parsed.pageId || null,
    };
  } catch {
    return { accessToken: null, refreshToken: null, expiresAt: 0, igUserId: null, pageId: null };
  }
}

async function saveTokens(tokens) {
  const toStore = {
    accessToken: tokens.accessToken ? encrypt(tokens.accessToken) : null,
    refreshToken: tokens.refreshToken ? encrypt(tokens.refreshToken) : null,
    expiresAt: tokens.expiresAt || 0,
    igUserId: tokens.igUserId || null,
    pageId: tokens.pageId || null,
  };
  await writeFile(TOKEN_FILE, JSON.stringify(toStore, null, 2), "utf8");
}

// --- OAuth ---
export function getAuthUrl(state = "default") {
  const params = new URLSearchParams({
    client_id: IG_CONFIG.appId,
    redirect_uri: IG_CONFIG.redirectUri,
    scope: IG_CONFIG.scopes.join(","),
    response_type: "code",
    state,
  });
  return `https://www.facebook.com/${IG_CONFIG.graphVersion}/dialog/oauth?${params}`;
}

export async function exchangeCodeForToken(code) {
  const params = new URLSearchParams({
    client_id: IG_CONFIG.appId,
    client_secret: IG_CONFIG.appSecret,
    redirect_uri: IG_CONFIG.redirectUri,
    code,
  });
  const res = await fetch(`${IG_CONFIG.graphBase}/${IG_CONFIG.graphVersion}/oauth/access_token?${params}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Token exchange failed");
  return data; // { access_token, token_type, expires_in }
}

export async function getLongLivedToken(shortToken) {
  const params = new URLSearchParams({
    grant_type: "fb_exchange_token",
    client_id: IG_CONFIG.appId,
    client_secret: IG_CONFIG.appSecret,
    fb_exchange_token: shortToken,
  });
  const res = await fetch(`${IG_CONFIG.graphBase}/${IG_CONFIG.graphVersion}/oauth/access_token?${params}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Long-lived token exchange failed");
  return data; // { access_token, token_type, expires_in }
}

export async function refreshLongLivedToken(longToken) {
  const params = new URLSearchParams({
    grant_type: "ig_refresh_token",
    access_token: longToken,
  });
  const res = await fetch(`${IG_CONFIG.graphBase}/${IG_CONFIG.graphVersion}/refresh_access_token?${params}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || "Token refresh failed");
  return data; // { access_token, token_type, expires_in }
}

// --- Token management ---
export async function getValidAccessToken() {
  const tokens = await loadTokens();
  if (!tokens.accessToken) return null;

  const now = Date.now();
  // Refresh if expires in < 7 days
  if (tokens.expiresAt - now < 7 * 24 * 60 * 60 * 1000) {
    try {
      const refreshed = await refreshLongLivedToken(tokens.accessToken);
      const newExpiresAt = now + (refreshed.expires_in || 5184000) * 1000;
      await saveTokens({
        accessToken: refreshed.access_token,
        refreshToken: tokens.refreshToken,
        expiresAt: newExpiresAt,
        igUserId: tokens.igUserId,
        pageId: tokens.pageId,
      });
      return refreshed.access_token;
    } catch (e) {
      console.error("[IG] Token refresh failed:", e.message);
      return tokens.accessToken; // fallback to current
    }
  }
  return tokens.accessToken;
}

export async function setTokensFromAuth(code) {
  const short = await exchangeCodeForToken(code);
  const long = await getLongLivedToken(short.access_token);
  const expiresAt = Date.now() + (long.expires_in || 5184000) * 1000;

  // Fetch IG user ID and page ID
  const me = await graphGet("/me", { fields: "id,name,instagram_business_account{id}" }, long.access_token);
  const igUserId = me.instagram_business_account?.id || me.id;
  const pageId = me.id;

  await saveTokens({
    accessToken: long.access_token,
    refreshToken: null, // FB doesn't return refresh token for ig_refresh_token flow
    expiresAt,
    igUserId,
    pageId,
  });
  return { igUserId, pageId, expiresAt };
}

// --- Generic Graph API call ---
export async function graphGet(path, params = {}, token = null) {
  const accessToken = token || await getValidAccessToken();
  if (!accessToken) throw new Error("No access token");
  const qs = new URLSearchParams({ ...params, access_token: accessToken }).toString();
  const res = await fetch(`${IG_CONFIG.graphBase}/${IG_CONFIG.graphVersion}${path}?${qs}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Graph GET ${path} failed`);
  return data;
}

export async function graphPost(path, body, token = null) {
  const accessToken = token || await getValidAccessToken();
  if (!accessToken) throw new Error("No access token");
  const res = await fetch(`${IG_CONFIG.graphBase}/${IG_CONFIG.graphVersion}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, access_token: accessToken }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error?.message || `Graph POST ${path} failed`);
  return data;
}

// --- Media publishing ---
export async function createMediaContainer(imageUrl, caption, isCarousel = false, children = []) {
  const igUserId = (await loadTokens()).igUserId;
  if (!igUserId) throw new Error("IG user ID not set");

  const body = {
    media_type: isCarousel ? "CAROUSEL" : "IMAGE",
    image_url: imageUrl,
    caption,
  };
  if (isCarousel && children.length) {
    body.children = children.map((url) => ({ image_url: url }));
  }
  return graphPost(`/${igUserId}/media`, body);
}

export async function createVideoMediaContainer(videoUrl, caption, coverUrl = null) {
  const igUserId = (await loadTokens()).igUserId;
  if (!igUserId) throw new Error("IG user ID not set");

  const body = {
    media_type: "REELS",
    video_url: videoUrl,
    caption,
  };
  if (coverUrl) body.cover_url = coverUrl;
  return graphPost(`/${igUserId}/media`, body);
}

export async function publishMedia(containerId, scheduledPublishTime = null) {
  const igUserId = (await loadTokens()).igUserId;
  if (!igUserId) throw new Error("IG user ID not set");

  const body = { creation_id: containerId };
  if (scheduledPublishTime) {
    body.scheduled_publish_time = Math.floor(scheduledPublishTime / 1000); // unix seconds
    body.publish_mode = "SCHEDULED";
  }
  return graphPost(`/${igUserId}/media_publish`, body);
}

export async function getMediaStatus(containerId) {
  return graphGet(`/${containerId}`, { fields: "status_code,status" });
}

// --- Scheduled posts queue (simple file-based) ---
const QUEUE_FILE = join(ROOT, "data", "ig-scheduled.json");

async function loadQueue() {
  try {
    const raw = await readFile(QUEUE_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

async function saveQueue(queue) {
  await writeFile(QUEUE_FILE, JSON.stringify(queue, null, 2), "utf8");
}

export async function schedulePost({ mediaType, imageUrl, videoUrl, coverUrl, caption, scheduledAt, postId }) {
  const queue = await loadQueue();
  const item = {
    id: postId || crypto.randomUUID(),
    mediaType,
    imageUrl,
    videoUrl,
    coverUrl,
    caption,
    scheduledAt: new Date(scheduledAt).toISOString(),
    status: "pending",
    createdAt: new Date().toISOString(),
    containerId: null,
    publishId: null,
    error: null,
  };
  queue.push(item);
  await saveQueue(queue);
  return item;
}

export async function getScheduledPosts() {
  return loadQueue();
}

export async function cancelScheduledPost(id) {
  const queue = await loadQueue();
  const idx = queue.findIndex((p) => p.id === id);
  if (idx >= 0) {
    queue.splice(idx, 1);
    await saveQueue(queue);
    return true;
  }
  return false;
}

// --- Worker: process due posts ---
export async function processDuePosts() {
  const queue = await loadQueue();
  const now = Date.now();
  let changed = false;

  for (const item of queue) {
    if (item.status !== "pending") continue;
    const scheduled = new Date(item.scheduledAt).getTime();
    if (scheduled > now + 60000) continue; // not yet due (1min buffer)

    try {
      let container;
      if (item.mediaType === "VIDEO" || item.mediaType === "REELS") {
        container = await createVideoMediaContainer(item.videoUrl, item.caption, item.coverUrl);
      } else if (item.mediaType === "CAROUSEL") {
        // For carousel, imageUrl is first, children would need to be stored
        container = await createMediaContainer(item.imageUrl, item.caption, true, []);
      } else {
        container = await createMediaContainer(item.imageUrl, item.caption);
      }

      item.containerId = container.id;
      const publish = await publishMedia(container.id, scheduled);
      item.publishId = publish.id;
      item.status = "published";
      changed = true;
    } catch (e) {
      item.status = "failed";
      item.error = e.message;
      changed = true;
    }
  }

  if (changed) await saveQueue(queue);
  return queue;
}

// --- Reciprocity tracking (followers vs following) ---
const RECIPROCITY_FILE = join(ROOT, "data", "ig-reciprocity.json");

async function loadReciprocity() {
  try {
    const raw = await readFile(RECIPROCITY_FILE, "utf8");
    return JSON.parse(raw);
  } catch {
    return { followers: {}, following: {}, lastSync: 0 };
  }
}

async function saveReciprocity(data) {
  await writeFile(RECIPROCITY_FILE, JSON.stringify(data, null, 2), "utf8");
}

// Fetch all followers (paginated)
export async function fetchAllFollowers(igUserId, token) {
  const all = [];
  let after = null;
  do {
    const params = { fields: "id,username", limit: 100 };
    if (after) params.after = after;
    const res = await graphGet(`/${igUserId}/followers`, params, token);
    if (res.data) all.push(...res.data);
    after = res.paging?.cursors?.after;
  } while (after);
  return all;
}

// Fetch all following (paginated) - requires instagram_manage_insights or similar
export async function fetchAllFollowing(igUserId, token) {
  const all = [];
  let after = null;
  do {
    const params = { fields: "id,username", limit: 100 };
    if (after) params.after = after;
    const res = await graphGet(`/${igUserId}/following`, params, token);
    if (res.data) all.push(...res.data);
    after = res.paging?.cursors?.after;
  } while (after);
  return all;
}

// Full sync from Graph API
export async function syncReciprocity() {
  const tokens = await loadTokens();
  if (!tokens.accessToken || !tokens.igUserId) return { ok: false, error: "Not connected" };
  
  try {
    const [followers, following] = await Promise.all([
      fetchAllFollowers(tokens.igUserId, tokens.accessToken),
      fetchAllFollowing(tokens.igUserId, tokens.accessToken),
    ]);
    
    const followersMap = {};
    for (const f of followers) followersMap[f.id] = { id: f.id, username: f.username, followedAt: Date.now() };
    
    const followingMap = {};
    for (const f of following) followingMap[f.id] = { id: f.id, username: f.username, followedAt: Date.now() };
    
    await saveReciprocity({
      followers: followersMap,
      following: followingMap,
      lastSync: Date.now(),
    });
    
    return { ok: true, followers: followers.length, following: following.length };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

// Update from webhook event
export async function updateReciprocityFromWebhook(events) {
  const data = await loadReciprocity();
  let changed = false;
  
  for (const ev of events) {
    if (ev.type === "follow" && ev.data?.follower_id) {
      const id = ev.data.follower_id;
      if (!data.followers[id]) {
        data.followers[id] = { id, username: ev.data.username || `user_${id}`, followedAt: Date.now() };
        changed = true;
      }
    } else if (ev.type === "unfollow" && ev.data?.follower_id) {
      const id = ev.data.follower_id;
      if (data.followers[id]) {
        delete data.followers[id];
        changed = true;
      }
    }
  }
  
  if (changed) await saveReciprocity(data);
  return data;
}

// Get reciprocity data for UI
export async function getReciprocityData() {
  const data = await loadReciprocity();
  const followers = Object.values(data.followers || {});
  const following = Object.values(data.following || {});
  
  const followerIds = new Set(followers.map(f => f.id));
  const followingIds = new Set(following.map(f => f.id));
  
  const mutual = following.filter(f => followerIds.has(f.id));
  const notFollowingBack = following.filter(f => !followerIds.has(f.id));
  const notFollowedBack = followers.filter(f => !followingIds.has(f.id));
  
  return {
    counts: {
      followers: followers.length,
      following: following.length,
      mutual: mutual.length,
      notFollowingBack: notFollowingBack.length,
      notFollowedBack: notFollowedBack.length,
    },
    lists: {
      mutual,
      notFollowingBack,
      notFollowedBack,
    },
    lastSync: data.lastSync,
  };
}

// --- Webhook ---
export function verifyWebhook(mode, token, challenge) {
  const verifyToken = process.env.IG_WEBHOOK_VERIFY_TOKEN || "elbunker-webhook";
  if (mode === "subscribe" && token === verifyToken) {
    return challenge;
  }
  return null;
}

export async function handleWebhookEvent(entry) {
  const results = [];
  for (const item of entry) {
    for (const change of item.changes || []) {
      const { field, value } = change;
      if (field === "follows") {
        results.push({ type: "follow", data: value });
      } else if (field === "unfollows") {
        results.push({ type: "unfollow", data: value });
      } else if (field === "mentions") {
        results.push({ type: "mention", data: value });
      } else if (field === "comments") {
        results.push({ type: "comment", data: value });
      }
    }
  }
  
  // Update reciprocity store
  if (results.length) {
    await updateReciprocityFromWebhook(results);
  }
  
  return results;
}

// --- Connection status ---
export async function getConnectionStatus() {
  const tokens = await loadTokens();
  if (!tokens.accessToken) return { connected: false };
  try {
    const me = await graphGet("/me", { fields: "id,name,instagram_business_account{id,username,followers_count,media_count}" });
    return {
      connected: true,
      pageId: me.id,
      pageName: me.name,
      igUserId: me.instagram_business_account?.id,
      igUsername: me.instagram_business_account?.username,
      followers: me.instagram_business_account?.followers_count,
      mediaCount: me.instagram_business_account?.media_count,
      tokenExpiresAt: tokens.expiresAt,
    };
  } catch (e) {
    return { connected: false, error: e.message };
  }
}

export async function disconnect() {
  await saveTokens({ accessToken: null, refreshToken: null, expiresAt: 0, igUserId: null, pageId: null });
  return { ok: true };
}