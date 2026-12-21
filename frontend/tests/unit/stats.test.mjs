import test from "node:test";
import assert from "node:assert/strict";
import { loadDashboard, recordVisit } from "../../src/api/stats.ts";

test("dashboard refresh preserves the login and failure paths",async context=>{
  const request = context.mock.method(globalThis,"fetch",async()=>Response.json({days:30}));
  assert.deepEqual(await loadDashboard(30),{days:30});
  const [url,options] = request.mock.calls[0].arguments;
  assert.equal(url,"/admin/api/dashboard?days=30");
  assert.equal(options.cache,"no-store");
  assert.ok(options.signal instanceof AbortSignal);
  request.mock.mockImplementation(async()=>new Response(null,{status:401}));
  assert.equal(await loadDashboard(7),null);
  request.mock.mockImplementation(async()=>new Response(null,{status:500}));
  await assert.rejects(loadDashboard(7));
});

test("traffic requests omit credentials and referrer",context=>{
  const request = context.mock.method(globalThis,"fetch",async()=>new Response());
  recordVisit("/","session","direct");
  const [url,options] = request.mock.calls[0].arguments;
  assert.equal(url,"/api/traffic");
  assert.equal(options.method,"POST");
  assert.equal(options.credentials,"omit");
  assert.equal(options.referrerPolicy,"no-referrer");
  assert.equal(options.keepalive,true);
  assert.deepEqual(JSON.parse(options.body),{path:"/",session:"session",source:"direct"});
});
