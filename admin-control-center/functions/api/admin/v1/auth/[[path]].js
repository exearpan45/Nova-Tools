import { createServerClient } from "@supabase/ssr";

const BASE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "Pragma": "no-cache",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
  "Content-Type": "application/json; charset=utf-8",
  "X-Frame-Options": "DENY",
};

function parseCookies(header = "") {
  return String(header).split(";").flatMap(part => {
    const index = part.indexOf("=");
    if (index < 1) return [];
    const name = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    try { return [{ name, value: decodeURIComponent(raw) }]; }
    catch { return [{ name, value: raw }]; }
  });
}

function serializeCookie(name, value, options = {}) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `Path=${options.path || "/api/admin/v1"}`];
  if (options.maxAge !== undefined) parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAge))}`);
  if (options.domain) parts.push(`Domain=${options.domain}`);
  if (options.expires instanceof Date) parts.push(`Expires=${options.expires.toUTCString()}`);
  if (options.httpOnly !== false) parts.push("HttpOnly");
  if (options.secure !== false) parts.push("Secure");
  if (options.sameSite) parts.push(`SameSite=${String(options.sameSite).replace(/^./, c => c.toUpperCase())}`);
  return parts.join("; ");
}

function responseShim() {
  const headers = new Map();
  return {
    statusCode: 200,
    body: null,
    setHeader(name, value) { headers.set(name.toLowerCase(), { name, value }); },
    getHeader(name) { return headers.get(name.toLowerCase())?.value; },
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    toResponse() {
      const outputHeaders = new Headers();
      for (const { name, value } of headers.values()) {
        if (name.toLowerCase() === "set-cookie") {
          for (const cookie of (Array.isArray(value) ? value : [value])) outputHeaders.append("Set-Cookie", cookie);
        } else {
          outputHeaders.set(name, value);
        }
      }
      return new Response(JSON.stringify(this.body ?? {}), { status: this.statusCode, headers: outputHeaders });
    },
  };
}

function json(res, status, data, requestId) {
  return res.status(status).json({ data, meta: { requestId } });
}

function error(res, status, code, message, requestId) {
  return res.status(status).json({ error: { code, message }, meta: { requestId } });
}

function providerDiagnostic(providerError) {
  return {
    providerCode: String(providerError?.code || providerError?.name || "unknown").slice(0, 80),
    providerStatus: Number.isFinite(Number(providerError?.status)) ? Number(providerError.status) : null,
    providerMessage: String(providerError?.message || "No provider message").replace(/[\\r\\n\\t]+/g, " ").slice(0, 180),
  };
}

function providerError(res, status, code, message, requestId, cause) {
  const diagnostic = providerDiagnostic(cause);
  console.error("[nova-admin-auth] MFA_PROVIDER_ERROR", requestId, JSON.stringify(diagnostic));
  return res.status(status).json({ error: { code, message }, meta: { requestId, diagnostic } });
}

function isOwner(user, owners) {
  return Boolean(user?.id && owners.includes(user.id));
}

async function requireOwner(supabase, owners) {
  const { data, error: authError } = await supabase.auth.getUser();
  if (authError || !data?.user) return { status: 401, user: null };
  if (!isOwner(data.user, owners)) return { status: 403, user: data.user };
  return { status: 200, user: data.user };
}

async function getMfaState(supabase) {
  const { data, error: mfaError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (mfaError) throw mfaError;
  return { currentLevel: data?.currentLevel || "aal1", nextLevel: data?.nextLevel || "aal1", verified: data?.currentLevel === "aal2" };
}

function ownerError(res, owner, requestId) {
  return error(res, owner.status, owner.status === 401 ? "UNAUTHENTICATED" : "FORBIDDEN", "Owner authentication is required.", requestId);
}

async function routeRequest({ request, env, params }) {
  const url = new URL(request.url);
  const route = Array.isArray(params?.path) ? params.path.join("/") : String(params?.path || "");
  const method = request.method.toUpperCase();
  const requestId = crypto.randomUUID();
  const res = responseShim();
  for (const [key, value] of Object.entries(BASE_HEADERS)) res.setHeader(key, value);
  res.setHeader("X-Request-Id", requestId);

  const allowed = {
    "session": "GET",
    "sign-in": "POST",
    "mfa/enroll": "POST",
    "mfa/enroll-verify": "POST",
    "mfa/challenge": "POST",
    "mfa/verify": "POST",
    "refresh": "POST",
    "sign-out": "POST",
  };
  if (!Object.hasOwn(allowed, route)) return error(res, 404, "NOT_FOUND", "Authentication route not found.", requestId).toResponse();
  if (method !== allowed[route]) {
    res.setHeader("Allow", allowed[route]);
    return error(res, 405, "METHOD_NOT_ALLOWED", "Method not allowed.", requestId).toResponse();
  }
  if (method !== "GET" && request.headers.get("Origin") !== url.origin) {
    return error(res, 403, "CSRF_REJECTED", "Request origin could not be verified.", requestId).toResponse();
  }

  const supabaseUrl = env.ADMIN_SUPABASE_URL;
  const publishableKey = env.ADMIN_SUPABASE_PUBLISHABLE_KEY;
  const owners = String(env.ADMIN_OWNER_USER_IDS || "").split(",").map(value => value.trim()).filter(Boolean);
  if (!supabaseUrl || !publishableKey || owners.length === 0) {
    return error(res, 503, "ADMIN_AUTH_NOT_CONFIGURED", "Owner authentication is not configured.", requestId).toResponse();
  }

  let body = {};
  if (method === "POST") {
    const raw = await request.text();
    if (!raw || new TextEncoder().encode(raw).byteLength > 8192) {
      return error(res, 400, "INVALID_REQUEST", "A valid JSON request is required.", requestId).toResponse();
    }
    try { body = JSON.parse(raw); }
    catch { return error(res, 400, "INVALID_REQUEST", "A valid JSON request is required.", requestId).toResponse(); }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return error(res, 400, "INVALID_REQUEST", "A valid JSON request is required.", requestId).toResponse();
    }
  }

  try {
    const cookieOptions = {
      name: "nova-admin-auth",
      path: "/api/admin/v1",
      maxAge: 60 * 60 * 8,
      httpOnly: true,
      secure: true,
      sameSite: "lax",
    };
    const supabase = createServerClient(supabaseUrl, publishableKey, {
      cookieOptions,
      cookies: {
        getAll() { return parseCookies(request.headers.get("Cookie") || ""); },
        setAll(cookiesToSet) {
          const current = res.getHeader("Set-Cookie");
          const existing = Array.isArray(current) ? current : current ? [current] : [];
          res.setHeader("Set-Cookie", [
            ...existing,
            ...cookiesToSet.map(({ name, value, options }) => serializeCookie(name, value, { ...cookieOptions, ...options, httpOnly: true, secure: true })),
          ]);
        },
      },
      auth: { flowType: "pkce", autoRefreshToken: true, persistSession: true, detectSessionInUrl: false },
    });

    if (route === "session") {
      const owner = await requireOwner(supabase, owners);
      if (owner.status !== 200) return ownerError(res, owner, requestId).toResponse();
      const mfa = await getMfaState(supabase);
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Multi-factor verification is temporarily unavailable.", requestId).toResponse();
      const verifiedTotp = (factors?.totp || []).filter(factor => factor.status === "verified");
      return json(res, 200, {
        authenticated: true,
        mfaVerified: mfa.verified,
        setupRequired: verifiedTotp.length === 0,
        mfaRequired: verifiedTotp.length > 0 && !mfa.verified,
        factors: verifiedTotp.map(({ id, friendlyName }) => ({ id, friendlyName: friendlyName || "Authenticator app" })),
        user: { id: owner.user.id, email: owner.user.email || null },
      }, requestId).toResponse();
    }

    if (route === "sign-in") {
      const email = typeof body.email === "string" ? body.email.trim().slice(0, 254) : "";
      const password = typeof body.password === "string" ? body.password : "";
      if (!email || !password || password.length > 1024 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return error(res, 400, "INVALID_CREDENTIALS", "Email or password is incorrect.", requestId).toResponse();
      }
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError || !data?.user || !isOwner(data.user, owners)) {
        await supabase.auth.signOut({ scope: "local" }).catch(() => {});
        return error(res, 401, "INVALID_CREDENTIALS", "Email or password is incorrect.", requestId).toResponse();
      }
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Multi-factor verification is temporarily unavailable.", requestId).toResponse();
      const verifiedTotp = (factors?.totp || []).filter(factor => factor.status === "verified");
      if (verifiedTotp.length === 0) return json(res, 200, { authenticated: false, setupRequired: true, factors: [] }, requestId).toResponse();
      return json(res, 200, { authenticated: true, mfaRequired: true, factors: verifiedTotp.map(({ id, friendlyName }) => ({ id, friendlyName: friendlyName || "Authenticator app" })) }, requestId).toResponse();
    }

    if (route === "mfa/enroll") {
      const owner = await requireOwner(supabase, owners);
      if (owner.status !== 200) return ownerError(res, owner, requestId).toResponse();
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Authenticator setup is temporarily unavailable.", requestId).toResponse();
      const unverified = (factors?.totp || []).filter(factor => factor.status === "unverified");
      for (const factor of unverified) {
        const { error: removeError } = await supabase.auth.mfa.unenroll({ factorId: factor.id });
        if (removeError) return error(res, 503, "MFA_RESET_FAILED", "Could not reset the incomplete authenticator setup. Please retry later.", requestId).toResponse();
      }
      const { data, error: enrollError } = await supabase.auth.mfa.enroll({ factorType: "totp", friendlyName: "NOVA Control Center" });
      if (enrollError || !data?.id || !data?.totp?.qr_code) {
        const diagnostic = enrollError ? {
          providerCode: String(enrollError.code || enrollError.name || "unknown").slice(0, 80),
          providerStatus: Number.isFinite(Number(enrollError.status)) ? Number(enrollError.status) : null,
          providerMessage: String(enrollError.message || "No provider message").replace(/[\\r\\n\\t]+/g, " ").slice(0, 180),
        } : { providerCode: "INCOMPLETE_ENROLLMENT_RESPONSE", providerStatus: null, providerMessage: "The identity provider did not return a QR code." };
        console.error("[nova-admin-auth] MFA_ENROLLMENT_FAILED", requestId, JSON.stringify(diagnostic));
        res.status(503).json({ error: { code: "MFA_ENROLLMENT_FAILED", message: "Could not create authenticator setup. Provider diagnostic: " + [diagnostic.providerCode, diagnostic.providerStatus, diagnostic.providerMessage].filter(Boolean).join(" · ") }, meta: { requestId, diagnostic } });
        return res.toResponse();
      }
      return json(res, 200, { factorId: data.id, qrCode: data.totp.qr_code }, requestId).toResponse();
    }

    if (route === "mfa/enroll-verify") {
      const owner = await requireOwner(supabase, owners);
      if (owner.status !== 200) return ownerError(res, owner, requestId).toResponse();
      const factorId = typeof body.factorId === "string" ? body.factorId : "";
      const code = typeof body.code === "string" ? body.code.replace(/\s/g, "") : "";
      if (!factorId || !/^\d{6,8}$/.test(code)) return error(res, 400, "INVALID_MFA_CODE", "Enter a valid authenticator code.", requestId).toResponse();
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Authenticator verification is temporarily unavailable.", requestId).toResponse();
      const factor = (factors?.all || []).find(item => item.id === factorId && item.status === "unverified" && item.factor_type === "totp");
      if (!factor) return error(res, 400, "INVALID_FACTOR", "The pending authenticator is not available.", requestId).toResponse();
      const { data: challenge, error: challengeError } = await supabase.auth.mfa.challenge({ factorId });
      if (challengeError || !challenge?.id) return providerError(res, 503, "MFA_CHALLENGE_FAILED", "Could not start authenticator verification.", requestId, challengeError || new Error("Challenge response did not include an ID")).toResponse();
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId, challengeId: challenge.id, code });
      if (verifyError) return providerError(res, 401, "INVALID_MFA_CODE", "The authenticator code could not be verified.", requestId, verifyError).toResponse();
      const mfa = await getMfaState(supabase);
      if (!mfa.verified) return error(res, 403, "MFA_REQUIRED", "Complete multi-factor verification to continue.", requestId).toResponse();
      return json(res, 200, { authenticated: true, mfaVerified: true, user: { id: owner.user.id, email: owner.user.email || null } }, requestId).toResponse();
    }

    if (route === "mfa/challenge") {
      const owner = await requireOwner(supabase, owners);
      if (owner.status !== 200) return ownerError(res, owner, requestId).toResponse();
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Multi-factor verification is temporarily unavailable.", requestId).toResponse();
      const factor = (factors?.totp || []).find(item => item.id === body.factorId && item.status === "verified");
      if (!factor) return error(res, 400, "INVALID_FACTOR", "The selected authenticator is not available.", requestId).toResponse();
      const { data, error: challengeError } = await supabase.auth.mfa.challenge({ factorId: factor.id });
      if (challengeError || !data?.id) return providerError(res, 503, "MFA_CHALLENGE_FAILED", "Could not start authenticator verification.", requestId, challengeError || new Error("Challenge response did not include an ID")).toResponse();
      return json(res, 200, { factorId: factor.id, challengeId: data.id }, requestId).toResponse();
    }

    if (route === "mfa/verify") {
      const owner = await requireOwner(supabase, owners);
      if (owner.status !== 200) return ownerError(res, owner, requestId).toResponse();
      const factorId = typeof body.factorId === "string" ? body.factorId : "";
      const challengeId = typeof body.challengeId === "string" ? body.challengeId : "";
      const code = typeof body.code === "string" ? body.code.replace(/\s/g, "") : "";
      if (!factorId || !challengeId || !/^\d{6,8}$/.test(code)) return error(res, 400, "INVALID_MFA_CODE", "Enter a valid authenticator code.", requestId).toResponse();
      const { data: factors, error: factorsError } = await supabase.auth.mfa.listFactors();
      if (factorsError) return error(res, 503, "MFA_UNAVAILABLE", "Multi-factor verification is temporarily unavailable.", requestId).toResponse();
      const factor = (factors?.totp || []).find(item => item.id === factorId && item.status === "verified");
      if (!factor) return error(res, 400, "INVALID_FACTOR", "The selected authenticator is not available.", requestId).toResponse();
      const { error: verifyError } = await supabase.auth.mfa.verify({ factorId, challengeId, code });
      if (verifyError) return error(res, 401, "INVALID_MFA_CODE", "The authenticator code could not be verified.", requestId).toResponse();
      const mfa = await getMfaState(supabase);
      if (!mfa.verified) return error(res, 403, "MFA_REQUIRED", "Complete multi-factor verification to continue.", requestId).toResponse();
      return json(res, 200, { authenticated: true, mfaVerified: true, user: { id: owner.user.id, email: owner.user.email || null } }, requestId).toResponse();
    }

    if (route === "refresh") {
      const owner = await requireOwner(supabase, owners);
      if (owner.status !== 200) return ownerError(res, owner, requestId).toResponse();
      const mfa = await getMfaState(supabase);
      return json(res, 200, { authenticated: true, mfaVerified: mfa.verified }, requestId).toResponse();
    }

    if (route === "sign-out") {
      await supabase.auth.signOut({ scope: "local" });
      return json(res, 200, { signedOut: true }, requestId).toResponse();
    }
  } catch (caught) {
    console.error("[nova-admin-auth]", requestId, caught?.name || "AuthError");
    return error(res, 503, "AUTH_SERVICE_UNAVAILABLE", "Authentication is temporarily unavailable.", requestId).toResponse();
  }
}

export async function onRequest(context) {
  return routeRequest(context);
}
