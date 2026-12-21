import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { database } from "../../src/storage/database.ts";
import { setPassword } from "../../src/services/authService.ts";
import { localIssue, localCatalog, postPage, savePost } from "../../src/services/articlesService.ts";
import { initialPlugins, packages } from "../../src/domain/plugins.ts";
import { localAbout } from "../../src/sources/about.ts";
import { localSearch } from "../../src/sources/search.ts";

test("a fresh installation is empty and repeated initialization preserves content",async t=>{
  const dir = mkdtempSync(join(tmpdir(),"arkheon-clean-"));
  process.env.ARKHEON_DATA_DIR = dir;
  t.after(()=>{database().close();rmSync(dir,{recursive:true});});
  await setPassword(randomUUID(),false);
  assert.deepEqual(localIssue().articles,[]);
  assert.deepEqual(localCatalog(),[]);
  assert.equal(postPage(new URLSearchParams()).total,0);
  assert.deepEqual(await localSearch(""),[]);
  assert.deepEqual((await localAbout()).sections,[]);
  assert.ok(packages.filter(p=>p.optional).every(p=>!initialPlugins[p.id]));
  for (const table of ["sessions","posts","comments","media","traffic","activity","documents"]) {
    assert.equal(database().prepare("SELECT count(*) n FROM "+table).get().n,0,table);
  }
  const post = {id:"first",title:"第一篇",author:"",summary:"",category:"随笔",topic:"",
    date:"2026-01-01",tags:"",cover:"",markdown:"正文"};
  savePost(post,0,"publish");
  await assert.rejects(setPassword(randomUUID(),false));
  assert.deepEqual(localCatalog().map(a=>a.id),["first"]);
  savePost(post,1,"withdraw");
  assert.deepEqual(localIssue().articles,[]);
});
