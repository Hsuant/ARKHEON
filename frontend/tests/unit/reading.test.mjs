import test from "node:test";
import assert from "node:assert/strict";
import { readingState } from "../../src/features/articles/reading.ts";

const at = y => readingState(y, 3200, 1000, [600,1500,2300]);

test("the title unfolds between 85% and 55% of the viewport", () => {
  assert.equal(at(650).slides[1],0);
  assert.ok(Math.abs(at(800).slides[1]-.5) < .0001);
  assert.ok(at(950).slides[1] > .999);
  assert.equal(at(1120).active,1);
  assert.equal(at(1119).active,0);
});

test("progress clamps at both ends and a short last chapter activates at the bottom", () => {
  assert.equal(at(-20).progress,0);
  assert.equal(at(1100).progress,.5);
  assert.equal(at(2500).progress,1);
  assert.equal(readingState(1100,2100,1000,[0,1800]).active,1);
  assert.equal(readingState(0,800,1000,[50]).progress,1);
});
