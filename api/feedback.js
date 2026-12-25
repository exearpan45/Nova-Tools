import { createHash } from "node:crypto";
import { notifyAdminActivity } from "../server/activityNotifications.js";

const env = process.env || {};
const WINDOW_MS = 15 * 60 * 1000;
const MAX_REQUESTS = 40;
const attempts = new Map();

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
  });
}

async function readConfig() {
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
    return normaliseConfig(value);
  } catch {
    return DEFAULT_CONFIG;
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
  const fallbackEmail = clean(env.RESEND_INBOX_EMAIL, 254) || "exe.arpan45@gmail.com";
  try {
    const response = await supabaseFetch(
      "/rest/v1/admin_settings?key=eq.support_ops_preferences&select=value&limit=1",
      { method: "GET", headers: { Prefer: "return=representation" } }
    );
    if (!response.ok) return { enabled: true, email: fallbackEmail };
    const rows = await response.json();
    let value = rows?.[0]?.value;
    if (typeof value === "string") {
      try { value = JSON.parse(value); } catch { return { enabled: true, email: fallbackEmail }; }
    }
    if (!value || typeof value !== "object") return { enabled: true, email: fallbackEmail };
    const enabled = typeof value.emailNotificationsEnabled === "boolean" ? value.emailNotificationsEnabled : true;
    const configuredEmail = typeof value.notificationEmail === "string" ? value.notificationEmail.trim() : "";
    const email = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(configuredEmail) ? configuredEmail : fallbackEmail;
    return { enabled, email };
  } catch {
    return { enabled: true, email: fallbackEmail };
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]);
}

