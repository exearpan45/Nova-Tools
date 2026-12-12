const env = process.env || {};

function safeText(value, max) {
  return typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";
}

/**
 * Send a server-side service incident to the shared NOVA admin notification store.
 * Callers must provide fixed, human-readable messages and must never pass visitor content.
 */
export async function notifyAdminActivity({
  title,
  message,
  severity = "warning",
  relatedType = "system",
  relatedId,
  dedupeMinutes = 15,
}) {
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return false;

  const safeTitle = safeText(title, 120);
  const safeMessage = safeText(message, 1000);
  const safeType = safeText(relatedType, 40);
  const safeId = safeText(relatedId, 120);
  const safeSeverity = ["info", "warning", "error"].includes(severity) ? severity : "warning";
  if (!safeTitle || !safeMessage || !safeType || !safeId) return false;

  const headers = { apikey: key, Authorization: "Bearer " + key, "Cache-Control": "no-store" };
  try {
    const params = new URLSearchParams({
      select: "id",
      related_type: "eq." + safeType,
      related_id: "eq." + safeId,
      created_at: "gte." + new Date(Date.now() - Math.max(1, Math.min(1440, Number(dedupeMinutes) || 15)) * 60_000).toISOString(),
      limit: "1",
    });
    const check = await fetch(url.replace(/\/$/, "") + "/rest/v1/admin_notifications?" + params, { headers });
    if (!check.ok) return false;
    const existing = await check.json();
    if (Array.isArray(existing) && existing.length) return true;

    const response = await fetch(url.replace(/\/$/, "") + "/rest/v1/admin_notifications", {
      method: "POST",
      headers: { ...headers, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify([{
        title: safeTitle,
        message: safeMessage,
        severity: safeSeverity,
        related_type: safeType,
        related_id: safeId,
        status: "unread",
        created_at: new Date().toISOString(),
      }]),
    });
    return response.ok;
  } catch (error) {
    console.warn("NOVA admin activity alert could not be saved:", error instanceof Error ? error.name : "UnknownError");
    return false;
  }
}
