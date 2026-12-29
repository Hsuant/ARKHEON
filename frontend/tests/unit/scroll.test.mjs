import test from "node:test";
import assert from "node:assert/strict";
import { progressAt, poseAt, settleAt } from "../../src/scene/pose.ts";

import { flip } from "../../src/plugins/motion/flip.ts";
import { glide } from "../../src/plugins/motion/glide.ts";

const tops = [0, 790, 1690, 2600];
const anchors = tops.map((y, i) => ({ frame:["cover","feature","topics","archive"][i], x: i % 2 ? 240 : 800, y: 460, size: 480 - i * 40 }));

test("poses follow single, reordered and repeated sheets",()=>{
  for (const order of [[2],[3,0,1],[2,1,2,3,0,1]]) {
    const layout=order.map(i=>anchors[i]);
    order.forEach((frame,index)=>{
      const pose=poseAt(index,layout,false,2);
      assert.equal(pose.yaw,poseAt(frame,anchors,false).yaw);
      assert.equal(pose.focus,frame===2 ? 2 : -1);
      assert.equal(pose.x,layout[index].x);
      assert.ok(Object.values(pose).every(Number.isFinite));
    });
  }
});

test("sections of different heights, including overscroll", () => {
  assert.deepEqual([-40, ...tops, 3000].map(y => progressAt(y,tops)), [0,0,1,2,3,3]);
  assert.equal(progressAt(1240,tops), 1.5);
});

test("same pose in either direction with no jumps at section boundaries", () => {
  for (const mobile of [false,true]) {
    const ys = Array.from({ length: 2601 }, (_, y) => y);
    const sample = y => poseAt(progressAt(y,tops), anchors, mobile);
    const down = ys.map(sample);
    assert.deepEqual(down, ys.reverse().map(sample).reverse());
    for (let i=1;i<down.length;i++) {
      assert.ok(Math.abs(down[i].x-down[i-1].x)<2);
      assert.ok(Math.abs(down[i].pitch-down[i-1].pitch)<.02);
    }
    tops.forEach((y,i) => assert.equal(sample(y).size, anchors[i].size));
  }
});

test("hover only modifies a stationary topic view", () => {
  assert.equal(poseAt(2,anchors,false,1).focus,1);
  assert.equal(poseAt(2.4,anchors,false,1).focus,-1);
});

test("long pages finish before the next rotation", () => {
  assert.equal(progressAt(200, tops, 500), 0);
  assert.equal(progressAt(540, tops, 500), .5);
  assert.equal(progressAt(790, tops, 500), 1);
});

test("outgoing and incoming pages stay visible through the midpoint", () => {
  for (const effect of [flip,glide]) {
    for (const mobile of [false,true]) {
      for (let i=0;i<=100;i++) {
        const t = i/100;
        const outgoing = effect.sheet(-t,mobile,800).opacity;
        const incoming = effect.sheet(1-t,mobile,800).opacity;
        assert.ok(Math.max(outgoing,incoming)>=.5, "both pages faded at "+t);
        assert.ok(Math.abs(outgoing+incoming-1)<1e-6);
      }
    }
  }
});

test("the model starts and finishes moving with the page", () => {
  for (let i=0;i<3;i++) {
    assert.notEqual(poseAt(i+.05,anchors,false).yaw,poseAt(i,anchors,false).yaw);
    assert.notEqual(poseAt(i+.95,anchors,false).yaw,poseAt(i+1,anchors,false).yaw);
  }
});

test("idle settling follows the gesture without swallowing short scrolls or tall content", () => {
  assert.equal(settleAt(540,1,tops,500),790);
  assert.equal(settleAt(540,-1,tops,500),290);
  assert.equal(settleAt(200,1,tops,500),undefined);
  assert.equal(settleAt(330,1,tops,500),undefined);
  assert.equal(settleAt(760,-1,tops,500),undefined);
  assert.equal(settleAt(2600,1,tops,500),undefined);
  assert.equal(settleAt(540,0,tops,500),undefined);
});
