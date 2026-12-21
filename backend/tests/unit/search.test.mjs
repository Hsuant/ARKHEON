import test from "node:test";
import assert from "node:assert/strict";
import { fixtures as all } from "../fixtures/articles.mjs";
import { keywords } from "../../src/contracts/keywords.ts";
import { matchArticle } from "../../src/domain/match.ts";

const search = q => all.map(a=>matchArticle(a,keywords(q))).filter(Boolean);

test("full text finds old paragraphs, chapter notes and tag metadata", () => {
  assert.equal(search("单位圆")[0].chapterId,"normalize");
  assert.match(search("单位圆")[0].excerpt,/单位圆/);
  assert.equal(search("RoPE")[0].chapterId,"position");
  assert.equal(search("TRANSFORMER").length,2);
  assert.equal(search("找不到的短语").length,0);
});

test("space separated terms must all be present, including across sections", () => {
  assert.equal(search("夹角  单位圆  夹角").length,1);
  assert.equal(search("苹果 单位圆").length,0);
  assert.equal(search("  ").length,all.length);
  assert.ok(!("chapters" in search("苹果")[0]));
});

test("a heading match links to its chapter and previews the opening paragraph", () => {
  const [hit] = search("两种语境");
  assert.equal(hit.chapterId,"context");
  assert.match(hit.chapterTitle,/两种语境/);
  assert.match(hit.excerpt,/试着补完/);
});
