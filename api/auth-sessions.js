import { createVerify } from "node:crypto";

const env = process.env || {};
const PROJECT_ID = env.FIREBASE_PROJECT_ID || env.VITE_FIREBASE_PROJECT_ID || "nova-tools-ca82d";
const CERT_URL = "https://www.googleapis.com/service_accounts/v1/metadata/x509/securetoken@system.gserviceaccount.com";
let certsCache = null;
let certsExpiresAt = 0;

function parseBody(body) {
  if (typeof body === "string") { try { return JSON.parse(body); } catch { return {}; } }
  return body && typeof body === "object" && !Array.isArray(body) ? body : {};
}
function clean(value, max = 120) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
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
async function getCerts() {
  if (certsCache && Date.now() < certsExpiresAt) return certsCache;
  const response = await fetch(CERT_URL, { cache: "no-store" });
  if (!response.ok) throw new Error("Firebase signing certificates are unavailable.");
  certsCache = await response.json();
  const cacheControl = response.headers.get("cache-control") || "";
  const maxAge = Number(cacheControl.match(/max-age=(\d+)/)?.[1] || 1800);
  certsExpiresAt = Date.now() + Math.min(maxAge, 3600) * 1000;
  return certsCache;
}
async function verifyFirebaseToken(token) {
  const parts = token.split(".");
  if (parts.length !== 3) throw new Error("Invalid sign-in token.");
  const header = JSON.parse(Buffer.from(parts[0], "base64url").toString("utf8"));
  const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
  if (header.alg !== "RS256" || !header.kid || !claims.sub || claims.aud !== PROJECT_ID ||
      claims.iss !== "https://securetoken.google.com/" + PROJECT_ID ||
      !Number.isFinite(claims.exp) || claims.exp <= Date.now() / 1000 ||
      !Number.isFinite(claims.iat) || claims.iat > Date.now() / 1000 + 60 ||
      !Number.isFinite(claims.auth_time) || claims.auth_time > Date.now() / 1000 + 60) {
    throw new Error("Sign-in token is invalid or expired.");
  }
  const certs = await getCerts();
  const cert = certs[header.kid];
  if (!cert) throw new Error("Firebase signing key was not recognised.");
  const verifier = createVerify("RSA-SHA256");
  verifier.update(parts[0] + "." + parts[1]);
  verifier.end();
  if (!verifier.verify(cert, Buffer.from(parts[2], "base64url"))) throw new Error("Sign-in token signature is invalid.");
  return { uid: claims.sub, email: typeof claims.email === "string" ? claims.email : null };
}
function databaseConfig() {
  const url = clean(env.SUPABASE_URL, 500).replace(/\/$/, "");
  const key = clean(env.SUPABASE_SERVICE_ROLE_KEY, 4000);
  if (!url || !key) throw new Error("Session storage is not configured.");
  return { url, key };
}
async function db(path, method = "GET", body) {
  const { url, key } = databaseConfig();
  const response = await fetch(url + "/rest/v1/nova_auth_sessions" + path, {
    method,
    headers: {
      apikey: key,
      Authorization: "Bearer " + key,
      "Content-Type": "application/json",
      Prefer: method === "POST" ? "return=representation" : "return=minimal",
      "Cache-Control": "no-store",
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error("Session storage request failed (" + response.status + "): " + detail.slice(0, 120));
  }
  return method === "GET" ? response.json() : null;
}
function deviceLabel(userAgent) {
  const ua = clean(userAgent, 500);
  const browser = /Edg\//.test(ua) ? "Edge" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  const os = /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Device";
  return os + " · " + browser;
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Vary", "Origin");
  const origin = req.headers.origin;
  if (typeof origin !== "string" || !allowedOrigin(origin)) return res.status(403).json({ error: "This request origin is not allowed." });
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }
  const authorization = clean(req.headers.authorization, 5000);
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) return res.status(401).json({ error: "Please sign in again." });
  let identity;
  try { identity = await verifyFirebaseToken(match[1]); }
  catch { return res.status(401).json({ error: "Your account session could not be verified. Please sign in again." }); }

  const body = parseBody(req.body);
  const action = clean(body.action, 20);
  const sessionId = clean(body.sessionId, 50);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(sessionId) && action !== "list") {
    return res.status(400).json({ error: "Invalid device session reference." });
  }
  const userId = identity.uid;
  try {
    if (action === "list") {
      const rows = await db("?user_id=eq." + encodeURIComponent(userId) + "&revoked_at=is.null&select=session_id,device_label,created_at,last_seen_at&order=last_seen_at.desc&limit=25");
      return res.status(200).json({ sessions: rows.map((row) => ({ ...row, isCurrent: row.session_id === clean(body.currentSessionId, 50) })) });
    }
    if (action === "heartbeat") {
      const query = "?user_id=eq." + encodeURIComponent(userId) + "&session_id=eq." + encodeURIComponent(sessionId) + "&select=session_id,revoked_at&limit=1";
      const existing = await db(query);
      if (existing[0]?.revoked_at) return res.status(403).json({ error: "This NOVA device session has been revoked." });
      const now = new Date().toISOString();
      const agent = deviceLabel(req.headers["user-agent"]);
      if (existing.length) {
        await db("?user_id=eq." + encodeURIComponent(userId) + "&session_id=eq." + encodeURIComponent(sessionId), "PATCH", { last_seen_at: now, device_label: agent });
      } else {
        await db("", "POST", { user_id: userId, session_id: sessionId, device_label: agent, created_at: now, last_seen_at: now });
      }
      return res.status(200).json({ success: true });
    }
    if (action === "revoke") {
      if (sessionId === clean(body.currentSessionId, 50)) return res.status(400).json({ error: "Use Log out to end this device session." });
      await db("?user_id=eq." + encodeURIComponent(userId) + "&session_id=eq." + encodeURIComponent(sessionId) + "&revoked_at=is.null", "PATCH", { revoked_at: new Date().toISOString() });
      return res.status(200).json({ success: true });
    }
    return res.status(400).json({ error: "Unsupported session action." });
  } catch (error) {
    console.error("NOVA account session request failed:", error);
    return res.status(503).json({ error: "Device session management is temporarily unavailable." });
  }
}
