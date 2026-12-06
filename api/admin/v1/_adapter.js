function requestUrl(req) {
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  return new URL(req.url || "/", `${proto}://${host}`);
}

function requestHeaders(req) {
  const headers = new Headers();
  for (const [key, raw] of Object.entries(req.headers || {})) {
    if (["host", "content-length", "connection", "transfer-encoding"].includes(key.toLowerCase()) || raw == null) continue;
    headers.set(key, Array.isArray(raw) ? raw.join(", ") : String(raw));
  }
  return headers;
}

export async function handleVercelRequest(req, res, routeHandler) {
  try {
    const method = String(req.method || "GET").toUpperCase();
    const headers = requestHeaders(req);
    let body;
    if (method !== "GET" && method !== "HEAD") {
      if (typeof req.body === "string") body = req.body;
      else if (req.body !== undefined) body = JSON.stringify(req.body);
      else body = "";
    }
    const request = new Request(requestUrl(req), {
      method,
      headers,
      ...(body !== undefined ? { body } : {})
    });
    const rawPath = req.query?.path;
    const path = Array.isArray(rawPath) ? rawPath : rawPath ? [String(rawPath)] : [];
    const response = await routeHandler({ request, env: process.env, params: { path } });
    res.statusCode = response.status;
    const cookies = typeof response.headers.getSetCookie === "function" ? response.headers.getSetCookie() : [];
    response.headers.forEach((value, key) => {
      if (key.toLowerCase() !== "set-cookie") res.setHeader(key, value);
    });
    if (cookies.length) res.setHeader("Set-Cookie", cookies);
    else {
      const cookie = response.headers.get("set-cookie");
      if (cookie) res.setHeader("Set-Cookie", cookie);
    }
    res.end(await response.text());
  } catch (error) {
    console.error("[nova-control-center-vercel]", error?.name || "RequestError");
    res.statusCode = 500;
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.end(JSON.stringify({ error: { code: "INTERNAL_SERVER_ERROR", message: "The admin service could not complete this request." } }));
  }
}
