import test from "node:test";
import assert from "node:assert/strict";
import { imageMarkdown, privateUrl, previewUrl } from "../../src/models/media.ts";

test("preview and Markdown use distinct private and public paths",()=>{
  const id = "a".repeat(36);
  const url = "/api/media/"+id;
  assert.equal(previewUrl(url),privateUrl(id));
  assert.equal(imageMarkdown({id,alt:"图"}),"![图]("+url+")");
});
