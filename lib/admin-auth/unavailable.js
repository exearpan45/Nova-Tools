import { randomUUID } from "node:crypto";

const RESPONSE_HEADERS = {
  "Cache-Control": "no-store, max-age=0",
  "Pragma": "no-cache",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "no-referrer",
};

export function createUnavailableAuthHandler(allowedMethod) {
  return function handler(req, res) {
    const requestId = randomUUID();
    for (const [name, value] of Object.entries(RESPONSE_HEADERS)) {
      res.setHeader(name, value);
    }
    res.setHeader("X-Request-Id", requestId);
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    if (req.method !== allowedMethod) {
      res.setHeader("Allow", allowedMethod);
      return res.status(405).json({
        error: { code: "METHOD_NOT_ALLOWED", message: "Method not allowed." },
        meta: { requestId },
      });
    }

    // Intentionally fail closed until a dedicated staging Supabase project,
    // verified server adapter, owner allowlist, and security tests are ready.
    // This response is unconditional: production environment variables cannot
    // accidentally activate an unfinished authentication endpoint.
    return res.status(503).json({
      error: {
        code: "ADMIN_AUTH_NOT_CONFIGURED",
        message: "Owner authentication is not available yet.",
      },
      meta: { requestId },
    });
  };
}
