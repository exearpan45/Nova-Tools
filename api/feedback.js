import { createHash } from "node:crypto";
import { notifyAdminActivity } from "../server/activityNotifications.js";
import { isPayloadTooLarge, isRateLimited } from "./_lib/request-guards.js";

const env = process.env || {};

const DEFAULT_CONFIG = {
  toolFeedbackEnabled: true,
  allowToolComments: true,
  toolPromptDelayMs: 2500,
  toolPromptCooldownHours: 72,
  websiteFeedbackEnabled: true,
  websiteExitIntentEnabled: true,
  websiteMinTimeOnPageMs: 15000,
  websiteCooldownDays: 14,
};

const TOOL_CATEGORIES = ["general", "bug", "feature", "praise", "other"];
const WEBSITE_REASONS = [
  "found-what-i-needed",
  "missing-tool",
  "too-slow",
  "confusing",
  "privacy",
  "other",
];

let configCache = null;
let configCacheUntil = 0;
let notificationPreferencesCache = null;
let notificationPreferencesCacheUntil = 0;

export function clean(value, max = 200) {
  return typeof value === "string"
    ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max)
    : "";
}

export function validSlug(value) {
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 100;
}

export function deviceFromUserAgent(userAgent) {
  const ua = String(userAgent || "").toLowerCase();
  if (/ipad|tablet|playbook|silk/.test(ua)) return "tablet";
  if (/mobi|iphone|ipod|android.*mobile|windows phone/.test(ua)) return "mobile";
  return "desktop";
}

export function normaliseConfig(value) {
  const source = value && typeof value === "object" ? value : {};
  const number = (raw, fallback, min, max) => {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
  };
  return {
    toolFeedbackEnabled: source.toolFeedbackEnabled !== false,
    allowToolComments: source.allowToolComments !== false,
    toolPromptDelayMs: number(source.toolPromptDelayMs, DEFAULT_CONFIG.toolPromptDelayMs, 500, 30000),
    toolPromptCooldownHours: number(source.toolPromptCooldownHours, DEFAULT_CONFIG.toolPromptCooldownHours, 1, 720),
    websiteFeedbackEnabled: source.websiteFeedbackEnabled !== false,
    websiteExitIntentEnabled: source.websiteExitIntentEnabled !== false,
    websiteMinTimeOnPageMs: number(source.websiteMinTimeOnPageMs, DEFAULT_CONFIG.websiteMinTimeOnPageMs, 3000, 120000),
    websiteCooldownDays: number(source.websiteCooldownDays, DEFAULT_CONFIG.websiteCooldownDays, 1, 365),
  };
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

function supabaseHeaders() {
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  return {
    apikey: key,
    Authorization: "Bearer " + key,
    "Content-Type": "application/json",
    Prefer: "resolution=merge-duplicates,return=minimal",
  };
}

async function supabaseFetch(pathAndQuery, init = {}) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Feedback storage is not configured.");
  return fetch(url.replace(/\/$/, "") + pathAndQuery, {
    ...init,
    headers: { ...supabaseHeaders(), ...(init.headers || {}) },
    signal: init.signal || AbortSignal.timeout(5000),
  });
}

async function readConfig() {
  if (configCache && Date.now() < configCacheUntil) return configCache;
  try {
    const response = await supabaseFetch(
      "/rest/v1/admin_settings?key=eq.feedback_config&select=value&limit=1",
      { method: "GET", headers: { Prefer: "return=representation" } }
    );
    if (!response.ok) return DEFAULT_CONFIG;
    const rows = await response.json();
    let value = rows?.[0]?.value;
    if (typeof value === "string") {
      try { value = JSON.parse(value); } catch { return DEFAULT_CONFIG; }
    }
    configCache = normaliseConfig(value);
    configCacheUntil = Date.now() + 5000;
    return configCache;
  } catch {
    configCache = DEFAULT_CONFIG;
    configCacheUntil = Date.now() + 2000;
    return configCache;
  }
}

async function submitToolRating(slug, rating, visitorHash) {
  try {
    const response = await supabaseFetch("/rest/v1/rpc/submit_tool_rating", {
      method: "POST",
      headers: { Prefer: "return=representation" },
      body: JSON.stringify({
        p_tool_slug: slug,
        p_rating: rating,
        p_voter_id_hash: visitorHash,
      }),
    });
    return response.ok;
  } catch {
    return false;
  }
}

