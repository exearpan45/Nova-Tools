import { createHash, createHmac, timingSafeEqual } from "node:crypto";

const env = process.env || {};
const attempts = new Map();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_EVENTS = 12;

function clean(value, max = 160) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
}
function parseBody(body) {
  if (typeof body === "string") { try { return JSON.parse(body); } catch { return {}; } }
  return body && typeof body === "object" && !Array.isArray(body) ? body : {};
}
function allowedOrigin(origin) {
  try {
    const url = new URL(origin);
    return url.protocol === "https:" && (
      url.hostname === "nova-tools-dun.vercel.app" ||
      (url.hostname.startsWith("nova-tools-") && url.hostname.endsWith(".vercel.app"))
    );
  } catch { return false; }
}
function clientIp(req) {
  const value = req.headers["x-forwarded-for"] || req.headers["x-real-ip"] || "unknown";
  return String(Array.isArray(value) ? value[0] : value).split(",")[0].trim().slice(0, 80);
}
function limited(req) {
  const ip = clientIp(req), now = Date.now();
  const recent = (attempts.get(ip) || []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_EVENTS) return true;
  recent.push(now);
  attempts.set(ip, recent);
  return false;
}
function stable(value) {
  if (Array.isArray(value)) return "[" + value.map(stable).join(",") + "]";
  if (value && typeof value === "object") {
    return "{" + Object.keys(value).sort().map((key) => JSON.stringify(key) + ":" + stable(value[key])).join(",") + "}";
  }
  return JSON.stringify(value);
}
function validSignature(body, signature) {
  const secret = clean(env.NOVA_ACTIVITY_WEBHOOK_SECRET, 500);
  if (!secret || !signature || !/^sha256=[a-f0-9]{64}$/i.test(signature)) return false;
  const expected = "sha256=" + createHmac("sha256", secret).update(stable(body)).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}
