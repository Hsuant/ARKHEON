import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "../../src/storage/database.ts";
import { localAbout } from "../../src/sources/about.ts";
import { localIssue, localCatalog } from "../../src/services/articlesService.ts";
import { commit } from "../../src/services/documentsService.ts";
import { site } from "../../src/http/site.ts";

test("private site files follow the database and published overrides take precedence",async t=>{
  const dir = mkdtempSync(join(tmpdir(),"arkheon-site-"));
  process.env.ARKHEON_DATA_DIR = dir;
  t.after(()=>{database().close();rmSync(dir,{recursive:true});});
  mkdirSync(join(dir,"content"));
  const save = (file,value)=>writeFileSync(join(dir,"content",file+".json"),JSON.stringify(value));
  save("settings",{domain:"private.example"});
  save("profile",{headline:"私有资料",intro:"作者",sections:[]});
  save("issue",{title:"自定义封面",intro:"本站",year:"",volume:"02",articles:[]});
  const settings = async()=> (await site(new Request("http://localhost/"),"settings")).json();
  assert.equal((await settings()).domain,"private.example");
  assert.equal((await localAbout()).headline,"私有资料");
  assert.equal(localIssue().title,"自定义封面");
  assert.deepEqual(localCatalog(),[]);
  commit("settings",0,{domain:"published.example"},true);
  assert.equal((await settings()).domain,"published.example");
});
