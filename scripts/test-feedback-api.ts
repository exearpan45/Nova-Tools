import assert from 'node:assert/strict';
import handler from '../api/feedback.js';

interface Captured {
  url: string;
  method: string;
  body: unknown;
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

function makeReq(method: string, body: unknown = {}, headers: Record<string, string> = {}) {
  return {
    method,
    body,
    query: {},
    headers: {
      'x-forwarded-for': '203.0.113.7',
      'user-agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
      ...headers,
    },
  };
}

let passed = 0;
function check(name: string, fn: () => Promise<void>): Promise<void> {
  return fn().then(() => {
    passed += 1;
    console.log(`ok ${passed} - ${name}`);
  });
}

const originalFetch = globalThis.fetch;

async function withFetch(result: (url: string) => unknown, run: (calls: Captured[]) => Promise<void>) {
  const calls: Captured[] = [];
  globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const method = init?.method || 'GET';
    let body: unknown = init?.body ?? null;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch { /* keep the raw text */ }
    }
    calls.push({ url, method, body });
    return new Response(JSON.stringify(result(url) ?? []), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }) as typeof fetch;
  try {
    await run(calls);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

const visitorId = '11111111-1111-4111-8111-111111111111';

async function main() {
  // Dummy values only: the test replaces global fetch, so no real Supabase call is made.
  process.env.SUPABASE_URL = 'https://test.supabase.co';
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';

  await check('GET returns a safe default config when the database read fails', async () => {
    globalThis.fetch = (async () => { throw new Error('offline'); }) as unknown as typeof fetch;
    try {
      const res = makeRes();
      await handler(makeReq('GET') as never, res as never);
      assert.equal(res.statusCode, 200);
      const payload = res.body as { config: { toolFeedbackEnabled: boolean; toolPromptDelayMs: number } };
      assert.equal(payload.config.toolFeedbackEnabled, true);
      assert.equal(payload.config.toolPromptDelayMs, 2500);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  await check('tool feedback rejects a missing visitor id and an out-of-range rating', async () => {
    const noVisitor = makeRes();
    await handler(makeReq('POST', { type: 'tool', slug: 'json-formatter', rating: 5 }) as never, noVisitor as never);
    assert.equal(noVisitor.statusCode, 400);

    await withFetch(() => [], async () => {
      const badRating = makeRes();
      await handler(makeReq('POST', { type: 'tool', slug: 'json-formatter', rating: 9, visitorId }) as never, badRating as never);
      assert.equal(badRating.statusCode, 400);
    });
  });

  await check('valid tool feedback stores one row and syncs the existing ratings RPC', async () => {
    await withFetch(() => [], async (calls) => {
      const res = makeRes();
      await handler(makeReq('POST', {
        type: 'tool',
        slug: 'json-formatter',
        rating: 4,
        comment: '  Nice and quick.  ',
        category: 'praise',
        visitorId,
        pagePath: '/tools/json-formatter',
      }) as never, res as never);
      assert.equal(res.statusCode, 200);
      const payload = res.body as { success: boolean; ratingSynced: boolean };
      assert.equal(payload.success, true);
      assert.equal(payload.ratingSynced, true);

      const insert = calls.find((call) => call.url.includes('/rest/v1/nova_tool_feedback'));
      assert.ok(insert, 'expected a nova_tool_feedback insert');
      assert.ok(insert!.url.includes('on_conflict=tool_slug,visitor_hash'));
      const row = (insert!.body as Array<Record<string, unknown>>)[0];
      assert.equal(row.tool_slug, 'json-formatter');
      assert.equal(row.rating, 4);
      assert.equal(row.comment, 'Nice and quick.');
      assert.equal(row.device_category, 'mobile');
      assert.equal(row.updated_at !== undefined, true);
      assert.equal('status' in row, false, 'upsert must preserve admin moderation status');
      assert.equal('internal_note' in row, false, 'upsert must preserve admin notes');
      assert.equal('created_at' in row, false, 'upsert must preserve the original submission time');
      assert.match(String(row.visitor_hash), /^[0-9a-f]{64}$/);

      const rpc = calls.find((call) => call.url.includes('/rpc/submit_tool_rating'));
      assert.ok(rpc, 'expected the existing submit_tool_rating RPC call');
      const rpcBody = rpc!.body as Record<string, unknown>;
      assert.equal(rpcBody.p_tool_slug, 'json-formatter');
      assert.equal(rpcBody.p_rating, 4);
      assert.match(String(rpcBody.p_voter_id_hash), /^[0-9a-f]{64}$/);
    });
  });

  await check('website feedback stores helpfulness and reason in its own table', async () => {
    await withFetch(() => [], async (calls) => {
      const res = makeRes();
      await handler(makeReq('POST', {
        type: 'website',
        helpfulness: 3,
        reason: 'missing-tool',
        comment: 'Add a CSV cleaner.',
        visitorId,
        pagePath: '/',
      }) as never, res as never);
      assert.equal(res.statusCode, 200);
      const insert = calls.find((call) => call.url.includes('/rest/v1/nova_website_feedback'));
      assert.ok(insert);
      assert.ok(insert!.url.includes('on_conflict=visitor_hash,page_path'));
      const row = (insert!.body as Array<Record<string, unknown>>)[0];
      assert.equal(row.helpfulness, 3);
      assert.equal(row.reason, 'missing-tool');
      assert.equal(row.page_path, '/');
      assert.equal('status' in row, false, 'website upsert must preserve admin moderation status');
      assert.equal('internal_note' in row, false, 'website upsert must preserve admin notes');
      assert.equal('created_at' in row, false, 'website upsert must preserve the original submission time');
    });
  });

  await check('an untrusted origin is rejected before any write', async () => {
    await withFetch(() => [], async (calls) => {
      const res = makeRes();
      await handler(makeReq('POST', {
        type: 'tool', slug: 'json-formatter', rating: 5, visitorId,
      }, { origin: 'https://evil.example' }) as never, res as never);
      assert.equal(res.statusCode, 403);
      assert.equal(calls.length, 0);
    });
  });

  console.log(`\n${passed} feedback API checks passed.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
