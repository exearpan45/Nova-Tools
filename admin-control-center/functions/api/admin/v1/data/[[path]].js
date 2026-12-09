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

function validSlug(value) {
  return typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 100;
}

async function readBody(request) {
  const length = Number(request.headers.get("Content-Length") || 0);
  if (length > 12000) throw new Error("Request body is too large.");
  const raw = await request.text();
  if (raw.length > 12000) throw new Error("Request body is too large.");
  const value = raw ? JSON.parse(raw) : {};
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Invalid request body.");
  return value;
}

export async function onRequest({ request, env, params }) {
  const url = new URL(request.url);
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
  const user = userData.user;
  const route = Array.isArray(params?.path) ? params.path.join("/") : String(params?.path || "");

  if (route === "rating") {
    if (request.method !== "GET") return json({ error: { code: "METHOD_NOT_ALLOWED", message: "GET only." } }, 405);
    const slug = String(url.searchParams.get("slug") || "");
    if (!validSlug(slug)) return json({ error: { code: "INVALID_TOOL_SLUG", message: "Choose a valid tool from the live catalog." } }, 400);
    try {
      const response = await fetch("https://nova-tools-dun.vercel.app/api/ratings?slug=" + encodeURIComponent(slug) + "&voterId=00000000-0000-4000-8000-000000000001", { headers: { "Accept": "application/json", "Origin": "https://nova-tools-dun.vercel.app", "Cache-Control": "no-store" } });
      const stats = await response.json().catch(() => ({}));
      if (!response.ok || stats.success !== true) return json({ error: { code: "RATINGS_UPSTREAM_UNAVAILABLE", message: stats.error || "The public ratings service is temporarily unavailable." } }, 502);
      return json({ data: { slug, average: Number(stats.average || 0), count: Number(stats.count || 0), source: "nova-tools-public-ratings-api", fetchedAt: new Date().toISOString() } });
    } catch { return json({ error: { code: "RATINGS_FETCH_FAILED", message: "Could not reach the NOVA ratings service." } }, 502); }
  }

  if (route === "tool" && request.method === "PATCH") {
    let body;
    try { body = await readBody(request); } catch (error) {
      return json({ error: { code: "INVALID_REQUEST", message: error.message || "Invalid request body." } }, 400);
    }
    const slug = String(body.slug || "");
    if (!validSlug(slug)) return json({ error: { code: "INVALID_TOOL_SLUG", message: "Choose a valid tool." } }, 400);
    const patch = {};
    if (body.status !== undefined) {
      if (!["active", "disabled", "archived"].includes(body.status)) return json({ error: { code: "INVALID_STATUS", message: "Choose a valid tool status." } }, 400);
      patch.status = body.status;
    }
    if (body.isVisible !== undefined) {
      if (typeof body.isVisible !== "boolean") return json({ error: { code: "INVALID_VISIBILITY", message: "Visibility must be true or false." } }, 400);
      patch.is_visible = body.isVisible;
    }
    if (body.featured !== undefined) {
      if (typeof body.featured !== "boolean") return json({ error: { code: "INVALID_FEATURED", message: "Featured must be true or false." } }, 400);
      patch.featured = body.featured;
    }
    if (!Object.keys(patch).length) return json({ error: { code: "EMPTY_UPDATE", message: "No tool settings were supplied." } }, 400);

    const catalogResponse = await fetch("https://raw.githubusercontent.com/exearpan45/Nova-Tools/main/inventory.json", {
      headers: { "Accept": "application/json", "Cache-Control": "no-cache" }
    });
    if (!catalogResponse.ok) return json({ error: { code: "CATALOG_UNAVAILABLE", message: "The source catalog could not be verified." } }, 502);
    const catalog = await catalogResponse.json();
    const sourceTool = Array.isArray(catalog) ? catalog.find(item => item?.slug === slug) : null;
    if (!sourceTool) return json({ error: { code: "TOOL_NOT_FOUND", message: "That tool is not in the current NOVA catalog." } }, 404);

    const now = new Date().toISOString();
    const row = {
      tool_id: slug,
      slug,
      status: patch.status || "active",
      is_visible: patch.is_visible ?? true,
      featured: patch.featured ?? false,
      pending_patch: patch,
      updated_by: user.id,
      updated_at: now
    };
    const { data: saved, error: saveError } = await supabase
      .from("admin_tool_overrides")
      .upsert(row, { onConflict: "tool_id" })
      .select("tool_id,slug,status,is_visible,featured,pending_patch,updated_at")
      .single();
    if (saveError) {
      console.error("[NOVA admin] Tool override save failed:", saveError.code || "DB_ERROR");
      return json({ error: { code: "TOOL_SAVE_FAILED", message: "Tool settings could not be saved. Check the database connection and owner permissions." } }, 503);
    }

    const { error: auditError } = await supabase.from("admin_audit_logs").insert({
      actor_id: user.id,
      action: "tool.override.updated",
      target_type: "tool",
      target_id: slug,
      result: "success",
      safe_metadata: patch
    });
    return json({ data: { tool: saved, auditLogged: !auditError, savedAt: now } });
  }

  if (route !== "catalog") return json({ error: { code: "NOT_FOUND", message: "Data route not found." } }, 404);
  if (request.method !== "GET") return json({ error: { code: "METHOD_NOT_ALLOWED", message: "GET only." } }, 405);

  try {
    const response = await fetch("https://raw.githubusercontent.com/exearpan45/Nova-Tools/main/inventory.json", {
      headers: { "Accept": "application/json", "Cache-Control": "no-cache" }
    });
    if (!response.ok) return json({ error: { code: "CATALOG_UPSTREAM_UNAVAILABLE", message: "The NOVA Tools catalog could not be loaded." } }, 502);
    const catalog = await response.json();
    if (!Array.isArray(catalog)) return json({ error: { code: "INVALID_CATALOG", message: "The upstream catalog format was unexpected." } }, 502);
    const { data: overrides, error: overrideError } = await supabase
      .from("admin_tool_overrides")
      .select("tool_id,slug,status,is_visible,featured,pending_patch,updated_at");
    if (overrideError) {
      console.error("[NOVA admin] Tool overrides could not be loaded:", overrideError.code || "DB_ERROR");
      return json({ error: { code: "TOOL_OVERRIDES_UNAVAILABLE", message: "The live tool settings could not be loaded." } }, 503);
    }
    const overrideMap = new Map((overrides || []).map(item => [item.slug, item]));
    const tools = catalog.map(item => {
      const override = overrideMap.get(String(item.slug || ""));
      return {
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
        lastValidationResult: String(item.lastValidationResult || ""),
        adminStatus: override?.status || "active",
        adminVisible: override?.is_visible ?? true,
        featured: override?.featured ?? false,
        hasAdminOverride: Boolean(override),
        adminUpdatedAt: override?.updated_at || null
      };
    });
    return json({ data: { source: "github-main-inventory+supabase-admin-overrides", count: tools.length, tools, overrideCount: overrides?.length || 0, fetchedAt: new Date().toISOString() } });
  } catch (error) {
    console.error("[NOVA admin] Catalog fetch failed:", error?.name || "FETCH_ERROR");
    return json({ error: { code: "CATALOG_FETCH_FAILED", message: "Could not reach the NOVA Tools catalog." } }, 502);
  }
}