async function feedbackNotificationPreferences() {
  if (notificationPreferencesCache && Date.now() < notificationPreferencesCacheUntil) {
    return notificationPreferencesCache;
  }
  const fallbackEmail = clean(env.RESEND_INBOX_EMAIL, 254) || "exe.arpan45@gmail.com";
  try {
    const response = await supabaseFetch(
      "/rest/v1/admin_settings?key=eq.support_ops_preferences&select=value&limit=1",
      { method: "GET", headers: { Prefer: "return=representation" } }
    );
    if (!response.ok) {
      notificationPreferencesCache = { enabled: true, email: fallbackEmail };
      notificationPreferencesCacheUntil = Date.now() + 10000;
      return notificationPreferencesCache;
    }
    const rows = await response.json();
    let value = rows?.[0]?.value;
    if (typeof value === "string") {
      try { value = JSON.parse(value); } catch { value = null; }
    }
    const enabled = value && typeof value === "object" && typeof value.emailNotificationsEnabled === "boolean"
      ? value.emailNotificationsEnabled
      : true;
    const configuredEmail = value && typeof value === "object" && typeof value.notificationEmail === "string"
      ? value.notificationEmail.trim()
      : "";
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(configuredEmail) ? configuredEmail : fallbackEmail;
    notificationPreferencesCache = { enabled, email };
    notificationPreferencesCacheUntil = Date.now() + 30000;
    return notificationPreferencesCache;
  } catch {
    notificationPreferencesCache = { enabled: true, email: fallbackEmail };
    notificationPreferencesCacheUntil = Date.now() + 10000;
    return notificationPreferencesCache;
  }
}