async function insertNotification(row) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Activity notification storage is not configured.");
  const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/admin_notifications", {
    method: "POST",
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: JSON.stringify([row]),
  });
  if (!response.ok) throw new Error("Unable to save activity notification (" + response.status + ").");
  const rows = await response.json().catch(() => []);
  return rows?.[0] || null;
}
async function duplicateExists(relatedType, relatedId) {
  const url = env.SUPABASE_URL, key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Activity notification storage is not configured.");
  const params = new URLSearchParams({
    select: "id",
    related_type: "eq." + relatedType,
    related_id: "eq." + relatedId,
    created_at: "gte." + new Date(Date.now() - 10 * 60 * 1000).toISOString(),
    limit: "1",
  });
  const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/admin_notifications?" + params, {
    headers: { apikey: key, Authorization: "Bearer " + key, "Cache-Control": "no-store" },
  });
  if (!response.ok) throw new Error("Unable to check duplicate activity.");
  const rows = await response.json();
  return Array.isArray(rows) && rows.length > 0;
}
function clientEvent(body) {
  const kind = clean(body.kind, 30);
  const slug = clean(body.slug, 100);
  const requestedFeature = clean(body.feature, 60);
  const allowedFeatures = new Set(["NOVA Workspace", "NOVA Flow", "Developer Lab", "Design Studio", "QR Studio", "NOVA Dashboard", "Visual Finder", "Learning Hub", "Focus tools", "Tool catalogue", "NOVA website"]);
  const feature = allowedFeatures.has(requestedFeature) ? requestedFeature : "NOVA website";
  const errorName = clean(body.errorName, 40).replace(/[^a-zA-Z0-9_]/g, "");
  if (!["tool_error", "feature_error"].includes(kind)) return null;
  if (kind === "tool_error" && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const acronyms = new Set(["api", "csv", "css", "html", "jpg", "jpeg", "json", "pdf", "png", "qr", "sql", "svg", "url", "uuid", "xml", "jwt"]);
  const label = slug ? slug.split("-").map((part) => acronyms.has(part) ? part.toUpperCase() : part.charAt(0).toUpperCase() + part.slice(1)).join(" ") : "NOVA feature";
  const featureLabel = feature || "NOVA workspace";
  const fingerprint = createHash("sha256").update([kind, slug, featureLabel, errorName].join("|")).digest("hex").slice(0, 18);
  if (kind === "tool_error") {
    return {
      title: label + " needs a quick check",
      message: "A visitor could not complete an action in " + label + ". NOVA caught an unexpected problem while the tool was running. Please open this tool, try its main action, and check that its result and download work correctly.",
      severity: "warning",
      related_type: "tool_error",
      related_id: (slug || "tool") + ":" + fingerprint,
    };
  }
  return {
    title: featureLabel + " needs a quick check",
    message: "A visitor encountered a problem while using " + featureLabel + ". Please open this area in NOVA Tools and test its main actions. This alert contains no visitor-entered text or personal information.",
    severity: "warning",
    related_type: "feature_error",
    related_id: featureLabel.toLowerCase().replace(/[^a-z0-9]+/g, "-") + ":" + fingerprint,
  };
}
function githubEvent(body) {
  const category = clean(body.category, 20);
  if (!["tools", "feature", "system", "content"].includes(category)) return null;
  const commit = clean(body.commit, 12);
  const addedTools = Array.isArray(body.addedTools) ? body.addedTools.slice(0, 6).map((item) => clean(item, 70)).filter(Boolean) : [];
  const removedTools = Array.isArray(body.removedTools) ? body.removedTools.slice(0, 6).map((item) => clean(item, 70)).filter(Boolean) : [];
  const allowedAreas = new Set(["Tool catalogue", "Tool experiences", "Workspace and navigation", "Feedback and ratings", "Website services", "Visual design", "Site content", "Site configuration"]);
  const areas = Array.isArray(body.areas) ? [...new Set(body.areas.map((item) => clean(item, 50)).filter((item) => allowedAreas.has(item)))].slice(0, 8) : [];
  const title = category === "tools" && addedTools.length ? (addedTools.length === 1 ? "A new tool was added to NOVA" : addedTools.length + " new tools were added to NOVA")
    : category === "tools" && removedTools.length ? (removedTools.length === 1 ? "A tool was removed from NOVA" : "Tools were removed from NOVA")
    : category === "tools" ? "NOVA tool catalogue changed"
    : category === "feature" ? "A NOVA feature was updated"
    : category === "content" ? "NOVA website content changed"
    : "NOVA website system updated";
  const categoryText = category === "tools" ? "tool catalogue or tool behaviour"
    : category === "feature" ? "website feature"
    : category === "content" ? "website content"
    : "website system";
  const detail = areas.length ? " Areas changed: " + areas.join(", ") + "." : "";
  const toolDetail = addedTools.length ? " New tools added: " + addedTools.join(", ") + "." : removedTools.length ? " Tools removed: " + removedTools.join(", ") + "." : "";
  return {
    title,
    message: "A new " + categoryText + " update was pushed to the main NOVA project." + toolDetail + " Vercel will attempt to publish the update automatically; check the deployment result before treating it as live." + detail + (commit ? " Update reference: " + commit + "." : ""),
    severity: "info",
    related_type: category === "tools" ? "tool" : category === "feature" ? "feature" : "system",
    related_id: commit || "main-update",
  };
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const body = parseBody(req.body);
  const source = clean(body.source, 20);
  let row = null;
  if (source === "github") {
    if (!validSignature(body, clean(req.headers["x-nova-signature"], 80))) {
      return res.status(401).json({ error: "Activity source could not be verified." });
    }
    row = githubEvent(body);
    if (!row) return res.status(400).json({ error: "Unsupported website update category." });
  } else {
    const origin = req.headers.origin;
    if (typeof origin !== "string" || !allowedOrigin(origin)) {
      return res.status(403).json({ error: "This request origin is not allowed." });
    }
    if (limited(req)) return res.status(429).json({ error: "Too many activity reports. Please wait before trying again." });
    row = clientEvent(body);
    if (!row) return res.status(400).json({ error: "Unsupported activity event." });
  }
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    // Browser-side issue reporting is best-effort. Do not turn an optional,
    // unconfigured Admin notification store into a production runtime error.
    if (source === "github") {
      return res.status(503).json({ error: "Activity notification storage is not configured." });
    }
    return res.status(202).json({ success: false, stored: false, reason: "storage_unconfigured" });
  }

  try {
    if (await duplicateExists(row.related_type, row.related_id)) {
      return res.status(200).json({ success: true, duplicate: true });
    }
    const saved = await insertNotification({ ...row, status: "unread", created_at: new Date().toISOString() });
    return res.status(201).json({ success: true, id: saved?.id || null });
  } catch (error) {
    console.error("NOVA activity notification failed:", error);
    return res.status(503).json({ error: "Activity notification could not be saved." });
  }
}
