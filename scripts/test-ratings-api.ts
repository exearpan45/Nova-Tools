import assert from "node:assert/strict";
import handler from "../api/ratings.js";

function makeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: null,
    setHeader(key, value) { this.headers[key.toLowerCase()] = value; },
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

function makeReq(method, body = {}, query = {}, headers = {}) {
  return {
    method,
    body,
    query,
    headers: {
      "x-real-ip": "198.51.100.42",
      "user-agent": "NOVA API test",
      ...headers,
    },
  };
}

const originalFetch = globalThis.fetch;
const voterId = "11111111-1111-4111-8111-111111111111";
let passed = 0;

async function check(name, run) {
  await run();
  passed += 1;
  console.log(`ok ${passed} - ${name}`);
}

async function withFetch(run, callback) {
  const calls = [];
  globalThis.fetch = async (input, init = {}) => {
    const url = String(input);
    calls.push({ url, method: init.method || "GET", body: init.body ? JSON.parse(init.body) : null });
    const payload = url.includes("/admin_moderation_actions")
      ? []
      : [{ average_rating: 4.5, rating_count: 12, user_rating: 5 }];
    return new Response(JSON.stringify(payload), {
      status: 200,
      headers: { "content-type": "application/json" },
    });
  };
  try {
    await callback(calls);
  } finally {
    globalThis.fetch = originalFetch;
  }
}

async function main() {
  process.env.SUPABASE_URL = "https://test.supabase.co";
  process.env.SUPABASE_SERVICE_ROLE_KEY = "test-service-role-key";

  await check("GET returns validated rating stats and keeps visitor cache private", async () => {
    await withFetch(async () => {}, async (calls) => {
      const res = makeRes();
      await handler(makeReq("GET", {}, { slug: "json-formatter", voterId }) , res);
      assert.equal(res.statusCode, 200);
      assert.equal(res.headers["cache-control"], "private, max-age=5, stale-while-revalidate=10");
      assert.deepEqual(res.body, { success: true, average: 4.5, count: 12, userRating: 5 });
      assert.ok(calls.some((call) => call.url.includes("/rpc/get_tool_rating_stats")));
    });
  });

  await check("POST writes a validated rating through the service RPC", async () => {
    await withFetch(async () => {}, async (calls) => {
      const res = makeRes();
      await handler(makeReq("POST", { slug: "json-formatter", voterId, rating: 4 }), res);
      assert.equal(res.statusCode, 200);
      assert.equal(res.body.average, 4.5);
      const rpc = calls.find((call) => call.url.includes("/rpc/submit_tool_rating"));
      assert.ok(rpc);
      assert.equal(rpc.body.p_tool_slug, "json-formatter");
      assert.equal(rpc.body.p_rating, 4);
      assert.match(rpc.body.p_voter_id_hash, /^[a-f0-9]{64}$/);
    });
  });

  await check("invalid ratings are rejected before touching the database", async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls += 1; return new Response("[]"); };
    try {
      const res = makeRes();
      await handler(makeReq("POST", { slug: "json-formatter", voterId, rating: 9 }), res);
      assert.equal(res.statusCode, 400);
      assert.equal(calls, 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  await check("invalid origins are rejected before database access", async () => {
    let calls = 0;
    globalThis.fetch = async () => { calls += 1; return new Response("[]"); };
    try {
      const res = makeRes();
      await handler(makeReq("POST", { slug: "json-formatter", voterId, rating: 4 }, {}, { origin: "https://evil.example" }), res);
      assert.equal(res.statusCode, 403);
      assert.equal(calls, 0);
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  await check("oversized payloads are rejected", async () => {
    const res = makeRes();
    await handler(makeReq("POST", { slug: "json-formatter", voterId, rating: 4 }, {}, { "content-length": "9000" }), res);
    assert.equal(res.statusCode, 413);
  });

  console.log(`\\n${passed} ratings API checks passed.`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
