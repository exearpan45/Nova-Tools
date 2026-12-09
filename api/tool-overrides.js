const env = process.env || {};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return res.status(503).json({ error: "Tool availability settings are temporarily unavailable." });
  }

  try {
    const response = await fetch(
      url.replace(/\/$/, "") + "/rest/v1/admin_tool_overrides?select=slug,status,is_visible,featured",
      {
        headers: {
          apikey: key,
          Authorization: "Bearer " + key,
          "Cache-Control": "no-store",
        },
        signal: AbortSignal.timeout(6000),
      }
    );
    if (!response.ok) {
      console.error("NOVA tool overrides lookup failed:", response.status);
      return res.status(503).json({ error: "Tool availability settings are temporarily unavailable." });
    }

    const rows = await response.json();
    const overrides = Array.isArray(rows) ? rows.map((row) => ({
      slug: String(row.slug || ""),
      status: ["active", "disabled", "archived"].includes(row.status) ? row.status : "active",
      visible: row.is_visible !== false,
      featured: row.featured === true,
    })).filter((row) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)) : [];

    return res.status(200).json({ success: true, overrides });
  } catch (error) {
    console.error("NOVA tool overrides API error:", error);
    return res.status(503).json({ error: "Tool availability settings are temporarily unavailable." });
  }
}
