import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "../../src/storage/database.ts";
import { commit, edition } from "../../src/services/documentsService.ts";
import { site } from "../../src/http/site.ts";

test("home drafts, hidden blocks, reordering and conflicts",async t=>{
  const dir = mkdtempSync(join(tmpdir(),"arkheon-home-"));
  process.env.ARKHEON_DATA_DIR = dir;
  t.after(()=>{database().close();rmSync(dir,{recursive:true});});
  const read = async()=> (await site(new Request("http://localhost/"),"issue")).json();
  const {home} = await read();
  assert.deepEqual(home.blocks.map(b=>b.id),["cover","feature","topics","archive"]);
  const blocks = home.blocks.reverse();
  blocks[1].enabled=false;
  blocks[1].title="私有标题";
  commit("home",0,home,false);
  assert.equal((await read()).home.blocks[0].id,"cover");
  assert.throws(()=>commit("home",0,home,true),/其他窗口/);
  commit("home",1,home,true);
  assert.deepEqual((await read()).home.blocks.map(b=>b.id),["archive","feature","cover"]);
  assert.equal(edition("home",home).published.blocks[1].title,"私有标题");
  const first=blocks[0];
  for (const invalid of [[],[first,first],[null],[{...first,type:"unknown"}],[{...first,id:"top"}],
    [{...first,limit:0}],[{...first,limit:7}],[{...first,label:"   "}],[{...first,script:"bad"}],[{...first,enabled:false}],[{...first,title:123}]])
    assert.throws(()=>commit("home",2,{...home,blocks:invalid},true));
  assert.equal(edition("home",home).revision,2);
});