function formatFeedbackToolName(value) {
  return String(value || "Unknown tool")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function feedbackCategoryLabel(value) {
  const labels = {
    general: "General feedback", bug: "Bug report", feature: "Feature request",
    praise: "Praise", other: "Other",
    "found-what-i-needed": "Found what I needed", "missing-tool": "Missing tool",
    "too-slow": "Performance", confusing: "Ease of use", privacy: "Privacy",
  };
  return labels[value] || String(value || "Not specified").replace(/[-_]+/g, " ");
}

async function sendFeedbackNotification(details) {
  const apiKey = clean(env.RESEND_API_KEY, 500);
  if (!apiKey) return false;
  const preferences = await feedbackNotificationPreferences();
  if (!preferences.enabled || !preferences.email) return false;

  const from = clean(env.RESEND_FROM_EMAIL, 254) || "NOVA Tools <onboarding@resend.dev>";
  const isTool = details.type === "tool";
  const title = isTool ? "New tool feedback" : "New website feedback";
  const rating = Math.max(1, Math.min(5, Number(details.rating) || 1));
  const stars = "★".repeat(rating) + "☆".repeat(5 - rating);
  const ratingLabel = isTool ? "Tool rating" : "Website helpfulness";
  const submittedDate = new Date(details.submittedAt);
  const formattedDate = Number.isNaN(submittedDate.getTime())
    ? String(details.submittedAt || "Not available")
    : submittedDate.toLocaleString("en-IN", {
      dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
    }) + " IST";
  const safeSection = escapeHtml(isTool ? formatFeedbackToolName(details.section) : (details.section || "Website"));
  const safeCategory = escapeHtml(feedbackCategoryLabel(details.category));
  const safeComment = escapeHtml(details.comment || "No written comment was provided.");
  const safePage = escapeHtml(details.pagePath || "/");
  const safeDevice = escapeHtml(details.device || "Unknown");
  const safeDate = escapeHtml(formattedDate);
  const safeStars = escapeHtml(stars);
  const safeRating = escapeHtml(rating + " / 5");
  const safeTitle = escapeHtml(title);

  const text = [
    "NOVA TOOLS — FEEDBACK CENTER", title, "",
    ratingLabel + ": " + rating + " / 5 " + stars,
    "Section: " + (details.section || "Website"),
    "Category: " + feedbackCategoryLabel(details.category),
    "Comment: " + (details.comment || "No written comment was provided."),
    "Page: " + (details.pagePath || "/"),
    "Device: " + (details.device || "Unknown"),
    "Submitted: " + formattedDate, "",
    "Visitor identifiers and IP addresses are intentionally excluded.",
    "Created and maintained by ARPAN GOSWAMI",
  ].join("\n");

  const html = [
    '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>',
    safeTitle,
    '</title></head><body style="margin:0;padding:0;background:#f3f5fa;font-family:Arial,Helvetica,sans-serif;color:#182033;">',
    '<div style="display:none;max-height:0;overflow:hidden;opacity:0;">A visitor shared feedback about NOVA Tools. Review the rating and comment.</div>',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f3f5fa;padding:28px 12px;"><tr><td align="center">',
    '<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" style="width:100%;max-width:600px;background:#fff;border:1px solid #e5e9f2;border-radius:18px;overflow:hidden;">',
    '<tr><td style="padding:26px 30px;background:#101522;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0"><tr>',
    '<td width="48"><div style="width:42px;height:42px;line-height:42px;text-align:center;border-radius:13px;background:#7958f5;color:#fff;font-size:24px;font-weight:800;">N</div></td>',
    '<td style="padding-left:12px;"><div style="font-size:16px;letter-spacing:2px;font-weight:800;color:#fff;">NOVA TOOLS</div><div style="margin-top:4px;font-size:10px;letter-spacing:2px;color:#aeb8d2;">FEEDBACK CENTER</div></td>',
    '<td align="right"><span style="display:inline-block;padding:6px 10px;border:1px solid #3b876c;border-radius:20px;color:#9be4c1;font-size:10px;font-weight:700;">NEW</span></td>',
    '</tr></table><div style="margin-top:27px;font-size:25px;line-height:32px;font-weight:750;color:#fff;">', safeTitle,
    '</div><div style="margin-top:7px;font-size:13px;line-height:21px;color:#b8c2d8;">A visitor has submitted feedback. Here are the details.</div></td></tr>',
    '<tr><td style="padding:26px 30px 10px;"><div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#7b8498;text-transform:uppercase;">',
    ratingLabel,
    '</div><div style="margin-top:8px;font-size:25px;letter-spacing:3px;color:#e5a329;">', safeStars,
    '<span style="padding-left:10px;font-size:14px;font-weight:700;letter-spacing:0;color:#263149;">', safeRating, '</span></div></td></tr>',
    '<tr><td style="padding:16px 30px 8px;"><div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#7b8498;text-transform:uppercase;margin-bottom:12px;">Submission details</div>',
    '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border:1px solid #e8ebf2;border-radius:12px;">',
    '<tr><td style="padding:13px 15px;border-bottom:1px solid #edf0f5;font-size:13px;color:#778196;vertical-align:middle;">', isTool ? "Tool" : "Page section", '</td><td align="right" style="padding:13px 15px;border-bottom:1px solid #edf0f5;vertical-align:middle;"><span style="display:inline-block;max-width:100%;padding:7px 11px;border:1px solid #e4ddff;border-radius:9px;background:#f3f0ff;color:#5b43c6;font-family:Inter,-apple-system,BlinkMacSystemFont,Segoe UI,Arial,sans-serif;font-size:13px;font-weight:700;letter-spacing:.15px;line-height:18px;text-align:right;overflow-wrap:anywhere;word-break:break-word;">', safeSection, '</span></td></tr>',
    '<tr><td style="padding:13px 15px;border-bottom:1px solid #edf0f5;font-size:13px;color:#778196;">Category</td><td align="right" style="padding:13px 15px;border-bottom:1px solid #edf0f5;font-size:13px;font-weight:700;color:#202a40;">', safeCategory, '</td></tr>',
    '<tr><td style="padding:13px 15px;border-bottom:1px solid #edf0f5;font-size:13px;color:#778196;">Device</td><td align="right" style="padding:13px 15px;border-bottom:1px solid #edf0f5;font-size:13px;font-weight:700;color:#202a40;">', safeDevice, '</td></tr>',
    '<tr><td style="padding:13px 15px;font-size:13px;color:#778196;">Submitted</td><td align="right" style="padding:13px 15px;font-size:13px;font-weight:700;color:#202a40;">', safeDate, '</td></tr></table></td></tr>',
    '<tr><td style="padding:18px 30px 26px;"><div style="font-size:11px;font-weight:700;letter-spacing:1.4px;color:#7b8498;text-transform:uppercase;margin-bottom:10px;">Visitor comment</div>',
    '<div style="padding:16px 17px;background:#f6f7fb;border:1px solid #e9ecf4;border-radius:12px;font-size:14px;line-height:23px;color:#29344b;white-space:pre-wrap;overflow-wrap:anywhere;">', safeComment,
    '</div><div style="margin-top:15px;font-size:12px;line-height:19px;color:#778196;">Page: <span style="color:#39445b;overflow-wrap:anywhere;">', safePage, '</span></div></td></tr>',
    '<tr><td style="padding:21px 30px;background:#101522;text-align:center;"><div style="font-size:13px;font-weight:800;letter-spacing:2px;color:#fff;">NOVA TOOLS</div>',
    '<div style="margin-top:7px;font-size:11px;color:#b1bad0;">Created and maintained by ARPAN GOSWAMI</div><div style="margin-top:12px;font-size:10px;line-height:16px;color:#8994ad;">Automated notification · Visitor identifiers and IP addresses are intentionally excluded.</div></td></tr>',
    '</table><div style="max-width:560px;padding:15px 8px 0;font-size:10px;line-height:16px;color:#929bad;text-align:center;">You received this message because NOVA Tools feedback notifications are enabled for your admin inbox.</div>',
    '</td></tr></table></body></html>',
  ].join("");

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: "Bearer " + apiKey, "Content-Type": "application/json" },
      body: JSON.stringify({
        from,
        to: [preferences.email],
        subject: "[NOVA Tools] New " + details.type + " feedback · " + rating + "/5",
        text,
        html,
      }),
      signal: AbortSignal.timeout(7000),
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

  if (rateLimited(req)) {
    return res.status(429).json({ error: "Too many feedback requests. Please try again later." });
  }

  const body = typeof req.body === "string"
    ? (() => { try { return JSON.parse(req.body); } catch { return {}; } })()
    : (req.body || {});
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return res.status(400).json({ error: "Invalid request body." });
  }

  const type = clean(body.type, 20);
  const visitorId = clean(body.visitorId, 80);
  if (!/^[0-9a-f-]{36}$/i.test(visitorId)) {
    return res.status(400).json({ error: "Invalid visitor identifier." });
  }
  const visitorHash = createHash("sha256").update(visitorId).digest("hex");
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
          status: "new",
          internal_note: "",
          created_at: now,
          updated_at: now,
        }]),
      });
      if (!response.ok) {
        const detail = await response.text();
        console.error("NOVA tool feedback RPC failed:", response.status, detail.slice(0, 240));
        void notifyAdminActivity({ title: "Tool feedback could not be saved", message: "A visitor tried to submit feedback, but NOVA could not save it. The feedback form may be temporarily unavailable. Check the feedback database connection.", severity: "error", relatedType: "system", relatedId: "tool-feedback-storage-error" });
        return res.status(503).json({ error: "Feedback is temporarily unavailable." });
      }
      const ratingSynced = await submitToolRating(slug, rating, visitorHash);
      if (!ratingSynced) void notifyAdminActivity({ title: "Community rating sync needs attention", message: "A visitor feedback entry was saved, but its community rating did not sync. Check the rating service before assuming the public average is up to date.", severity: "warning", relatedType: "system", relatedId: "tool-rating-sync-error" });
      const emailSent = await sendFeedbackNotification({
        type: "tool",
        rating,
        section: slug,
        category,
        comment,
        pagePath,
        device,
        submittedAt: now,
      });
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
          status: "new",
          internal_note: "",
          created_at: now,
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

    return res.status(400).json({ error: "Choose a feedback type: tool or website." });
  } catch (error) {
    console.error("NOVA feedback API error:", error);
    void notifyAdminActivity({ title: "NOVA feedback service needs attention", message: "The feedback service encountered a server-side problem while processing a submission. Check the feedback service and database connection.", severity: "error", relatedType: "system", relatedId: "feedback-service-error" });
    return res.status(503).json({ error: "Feedback is temporarily unavailable." });
  }
}
