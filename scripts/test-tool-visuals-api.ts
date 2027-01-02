import assert from 'node:assert/strict';
import handler from '../api/tool-visuals.js';

let passed = 0;
function check(name: string, fn: () => Promise<void>): Promise<void> {
  return fn().then(() => {
    passed += 1;
    console.log(`ok ${passed} - ${name}`);
  });
}

function makeRes() {
  return {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as unknown,
    setHeader(key: string, value: string) {
      this.headers[key.toLowerCase()] = value;
    },
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(payload: unknown) {
      this.body = payload;
      return this;
    },
  };
}

const req = (method = 'GET') => ({ method, headers: {}, query: {} }) as never;

async function main() {
  const originalFetch = globalThis.fetch;

  await check('returns an empty list when Supabase is not configured', async () => {
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const res = makeRes();
    await handler(req(), res as never);
    assert.equal(res.statusCode, 200);
    const payload = res.body as { visuals: unknown[]; configured: boolean };
    assert.deepEqual(payload.visuals, []);
    assert.equal(payload.configured, false);
  });

  await check('returns only validated public fields for published visuals', async () => {
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    let calledUrl = '';
    globalThis.fetch = (async (input: string | URL | Request) => {
      calledUrl = String(input);
      return new Response(JSON.stringify([{
        slug: 'image-compressor',
        description: 'Compress images in your browser.',
        keywords: ['compress image', 'smaller photo'],
        synonyms: ['shrink picture'],
        category: 'Image Tools',
        icon: 'Image',
        illustration_url: 'https://cdn.example.com/compressor.webp',
        status: 'published',
        updated_at: '2026-12-12T00:00:00.000Z',
        updated_by: 'secret-owner@example.com',
      }]), { status: 200, headers: { 'content-type': 'application/json' } });
    }) as typeof fetch;
    try {
      const res = makeRes();
      await handler(req(), res as never);
      assert.equal(res.statusCode, 200);
      assert.ok(calledUrl.includes('status=eq.published'));
      assert.ok(String(res.headers['cache-control']).includes('s-maxage=60'));
      const payload = res.body as { visuals: Array<Record<string, unknown>>; configured: boolean };
      assert.equal(payload.configured, true);
      assert.equal(payload.visuals.length, 1);
      assert.equal(payload.visuals[0].slug, 'image-compressor');
      assert.equal(payload.visuals[0].illustration, 'https://cdn.example.com/compressor.webp');
      assert.deepEqual(payload.visuals[0].keywords, ['compress image', 'smaller photo']);
      assert.equal('updated_by' in payload.visuals[0], false);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  await check('treats a missing optional visual table as unconfigured without logging an error', async () => {
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    globalThis.fetch = (async () => new Response('relation not found', { status: 404 })) as typeof fetch;
    const originalError = console.error;
    let logged = false;
    console.error = () => { logged = true; };
    try {
      const res = makeRes();
      await handler(req(), res as never);
      assert.equal(res.statusCode, 200);
      const payload = res.body as { visuals: unknown[]; configured: boolean };
      assert.deepEqual(payload.visuals, []);
      assert.equal(payload.configured, false);
      assert.equal(logged, false);
    } finally {
      console.error = originalError;
      globalThis.fetch = originalFetch;
    }
  });

  await check('fails open to an empty list when the visual store errors', async () => {
    process.env.SUPABASE_URL = 'https://test.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role';
    globalThis.fetch = (async () => new Response('down', { status: 500 })) as typeof fetch;
    try {
      const res = makeRes();
      await handler(req(), res as never);
      assert.equal(res.statusCode, 200);
      const payload = res.body as { visuals: unknown[]; configured: boolean };
      assert.deepEqual(payload.visuals, []);
      assert.equal(payload.configured, false);
    } finally {
      globalThis.fetch = originalFetch;
      delete process.env.SUPABASE_URL;
      delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    }
  });

  await check('rejects non-GET methods', async () => {
    const res = makeRes();
    await handler(req('POST'), res as never);
    assert.equal(res.statusCode, 405);
  });

  console.log(`\n${passed} tool visual API checks passed.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
