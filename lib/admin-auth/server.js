import { randomUUID } from "node:crypto";

const BASE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  Pragma: "no-cache",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Type": "application/json; charset=utf-8",
};

function send(res, status, body, requestId) {
  res.status(status).json({ ...body, meta: { requestId } });
}

function parseCookies(header = "") {
  const result = [];
  for (const part of String(header).split(";")) {
    const index = part.indexOf("=");
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    try { result.push({ name, value: decodeURIComponent(raw) }); }
    catch { result.push({ name, value: raw }); }
  }
  return result;
}

function serializeCookie(name, value, options = {}) {
  const parts = [`${name}=${value}`, `Path=${options.path || "/api/admin/v1"}`];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  if (options.domain) parts.push(`Domain=${options.domain}`);
  if (options.expires instanceof Date) parts.push(`Expires=${options.expires.toUTCString()}`);
  if (options.httpOnly) parts.push("HttpOnly");
  if (options.secure) parts.push("Secure");
  if (options.sameSite) parts.push(`SameSite=${String(options.sameSite).replace(/^./, c => c.toUpperCase())}`);
  return parts.join("; ");
}

function appendSetCookie(res, values) {
  const current = res.getHeader?.("Set-Cookie");
  const existing = Array.isArray(current) ? current : current ? [current] : [];
  res.setHeader("Set-Cookie", [...existing, ...values]);
}

function sameOrigin(req) {
  const origin = req.headers?.origin;
  if (!origin) return false;
  const host = req.headers?.["x-forwarded-host"] || req.headers?.host;
  if (!host) return false;
  const forwardedProto = String(req.headers?.["x-forwarded-proto"] || "").split(",")[0].trim();
  const protocol = forwardedProto || (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
  try {
    const parsed = new URL(origin);
    return parsed.host === host && parsed.protocol === `${protocol}:`;
  } catch { return false; }
}

function readBody(req) {
  if (req.body && typeof req.body === "object") {
    try {
      if (Buffer.byteLength(JSON.stringify(req.body), "utf8") > 8192) return null;
      return req.body;
    } catch { return null; }
  }
  if (typeof req.body === "string") {
    if (Buffer.byteLength(req.body, "utf8") > 8192) return null;
    try { return JSON.parse(req.body); } catch { return null; }
  }
  return null;
}

export function createAuthHandler(method, action) {
  return async function handler(req, res) {
    const requestId = randomUUID();
    for (const [key, value] of Object.entries(BASE_HEADERS)) res.setHeader(key, value);
    res.setHeader("X-Request-Id", requestId);

    if (req.method !== method) {
      res.setHeader("Allow", method);
      return send(res, 405, { error: { code: "METHOD_NOT_ALLOWED", message: "Method not allowed." } }, requestId);
    }
    if (method !== "GET" && !sameOrigin(req)) {
      return send(res, 403, { error: { code: "CSRF_REJECTED", message: "Request origin could not be verified." } }, requestId);
    }

    const url = process.env.ADMIN_SUPABASE_URL;
    const key = process.env.ADMIN_SUPABASE_PUBLISHABLE_KEY;
    const owners = (process.env.ADMIN_OWNER_USER_IDS || "").split(",").map(value => value.trim()).filter(Boolean);
    if (!url || !key || owners.length === 0) {
      return send(res, 503, { error: { code: "ADMIN_AUTH_NOT_CONFIGURED", message: "Owner authentication is not configured." } }, requestId);
    }

    try {
      const { createServerClient } = await import("@supabase/ssr");
      const cookieName = "nova-admin-auth";
      const cookieOptions = {
        name: cookieName,
        path: "/api/admin/v1",
        maxAge: 60 * 60 * 8,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
      };
      const supabase = createServerClient(url, key, {
        cookieOptions,
        cookies: {
          getAll() { return parseCookies(req.headers?.cookie); },
          setAll(cookiesToSet) {
            appendSetCookie(res, cookiesToSet.map(({ name, value, options }) =>
              serializeCookie(name, value, { ...cookieOptions, ...options, httpOnly: true })
            ));
          },
        },
        auth: {
          flowType: "pkce",
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: false,
        },
      });

      const body = method === "POST" ? readBody(req) : {};
      if (method === "POST" && !body) {
        return send(res, 400, { error: { code: "INVALID_REQUEST", message: "A valid JSON request is required." } }, requestId);
      }
      const context = { req, res, supabase, owners, requestId, body: body || {} };
      return await action(context);
    } catch (error) {
      // Never send provider errors, credentials, cookies, or stack traces to the client.
      console.error("[nova-admin-auth]", requestId, error?.name || "AuthError");
      return send(res, 503, { error: { code: "AUTH_SERVICE_UNAVAILABLE", message: "Authentication is temporarily unavailable." } }, requestId);
    }
  };
}

export function json(res, status, data, requestId) {
  return send(res, status, { data }, requestId);
}

export function error(res, status, code, message, requestId) {
  return send(res, status, { error: { code, message } }, requestId);
}

export function isOwner(user, owners) {
  return Boolean(user?.id && owners.includes(user.id));
}

export async function requireOwner(supabase, owners) {
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError || !data?.user) return { status: 401, user: null };
  if (!isOwner(data.user, owners)) return { status: 403, user: data.user };
  return { status: 200, user: data.user };
}

export async function getMfaState(supabase) {
  const { data, error: mfaError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (mfaError) throw mfaError;
  return {
    currentLevel: data?.currentLevel || "aal1",
    nextLevel: data?.nextLevel || "aal1",
    verified: data?.currentLevel === "aal2",
  };
}
