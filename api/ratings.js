import { createHash } from "node:crypto";
import { notifyAdminActivity } from "../server/activityNotifications.js";

const env = process.env || {};
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 40;
const attempts = new Map();

function clean(value, max = 100) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function validSlug(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 100;
}

function allowedOrigin(origin) {
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && (
      url.hostname === "nova-tools-dun.vercel.app" ||
      (url.hostname.startsWith("nova-tools-") && url.hostname.endsWith(".vercel.app"))
    );
  } catch {
    return false;
  }
}

function rateLimited(req) {
  const forwarded = req.headers["x-forwarded-for"];
  const ip = (Array.isArray(forwarded) ? forwarded[0] : forwarded || "unknown")
    .toString().split(",")[0].trim().slice(0, 80);
  const now = Date.now();
  const recent = (attempts.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS) return true;
  recent.push(now);
  attempts.set(ip, recent);
  return false;
}

async function rpc(name, payload) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Ratings service is not configured.");
  return fetch(url.replace(/\/$/, "") + "/rest/v1/rpc/" + name, {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
    body: JSON.stringify(payload),
  });
}

const moderationCache = new Map();

async function getRatingModeration(slug) {
  const cached = moderationCache.get(slug);
  if (cached && Date.now() - cached.checkedAt < 10000) return cached.action;
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  const query = new URLSearchParams({
    select: "action",
    tool_slug: "eq." + slug,
    order: "created_at.desc",
    limit: "1",
  });
  const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/admin_moderation_actions?" + query.toString(), {
    headers: { apikey: key, Authorization: "Bearer " + key, "Cache-Control": "no-store" },
  });
  if (!response.ok) throw new Error("Unable to read rating moderation state.");
  const rows = await response.json();
  const action = Array.isArray(rows) && rows[0] ? rows[0].action : null;
  moderationCache.set(slug, { action, checkedAt: Date.now() });
  return action;
}

function formatStats(row) {
  return {
    success: true,
    average: Number(row?.average_rating || 0),
    count: Number(row?.rating_count || 0),
    userRating: Number(row?.user_rating || 0),
  };
}

export default async function handler(req, res) {
  // Rating summaries are visitor-specific (userRating), so only permit a short private browser cache.
  // POST responses remain uncacheable; GET refreshes automatically after this short window.
  res.setHeader("Cache-Control", req.method === "GET" ? "private, max-age=5, stale-while-revalidate=10" : "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Vary", "Origin");

  const origin = req.headers.origin;
  if (typeof origin === "string" && !allowedOrigin(origin)) {
    return res.status(403).json({ error: "This request origin is not allowed." });
  }

  if (req.method !== "GET" && req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  if (rateLimited(req)) {
    return res.status(429).json({ error: "Too many rating requests. Please try again later." });
  }

  const body = req.method === "POST"
    ? (typeof req.body === "string" ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })() : req.body || {})
    : {};
  const slug = clean(req.method === "GET" ? req.query?.slug : body.slug, 100);
  const voterId = clean(req.method === "GET" ? req.query?.voterId : body.voterId, 80);

  if (!validSlug(slug)) return res.status(400).json({ error: "Invalid tool identifier." });
  if (!/^[0-9a-f-]{36}$/i.test(voterId)) return res.status(400).json({ error: "Invalid voter identifier." });

  const voterHash = createHash("sha256").update(voterId).digest("hex");

  try {
    const moderationAction = await getRatingModeration(slug);
    const ratingHidden = moderationAction === "hidden";
    if (req.method === "POST" && ratingHidden) {
      return res.status(423).json({ error: "Ratings for this tool are temporarily hidden by the site owner.", code: "RATINGS_HIDDEN", hidden: true });
    }
    if (req.method === "GET" && ratingHidden) {
      return res.status(200).json({ ...formatStats(null), hidden: true });
    }

    let response;
    if (req.method === "POST") {
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: "Choose a rating from 1 to 5." });
      }
      response = await rpc("submit_tool_rating", {
        p_tool_slug: slug,
        p_rating: rating,
        p_voter_id_hash: voterHash,
      });
    } else {
      response = await rpc("get_tool_rating_stats", {
        p_tool_slug: slug,
        p_voter_id_hash: voterHash,
      });
    }

    if (!response.ok) {
      const detail = await response.text();
      console.error("NOVA ratings RPC failed:", response.status, detail.slice(0, 300));
      void notifyAdminActivity({ title: "Community ratings need attention", message: "NOVA could not load or save community rating information. Tool pages may temporarily show incomplete ratings. Check the rating database service.", severity: "warning", relatedType: "system", relatedId: "community-ratings-service-error" });
      return res.status(503).json({ error: "Community ratings are temporarily unavailable." });
    }

    const result = await response.json();
    const row = Array.isArray(result) ? result[0] : result;
    return res.status(200).json(formatStats(row));
  } catch (error) {
    console.error("NOVA ratings API error:", error);
    void notifyAdminActivity({ title: "Community ratings service needs attention", message: "NOVA encountered a server-side problem while reading or updating community ratings. Check the rating service and database connection.", severity: "warning", relatedType: "system", relatedId: "community-ratings-service-error" });
    return res.status(503).json({ error: "Community ratings are temporarily unavailable." });
  }
}
