import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import handler from '../api/activity.js';

function makeRes() {
  return {
    statusCode: 200,
    headers: {} as Record<string, string>,
    body: null as unknown,
    setHeader(key: string, value: string) { this.headers[key.toLowerCase()] = value; },
    status(code: number) { this.statusCode = code; return this; },
    json(payload: unknown) { this.body = payload; return this; },
  };
}
function makeReq(body: unknown, headers: Record<string, string> = {}) {
  return {
    method: 'POST',
    body,
    headers: { origin: 'https://nova-tools-dun.vercel.app', 'x-forwarded-for': String(Math.random()), ...headers },
  };
}
function stable(value: unknown): string {
  if (Array.isArray(value)) return '[' + value.map(stable).join(',') + ']';
  if (value && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    return '{' + Object.keys(object).sort().map((key) => JSON.stringify(key) + ':' + stable(object[key])).join(',') + '}';
  }
  return JSON.stringify(value);
}
const originalFetch = globalThis.fetch;
async function withFetch(duplicate: boolean, run: (calls: Array<{ url: string; method: string; body: unknown }>) => Promise<void>) {
  const calls: Array<{ url: string; method: string; body: unknown }> = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input), method = init?.method || 'GET';
    let body: unknown = init?.body ?? null;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch {} }
    calls.push({ url, method, body });
    const rows = method === 'GET' ? (duplicate ? [{ id: 'existing' }] : []) : [{ id: 'created-notification' }];
    return new Response(JSON.stringify(rows), { status: 200, headers: { 'content-type': 'application/json' } });
  }) as typeof fetch;
  try { await run(calls); } finally { globalThis.fetch = originalFetch; }
}
async function main() {
  process.env.SUPABASE_URL = 'https://activity-test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
  process.env.NOVA_ACTIVITY_WEBHOOK_SECRET = 'test-webhook-secret';

  {
    const res = makeRes();
    await handler(makeReq({ kind: 'tool_error', slug: 'json-formatter' }, { origin: 'https://evil.example' }) as never, res as never);
    assert.equal(res.statusCode, 403, 'untrusted browser origins must be rejected');
  }

  {
    const configuredUrl = process.env.SUPABASE_URL;
    const configuredKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    try {
      const res = makeRes();
      await handler(makeReq({ kind: 'tool_error', slug: 'json-formatter' }) as never, res as never);
      assert.equal(res.statusCode, 202);
      assert.deepEqual(res.body, { success: false, stored: false, reason: 'storage_unconfigured' });
    } finally {
      process.env.SUPABASE_URL = configuredUrl;
      process.env.SUPABASE_SERVICE_ROLE_KEY = configuredKey;
    }
  }

  {
    const configuredUrl = process.env.SUPABASE_URL;
    const configuredKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    const payload = { source: 'github', category: 'tools', addedTools: ['JSON Formatter'], commit: 'abc123def456' };
    const signature = 'sha256=' + createHmac('sha256', 'test-webhook-secret').update(stable(payload)).digest('hex');
    try {
      const res = makeRes();
      await handler(makeReq(payload, { origin: undefined as unknown as string, 'x-nova-signature': signature }) as never, res as never);
      assert.equal(res.statusCode, 503);
      assert.deepEqual(res.body, { error: 'Activity notification storage is not configured.' });
    } finally {
      process.env.SUPABASE_URL = configuredUrl;
      process.env.SUPABASE_SERVICE_ROLE_KEY = configuredKey;
    }
  }

  await withFetch(false, async (calls) => {
    const res = makeRes();
    await handler(makeReq({ source: 'browser', kind: 'tool_error', slug: 'json-formatter', toolName: 'JSON Formatter', errorName: 'TypeError' }) as never, res as never);
    assert.equal(res.statusCode, 201);
    const insert = calls.find((call) => call.method === 'POST');
    assert.ok(insert, 'expected a persistent admin notification insert');
    const row = (insert!.body as Array<Record<string, unknown>>)[0];
    assert.equal(row.title, 'JSON Formatter needs a quick check');
    assert.match(String(row.message), /could not complete an action/i);
    assert.doesNotMatch(String(row.message), /TypeError|stack|undefined/i);
    assert.equal(row.related_type, 'tool_error');
  });

  await withFetch(true, async (calls) => {
    const res = makeRes();
    await handler(makeReq({ kind: 'tool_error', slug: 'json-formatter', toolName: 'JSON Formatter', errorName: 'TypeError' }) as never, res as never);
    assert.equal(res.statusCode, 200);
    assert.equal((res.body as { duplicate: boolean }).duplicate, true);
    assert.equal(calls.filter((call) => call.method === 'POST').length, 0, 'duplicate errors must not spam the admin panel');
  });

  {
    const payload = { source: 'github', category: 'tools', areas: ['Tool catalogue', 'Tool experiences'], addedTools: ['JSON Formatter'], commit: 'abc123def456' };
    const signature = 'sha256=' + createHmac('sha256', 'test-webhook-secret').update(stable(payload)).digest('hex');
    await withFetch(false, async (calls) => {
      const res = makeRes();
      await handler(makeReq(payload, { origin: undefined as unknown as string, 'x-nova-signature': signature }) as never, res as never);
      assert.equal(res.statusCode, 201);
      const row = (calls.find((call) => call.method === 'POST')!.body as Array<Record<string, unknown>>)[0];
      assert.equal(row.title, 'A new tool was added to NOVA');
      assert.match(String(row.message), /New tools added: JSON Formatter/);
      assert.match(String(row.message), /Areas changed: Tool catalogue, Tool experiences/);
      assert.doesNotMatch(String(row.message), /src\/|\.tsx|\.ts/);
    });
  }

  {
    const res = makeRes();
    await handler(makeReq({ source: 'github', category: 'feature', areas: ['Visual design'], commit: 'deadbeef1234' }, { origin: undefined as unknown as string, 'x-nova-signature': 'sha256=' + '0'.repeat(64) }) as never, res as never);
    assert.equal(res.statusCode, 401);
  }

  console.log('5 NOVA activity API checks passed.');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
