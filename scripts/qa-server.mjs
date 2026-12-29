/**
 * Local server for NOVA browser QA.
 *
 * Serves the production build in dist/ with the same clean-URL behaviour as
 * Vercel, and answers the /api/* routes the public pages call. The real
 * handlers in api/ need Supabase and Resend credentials, so this server
 * returns the empty-dataset responses those handlers give when no records
 * exist. API behaviour itself is covered by test:feedback:api,
 * test:activity:api and test:visuals:api.
 *
 * Usage:
 *   npm run build
 *   node scripts/qa-server.mjs            # http://127.0.0.1:4173
 *   QA_BASE_URL=http://127.0.0.1:4173 npm run qa:tools
 */
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';

const PORT = Number(process.env.QA_PORT || 4173);
const ROOT = resolve(process.env.QA_DIST || 'dist');

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.pdf': 'application/pdf',
};

function sendJson(res, status, body) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolveBody) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on('end', () => {
      try {
        resolveBody(raw ? JSON.parse(raw) : {});
      } catch {
        resolveBody({});
      }
    });
    req.on('error', () => resolveBody({}));
  });
}

/**
 * Responses for the public API routes.
 *
 * Reads return the same empty dataset a real deployment returns when the
 * tables are empty. Writes are never faked as successful: every POST/PUT/
 * DELETE gets a 503 marked `simulated: true`, so a QA run cannot mistake a
 * stub for a stored feedback entry, rating or contact message. Stored writes
 * are covered separately by test:feedback:api, test:activity:api and
 * test:visuals:api.
 */
async function handleApi(req, res, pathname) {
  const method = req.method || 'GET';
  if (method !== 'GET' && method !== 'HEAD') {
    await readBody(req);
    return sendJson(res, 503, {
      success: false,
      simulated: true,
      error: 'NOVA QA server: write requests are not stored in a local QA run.',
    });
  }

  switch (pathname) {
    case '/api/feedback':
      return sendJson(res, 200, { success: true, config: {}, simulated: true });
    case '/api/activity':
      return sendJson(res, 405, { success: false, error: 'Method not allowed' });
    case '/api/ratings':
      return sendJson(res, 200, { average: 0, count: 0, userRating: 0, simulated: true });
    case '/api/tool-overrides':
      return sendJson(res, 200, { success: true, overrides: [], simulated: true });
    case '/api/tool-visuals':
      return sendJson(res, 200, { visuals: [], configured: false, fetchedAt: new Date().toISOString(), simulated: true });
    case '/api/contact':
      return sendJson(res, 405, { error: 'Method not allowed' });
    default:
      return sendJson(res, 404, { error: 'Not found' });
  }
}

async function exists(file) {
  try {
    return (await stat(file)).isFile();
  } catch {
    return false;
  }
}

async function resolveFile(pathname) {
  let decoded;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const relative = decoded.replace(/^\/+/, '');
  const target = resolve(ROOT, relative);
  if (target !== ROOT && !target.startsWith(ROOT + sep)) return null;

  const candidates = decoded.endsWith('/')
    ? [join(target, 'index.html')]
    : [target, `${target}.html`, join(target, 'index.html')];
  for (const candidate of candidates) {
    if (await exists(candidate)) return candidate;
  }
  return null;
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    if (url.pathname.startsWith('/api/')) return await handleApi(req, res, url.pathname);

    const file = await resolveFile(url.pathname);
    if (!file) {
      const notFound = join(ROOT, '404.html');
      const body = (await exists(notFound)) ? await readFile(notFound) : 'Not found';
      res.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end(body);
    }
    const body = await readFile(file);
    res.writeHead(200, {
      'Content-Type': MIME[extname(file).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': file.endsWith('.html') ? 'no-cache' : 'public, max-age=3600',
    });
    res.end(body);
  } catch (error) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('QA server error: ' + (error instanceof Error ? error.message : String(error)));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`NOVA QA server: serving ${ROOT} at http://127.0.0.1:${PORT}`);
});
