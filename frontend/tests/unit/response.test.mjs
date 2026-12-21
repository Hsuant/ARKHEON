import test from "node:test";
import assert from "node:assert/strict";
import { responseData, ApiError } from "../../src/api/response.ts";

test("API responses preserve null, distinguish conflicts and handle non-JSON failures",async()=>{
  assert.equal(await responseData(Response.json(null)),null);
  for (const status of [401,403,409,422,429,502]) {
    await assert.rejects(responseData(new Response("bad response",{status})),
      err=>err instanceof ApiError && err.status===status && !err.message.includes("bad response"));
  }
  await assert.rejects(responseData(Response.json({error:"版本已更新"},{status:409})),/版本已更新/);
  await assert.rejects(responseData(new Response("oops")),/格式无效/);
});
