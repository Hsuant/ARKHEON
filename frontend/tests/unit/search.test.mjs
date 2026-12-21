import test from "node:test";
import assert from "node:assert/strict";
import { segments } from "../../src/models/keywords.ts";

test("highlight treats punctuation literally and merges overlapping terms", () => {
  assert.deepEqual(segments("ababa","aba"),[{text:"ababa",match:true}]);
  const text = "(a+b) [x] ABC abc 词元向量";
  const parts = segments(text,"(a+b) [x] abc 词元 元向量");
  assert.equal(parts.map(p=>p.text).join(""),text);
  assert.deepEqual(parts.filter(p=>p.match).map(p=>p.text),["(a+b)","[x]","ABC","abc","词元向量"]);
});
