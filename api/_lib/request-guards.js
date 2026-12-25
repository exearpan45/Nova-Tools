import { createHash } from "node:crypto";

// Best-effort per-instance protection for serverless routes. The bounded map
// prevents untrusted client identifiers from growing memory without limit.
const buckets = new Map();
const DEFAULT_WINDOW_MS = 15 * 60 * 1000;
const MAX_BUCKETS = 4096;

function clientAddress(req) {
  const realIp = req?.headers?.["x-real-ip"];
  const forwarded = req?.headers?.["x-forwarded-for"];
  const raw = (Array.isArray(realIp) ? realIp[0] : realIp)
    || (Array.isArray(forwarded) ? forwarded[0] : forwarded)
    || "unknown";
  return String(raw).split(",")[0].trim().slice(0, 100) || "unknown";
}

export function isRateLimited(req, options = {}) {
  const scope = String(options.scope || "api").slice(0, 40);
  const identifier = options.identifier
    ? String(options.identifier).slice(0, 100)
    : createHash("sha256").update(clientAddress(req)).digest("hex");
  const key = scope + ":" + identifier;
  const windowMs = Number.isFinite(options.windowMs) ? options.windowMs : DEFAULT_WINDOW_MS;
  const maxRequests = Number.isFinite(options.maxRequests) ? options.maxRequests : 40;
  const now = Date.now();
  let bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    bucket = { count: 0, resetAt: now + windowMs };
  }
  if (bucket.count >= maxRequests) {
    buckets.set(key, bucket);
    return true;
  }

  bucket.count += 1;
  buckets.set(key, bucket);

  if (buckets.size > MAX_BUCKETS) {
    for (const [entryKey, entry] of buckets) {
      if (now >= entry.resetAt) buckets.delete(entryKey);
      if (buckets.size <= MAX_BUCKETS) break;
    }
    while (buckets.size > MAX_BUCKETS) {
      buckets.delete(buckets.keys().next().value);
    }
  }
  return false;
}

export function isPayloadTooLarge(req, maxBytes = 8192) {
  const declaredLength = Number(req?.headers?.["content-length"]);
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) return true;
  if (typeof req?.body === "string") {
    return new TextEncoder().encode(req.body).byteLength > maxBytes;
  }
  if (req?.body && typeof req.body === "object") {
    try {
      return new TextEncoder().encode(JSON.stringify(req.body)).byteLength > maxBytes;
    } catch {
      return true;
    }
  }
  return false;
}
