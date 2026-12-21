import test from "node:test";
import assert from "node:assert/strict";
import { Registry } from "../../src/plugins/Registry.ts";
import { curves } from "../../src/plugins/motion/easing.ts";
import { flip } from "../../src/plugins/motion/flip.ts";
import { glide } from "../../src/plugins/motion/glide.ts";

test("route easing preserves the legacy linear, quadratic, cubic and sine transitions",()=>{
  for (const [name,quarter] of Object.entries({none:.25,"power1.inOut":.125,"power2.inOut":.0625,"sine.inOut":.1464466094})) {
    const ease = curves[name];
    assert.equal(ease(0),0);
    assert.equal(ease(1),1);
    assert.ok(Math.abs(ease(.25)-quarter)<1e-9);
    assert.ok(Math.abs(ease(.75)-(1-quarter))<1e-9);
    assert.ok(Math.abs(ease(.5)-.5)<1e-9);
  }
});

test("registered plugins load lazily, deduplicate concurrent imports, and retry failures",async()=>{
  let calls = 0;
  const registry = new Registry().register("glide","Glide",async()=>{
    if (++calls===1) throw Error("unavailable");
    return glide;
  });
  assert.equal(calls,0);
  assert.throws(()=>registry.register("glide","Duplicate",async()=>null));
  await assert.rejects(registry.load("external"));
  await assert.rejects(registry.load("glide"));
  const pair = await Promise.all([registry.load("glide"),registry.load("glide")]);
  assert.equal(pair[0],glide);
  assert.equal(pair[1],glide);
  assert.equal(calls,2);
});

test("both motion plugins preserve settled content and reversible scroll opacity",()=>{
  for (const plugin of [flip,glide]) {
    assert.equal(plugin.sheet(0,false,900).opacity,1);
    assert.equal(plugin.sheet(1,false,900).opacity,0);
    assert.equal(plugin.sheet(.3,true,780).opacity,plugin.sheet(-.3,true,780).opacity);
    assert.equal(plugin.chapter(0).opacity,1);
    assert.ok(plugin.route.duration>0);
  }
  assert.notEqual(flip.sheet(.25,false,800).transform,glide.sheet(.25,false,800).transform);
  assert.notEqual(flip.chapter(1).transform,glide.chapter(1).transform);
});
