import test from "node:test";
import assert from "node:assert/strict";
import { preferences, resolvePolicy } from "../../src/domain/appearance.ts";

const items = (...ids) => ids.map(id=>({id,label:id}));
const catalog = { theme:items("academia","midnight","sage"), scene:items("transformer","embedding"), motion:items("flip","glide") };

test("backend defaults and allowed IDs are limited to the installed catalog",()=>{
  const policy = resolvePolicy(catalog,{
    enabled:{theme:["midnight","sage","other"],scene:["unknown"]},
    defaults:{theme:"academia",scene:"embedding",motion:"url"},
  });
  assert.deepEqual(policy.options.theme,items("midnight","sage"));
  assert.deepEqual(policy.defaults,{theme:"midnight",scene:"embedding",motion:"flip"});
  assert.deepEqual(resolvePolicy(catalog,null).defaults,{theme:"academia",scene:"transformer",motion:"flip"});
});

test("saved settings override allowed fields independently and tolerate corrupt cookies",()=>{
  const policy = resolvePolicy(catalog,{enabled:{motion:["flip"]}});
  const encoded = encodeURIComponent(JSON.stringify({theme:"sage",motion:"glide",scene:"embedding",url:"test"}));
  assert.deepEqual(preferences(encoded,policy),{theme:"sage",scene:"embedding"});
  for (const bad of [undefined,"%ZZ","{","null","[]"]) assert.deepEqual(preferences(bad,policy),{});
});
