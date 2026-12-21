import test from "node:test";
import assert from "node:assert/strict";
import { scenes } from "../../src/plugins/scene.ts";
import { motions } from "../../src/plugins/motion/index.ts";
import { dissolve } from "../../src/plugins/motion/dissolve.ts";
import { configureMotion } from "../../src/plugins/motion/configure.ts";

test("registered loaders and motion versions control runtime behavior",()=>{
  assert.deepEqual(scenes.options().map(p=>p.id),["transformer","embedding","orbit"]);
  assert.deepEqual(motions.options().map(p=>p.id),["flip","glide","dissolve"]);
  const classic = configureMotion(dissolve,"1.0.0",100);
  const tuned = configureMotion(dissolve,"1.1.0",75);
  assert.notEqual(classic.route.duration,tuned.route.duration);
  assert.notEqual(classic.chapter(.5).opacity,tuned.chapter(.5).opacity);
  assert.equal(tuned.sheet(0).opacity,1);
  assert.equal(tuned.sheet(1).opacity,0);
});
