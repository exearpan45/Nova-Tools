import { createServerClient } from "@supabase/ssr";

function parseCookies(header = "") {
  return String(header).split(";").flatMap(part => {
    const index = part.indexOf("=");
    if (index < 1) return [];
    const name = part.slice(0, index).trim();
    const raw = part.slice(index + 1).trim();
    try { return [{ name, value: decodeURIComponent(raw) }]; } catch { return [{ name, value: raw }]; }
  });
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "X-Frame-Options": "DENY",
      "Referrer-Policy": "no-referrer"
    }
  });
}

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url);
  if (request.method !== "GET") return json({ error: { code: "METHOD_NOT_ALLOWED", message: "GET only." } }, 405);
  if (request.headers.get("Origin") && request.headers.get("Origin") !== url.origin) {
    return json({ error: { code: "CSRF_REJECTED", message: "Origin rejected." } }, 403);
  }
  const owners = String(env.ADMIN_OWNER_USER_IDS || "").split(",").map(value => value.trim()).filter(Boolean);
  if (!env.ADMIN_SUPABASE_URL || !env.ADMIN_SUPABASE_PUBLISHABLE_KEY || !owners.length) {
    return json({ error: { code: "ADMIN_AUTH_NOT_CONFIGURED", message: "Owner authentication is not configured." } }, 503);
  }

  const supabase = createServerClient(env.ADMIN_SUPABASE_URL, env.ADMIN_SUPABASE_PUBLISHABLE_KEY, {
    cookieOptions: { name: "nova-admin-auth", path: "/api/admin/v1", httpOnly: true, secure: true, sameSite: "lax" },
    cookies: { getAll() { return parseCookies(request.headers.get("Cookie") || ""); }, setAll() {} },
    auth: { flowType: "pkce", autoRefreshToken: false, persistSession: true, detectSessionInUrl: false }
  });

  const { data: userData, error: userError } = await supabase.auth.getUser();
  if (userError || !userData?.user || !owners.includes(userData.user.id)) {
    return json({ error: { code: "UNAUTHENTICATED", message: "Owner authentication is required." } }, 401);
  }
  const { data: aalData, error: aalError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aalError || aalData?.currentLevel !== "aal2") {
    return json({ error: { code: "MFA_REQUIRED", message: "Complete authenticator verification first." } }, 403);
  }

  const route = Array.isArray(params?.path) ? params.path.join("/") : String(params?.path || "");
  if (route === "rating") {
    const slug = String(url.searchParams.get("slug") || "");
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 100) return json({ error: { code: "INVALID_TOOL_SLUG", message: "Choose a valid tool from the live catalog." } }, 400);
    try {
      const response = await fetch("https://nova-tools-dun.vercel.app/api/ratings?slug=" + encodeURIComponent(slug) + "&voterId=00000000-0000-4000-8000-000000000001", { headers: { "Accept": "application/json", "Origin": "https://nova-tools-dun.vercel.app", "Cache-Control": "no-store" } });
      const stats = await response.json().catch(() => ({}));
      if (!response.ok || stats.success !== true) return json({ error: { code: "RATINGS_UPSTREAM_UNAVAILABLE", message: stats.error || "The public ratings service is temporarily unavailable." } }, 502);
      return json({ data: { slug, average: Number(stats.average || 0), count: Number(stats.count || 0), source: "nova-tools-public-ratings-api", fetchedAt: new Date().toISOString() } });
    } catch { return json({ error: { code: "RATINGS_FETCH_FAILED", message: "Could not reach the NOVA ratings service." } }, 502); }
  }
  if (route !== "catalog") return json({ error: { code: "NOT_FOUND", message: "Data route not found." } }, 404);

  try {
    const response = await fetch("https://raw.githubusercontent.com/exearpan45/Nova-Tools/main/inventory.json", {
      headers: { "Accept": "application/json", "Cache-Control": "no-cache" }
    });
    if (!response.ok) return json({ error: { code: "CATALOG_UPSTREAM_UNAVAILABLE", message: "The NOVA Tools catalog could not be loaded." } }, 502);
    const catalog = await response.json();
    if (!Array.isArray(catalog)) return json({ error: { code: "INVALID_CATALOG", message: "The upstream catalog format was unexpected." } }, 502);
    const tools = catalog.map(item => ({
      id: Number(item.id) || null,
      slug: String(item.slug || ""),
      name: String(item.name || "Untitled tool"),
      category: String(item.category || "Uncategorized"),
      suite: String(item.suite || "other"),
      status: String(item.status || "Unknown"),
      action: String(item.action || ""),
      implementationFile: String(item.implementationFile || ""),
      actualFunctionality: String(item.actualFunctionality || ""),
      detectedBugs: String(item.detectedBugs || ""),
      lastValidationResult: String(item.lastValidationResult || "")
    }));
    return json({ data: { source: "github-main-inventory", count: tools.length, tools, fetchedAt: new Date().toISOString() } });
  } catch {
    return json({ error: { code: "CATALOG_FETCH_FAILED", message: "Could not reach the NOVA Tools catalog." } }, 502);
  }
}