async function sendFeedbackNotification(details) {
  const apiKey = clean(env.RESEND_API_KEY, 500);
  if (!apiKey) return false;
  const preferences = await feedbackNotificationPreferences();
  if (!preferences.enabled || !preferences.email) return false;
  const from = clean(env.RESEND_FROM_EMAIL, 254) || "NOVA Tools <onboarding@resend.dev>";
  const text = [
    "New feedback received on NOVA Tools",
    "",
    "Type: " + details.type,
    "Rating: " + details.rating + " / 5",
    "Section: " + details.section,
    "Feedback category: " + (details.category || "Not specified"),
    "Comment: " + (details.comment || "No written comment"),
    "Page: " + details.pagePath,
    "Device: " + details.device,
    "Submitted: " + details.submittedAt,
    "",
    "Visitor identifiers and IP addresses are intentionally excluded.",
  ].join("\n");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [preferences.email],
        subject: "[NOVA Tools] New " + details.type + " feedback",
        text,
      }),
      signal: AbortSignal.timeout(2500),
    });
    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.error("NOVA feedback Resend notification failed:", response.status, detail.slice(0, 180));
      return false;
    }
    return true;
  } catch (error) {
    console.error("NOVA feedback Resend notification error:", error);
    return false;
  }
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Vary", "Origin");

  const origin = req.headers.origin;
  if (typeof origin === "string" && origin && !allowedOrigin(origin)) {
    return res.status(403).json({ error: "This request origin is not allowed." });
  }

  if (req.method === "GET") {
    const config = await readConfig();
    return res.status(200).json({ success: true, config });
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  if (isPayloadTooLarge(req, 8192)) {
    return res.status(413).json({ error: "Feedback request is too large." });
  }
  if (isRateLimited(req, { scope: "feedback", maxRequests: 40 })) {
    return res.status(429).json({ error: "Too many feedback requests. Please try again later." });
  }

  const body = typeof req.body === "string"
    ? (() => { try { return JSON.parse(req.body); } catch { return null; } })()
    : req.body;
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Invalid request body." });
  }

  const type = clean(body.type, 20);
  if (type !== "tool" && type !== "website") {
    return res.status(400).json({ error: "Choose a feedback type: tool or website." });
  }
  const visitorId = clean(body.visitorId, 80);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(visitorId)) {
    return res.status(400).json({ error: "Invalid visitor identifier." });
  }
  const visitorHash = createHash("sha256").update(visitorId).digest("hex");
  if (isRateLimited(req, { scope: "feedback-visitor", identifier: visitorHash, maxRequests: 8 })) {
    return res.status(429).json({ error: "Too many feedback submissions for this visitor. Please try again later." });
  }
  const device = deviceFromUserAgent(req.headers["user-agent"]);
  const pagePath = clean(body.pagePath, 200) || "/";
  const config = await readConfig();

  try {
    if (type === "tool") {
      if (!config.toolFeedbackEnabled) {
        return res.status(403).json({ error: "Tool feedback is currently turned off." });
      }
      const slug = clean(body.slug, 100);
      const rating = Number(body.rating);
      if (!validSlug(slug)) return res.status(400).json({ error: "Invalid tool identifier." });
      if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ error: "Choose a rating from 1 to 5." });
      }
      const category = TOOL_CATEGORIES.includes(clean(body.category, 20)) ? clean(body.category, 20) : "general";
      const comment = config.allowToolComments ? clean(body.comment, 2000) : "";
      const now = new Date().toISOString();
      const response = await supabaseFetch("/rest/v1/nova_tool_feedback?on_conflict=tool_slug,visitor_hash", {
        method: "POST",
        body: JSON.stringify([{
          tool_slug: slug,
          rating,
          comment: comment || null,
          category,
          visitor_hash: visitorHash,
          device_category: device,
          page_path: pagePath,
          updated_at: now,
        }]),
      });
      if (!response.ok) {
        const detail = await response.text();
        console.error("NOVA tool feedback RPC failed:", response.status, detail.slice(0, 240));
        void notifyAdminActivity({ title: "Tool feedback could not be saved", message: "A visitor tried to submit feedback, but NOVA could not save it. The feedback form may be temporarily unavailable. Check the feedback database connection.", severity: "error", relatedType: "system", relatedId: "tool-feedback-storage-error" });
        return res.status(503).json({ error: "Feedback is temporarily unavailable." });
      }
      const [ratingSynced, emailSent] = await Promise.all([
        submitToolRating(slug, rating, visitorHash),
        sendFeedbackNotification({
          type: "tool",
          rating,
          section: slug,
          category,
          comment,
          pagePath,
          device,
          submittedAt: now,
        }),
      ]);
      if (!ratingSynced) void notifyAdminActivity({ title: "Community rating sync needs attention", message: "A visitor feedback entry was saved, but its community rating did not sync. Check the rating service before assuming the public average is up to date.", severity: "warning", relatedType: "system", relatedId: "tool-rating-sync-error" });
      return res.status(200).json({ success: true, ratingSynced, emailSent });
    }

    if (type === "website") {
      if (!config.websiteFeedbackEnabled) {
        return res.status(403).json({ error: "Website feedback is currently turned off." });
      }
      const helpfulness = Number(body.helpfulness);
      if (!Number.isInteger(helpfulness) || helpfulness < 1 || helpfulness > 5) {
        return res.status(400).json({ error: "Choose a helpfulness rating from 1 to 5." });
      }
      const reason = WEBSITE_REASONS.includes(clean(body.reason, 40)) ? clean(body.reason, 40) : "other";
      const comment = clean(body.comment, 2000);
      const now = new Date().toISOString();
      const response = await supabaseFetch("/rest/v1/nova_website_feedback?on_conflict=visitor_hash,page_path", {
        method: "POST",
        body: JSON.stringify([{
          helpfulness,
          reason,
          comment: comment || null,
          visitor_hash: visitorHash,
          device_category: device,
          page_path: pagePath,
          updated_at: now,
        }]),
      });
      if (!response.ok) {
        const detail = await response.text();
        console.error("NOVA website feedback failed:", response.status, detail.slice(0, 240));
        void notifyAdminActivity({ title: "Website feedback could not be saved", message: "A visitor tried to submit website feedback, but NOVA could not save it. Check the website feedback database connection.", severity: "error", relatedType: "system", relatedId: "website-feedback-storage-error" });
        return res.status(503).json({ error: "Feedback is temporarily unavailable." });
      }
      const emailSent = await sendFeedbackNotification({
        type: "website",
        rating: helpfulness,
        section: pagePath,
        category: reason,
        comment,
        pagePath,
        device,
        submittedAt: now,
      });
      return res.status(200).json({ success: true, emailSent });
    }

  } catch (error) {
    console.error("NOVA feedback API error:", error);
    void notifyAdminActivity({ title: "NOVA feedback service needs attention", message: "The feedback service encountered a server-side problem while processing a submission. Check the feedback service and database connection.", severity: "error", relatedType: "system", relatedId: "feedback-service-error" });
    return res.status(503).json({ error: "Feedback is temporarily unavailable." });
  }
}
