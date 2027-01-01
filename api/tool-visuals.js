import { notifyAdminActivity } from "../server/activityNotifications.js";

const env = process.env || {};

function clean(value, max = 500) {
  return typeof value === "string" ? value.trim().slice(0, max) : "";
}

function list(value, max = 20, itemMax = 60) {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item) => typeof item === "string")
    .map((item) => item.trim().slice(0, itemMax))
    .filter(Boolean)
    .slice(0, max);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return res.status(200).json({ visuals: [], configured: false, fetchedAt: new Date().toISOString() });
  }

  let storeStatus = 0;
  try {
    const response = await fetch(
      url.replace(/\/$/, "") +
        "/rest/v1/admin_tool_visuals?select=slug,description,keywords,synonyms,category,icon,illustration_url,status,updated_at&status=eq.published&order=updated_at.desc&limit=1000",
      {
        headers: { apikey: key, Authorization: "Bearer " + key, "Cache-Control": "no-store" },
      },
    );
    if (!response.ok) {
      storeStatus = response.status;
      // The custom visual library is optional. A missing table means the
      // feature has not been provisioned yet; keep deterministic local artwork
      // available without generating a production error or admin alert.
      if (response.status === 404) {
        return res.status(200).json({ visuals: [], configured: false, fetchedAt: new Date().toISOString() });
      }
      throw new Error("Visual store responded HTTP " + response.status);
    }
    const rows = await response.json();
    const visuals = (Array.isArray(rows) ? rows : [])
      .filter((row) => row && typeof row.slug === "string")
      .map((row) => ({
        slug: clean(row.slug, 100),
        description: clean(row.description, 400),
        keywords: list(row.keywords),
        synonyms: list(row.synonyms),
        category: clean(row.category, 60),
        icon: clean(row.icon, 40),
        illustration: clean(row.illustration_url, 500),
        updated_at: clean(row.updated_at, 40),
      }));
    return res.status(200).json({ visuals, configured: true, fetchedAt: new Date().toISOString() });
  } catch (error) {
    console.error("NOVA tool visuals API error:", error);
    void notifyAdminActivity({
      title: storeStatus === 404 ? "Tool illustration library needs setup" : "Tool illustration service needs attention",
      message: storeStatus === 404
        ? "NOVA could not find its saved tool illustration library in the database. The main tool catalogue remains available, but custom illustrations may not load. Check the visual library setup in Supabase."
        : "NOVA could not load the saved tool illustrations. The main tool catalogue remains available, but some custom visuals may be missing. Check the visual service and its database connection.",
      severity: "warning", relatedType: "system",
      relatedId: storeStatus === 404 ? "tool-visuals-library-missing" : "tool-visuals-service-error",
      dedupeMinutes: 60,
    });
    return res.status(200).json({ visuals: [], configured: false, fetchedAt: new Date().toISOString() });
  }
}
