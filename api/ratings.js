import { createHash } from "node:crypto";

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

function formatStats(row) {
  return {
    success: true,
    average: Number(row?.average_rating || 0),
    count: Number(row?.rating_count || 0),
    userRating: Number(row?.user_rating || 0),
  };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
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
      return res.status(503).json({ error: "Community ratings are temporarily unavailable." });
    }

    const result = await response.json();
    const row = Array.isArray(result) ? result[0] : result;
    return res.status(200).json(formatStats(row));
  } catch (error) {
    console.error("NOVA ratings API error:", error);
    return res.status(503).json({ error: "Community ratings are temporarily unavailable." });
  }
}
