import test from "node:test";
import assert from "node:assert/strict";
import { parseMarkdown as preview } from "../../src/models/markdown.ts";

const data = {id:"night",title:"夜航",date:"2026-12-18",topic:"观测",category:"天文",tags:"星空, 星系，星空",
  author:"作者",summary:"",cover:"",markdown:"## 星图\n\n**第一**段。\n\n## 实地 {#sky}\n\n- 猎户星云\n- 星团\n\n> [!note] 观测点"};

test("editor positions, summaries and notes follow the Markdown source",()=>{
  const chapters = preview(data.markdown);
  assert.equal(chapters[0].excerpt,"第一段。");
  assert.equal(chapters[1].offset,data.markdown.indexOf("## 实地"));
  assert.deepEqual(chapters.map(c=>c.title),["星图","实地"]);
  assert.equal(chapters[1].note,"观测点");
});
