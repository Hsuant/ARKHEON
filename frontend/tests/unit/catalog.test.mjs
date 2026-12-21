import test from "node:test";
import assert from "node:assert/strict";
import { readFilters, filterQuery, groupedArticles, optionsFor } from "../../src/shared/filters/filters.ts";

const entries = [
  { id:"a", date:"2025-12-03", topic:"甲", category:"模型", tags:["词元"] },
  { id:"b", date:"2026-02-11", topic:"乙", category:"模型", tags:["向量","词元"] },
  { id:"c", date:"2026-06-01", topic:"甲" },
];
const empty = { date:"",category:"",tags:[] };
test("sorts by date, groups by year or topic, and keeps source order intact", () => {
  const years = groupedArticles(entries,empty,"archive").groups;
  assert.deepEqual([...years.keys()],["2026","2025"]);
  assert.deepEqual(years.get("2026").map(a=>a.id),["c","b"]);
  assert.deepEqual(groupedArticles(entries,empty,"topics").groups.get("甲").map(a=>a.id),["c","a"]);
  assert.equal(entries[0].id,"a");
});
test("year, month, category and all selected tags intersect", () => {
  const count = filters => groupedArticles(entries,{...empty,...filters},"archive").count;
  assert.equal(count({date:"2026"}),2);
  assert.equal(count({date:"2026-02",category:"模型",tags:["词元","向量"]}),1);
  assert.equal(count({date:"2025",tags:["向量"]}),0);
  assert.equal(count({category:"甲"}),1);
});
test("query preserves multiple tags and discards unknown and duplicate values", () => {
  const f = { date:"2026-02",category:"模型",tags:["向量","词元"] };
  const options = optionsFor(entries);
  assert.deepEqual(readFilters(new URLSearchParams(filterQuery(f)+"&tag=词元&tag=X"),options),f);
  assert.deepEqual(readFilters(new URLSearchParams("date=no&category=no"),options),empty);
});
