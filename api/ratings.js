import { createHash } from "node:crypto";

const env = process.env || {};
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 20;
const attempts = new Map();

function clean(value, max = 100) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function validSlug(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 100;
}

function hashVoterId(value) {
  return createHash("sha256").update(value).digest("hex");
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

async function supabase(path, options = {}) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Ratings service is not configured.");
  return fetch(url.replace(/\/$/, "") + "/rest/v1/" + path, {
    ...options,
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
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

  const voterHash = hashVoterId(voterId);

  try {
    if (req.method === "POST") {
      const rating = Number(body.rating);
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: "Choose a rating from 1 to 5." });
      }

      const saved = await supabase(
        "tool_ratings?on_conflict=tool_slug%2Cvoter_id_hash",
        {
          method: "POST",
          headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
          body: JSON.stringify({
            tool_slug: slug,
            rating,
            voter_id_hash: voterHash,
            updated_at: new Date().toISOString(),
          }),
        }
      );
      if (!saved.ok) {
        const detail = await saved.text();
        console.error("NOVA rating save failed:", saved.status, detail.slice(0, 300));
        return res.status(502).json({ error: "Your rating could not be saved right now." });
      }
    }

    const personalResponse = await supabase(
      "tool_ratings?select=rating&tool_slug=eq." + encodeURIComponent(slug) +
      "&voter_id_hash=eq." + voterHash + "&limit=1"
    );
    if (!personalResponse.ok) throw new Error("Could not load your rating.");
    const personalRows = await personalResponse.json();
    const personalRating = personalRows[0]?.rating || 0;

    let ratings = [];
    let offset = 0;
    const pageSize = 1000;
    while (offset < 10000) {
      const page = await supabase(
        "tool_ratings?select=rating&tool_slug=eq." + encodeURIComponent(slug) +
        "&order=id.asc&limit=" + pageSize + "&offset=" + offset
      );
      if (!page.ok) throw new Error("Could not load community ratings.");
      const rows = await page.json();
      ratings = ratings.concat(rows);
      if (rows.length < pageSize) break;
      offset += pageSize;
    }

    const count = ratings.length;
    const average = count
      ? Math.round((ratings.reduce((sum, item) => sum + Number(item.rating || 0), 0) / count) * 10) / 10
      : 0;

    return res.status(200).json({
      success: true,
      average,
      count,
      userRating: personalRating,
      truncated: count === 10000,
    });
  } catch (error) {
    console.error("NOVA ratings API error:", error);
    return res.status(503).json({ error: "Community ratings are temporarily unavailable." });
  }
}
