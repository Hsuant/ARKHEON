import test, { after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "../../src/storage/database.ts";
import { activeSession, authenticate, configured, revoke, setPassword } from "../../src/services/authService.ts";
import { commit, edition, published } from "../../src/services/documentsService.ts";
import { publicProfile } from "../../src/domain/profile.ts";
import { footerConfig } from "../../src/domain/footerConfig.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-test-"));
process.env.ARKHEON_DATA_DIR = dir;
after(()=>{
  database().close();
  rmSync(dir,{recursive:true});
});

test("CLI initializes once, password resets revoke sessions, expired and logged out sessions fail",async()=>{
  assert.equal(configured(),false);
  const output = execFileSync(process.execPath,["--experimental-strip-types","src/admin.ts"],{
    encoding:"utf8",env:{...process.env,ARKHEON_INIT_PASSWORD:""},
  });
  const password = output.trim().split(/\s+/).at(-1);
  assert.equal(configured(),true);
  await assert.rejects(setPassword("short"));
  await assert.rejects(setPassword("12345678901234567890"),/太弱/);
  await assert.rejects(setPassword(password),/已存在/);
  assert.ok((await authenticate("admin","wrong")).error);
  assert.ok((await authenticate("other",password)).error);
  const next = crypto.randomUUID();
  const setup = {username:"writer",password:next,confirm:next};
  const pending = await authenticate("admin",password);
  assert.equal(activeSession(pending.token),false);
  assert.equal(activeSession(pending.token,true),true);
  for (const invalid of [{username:"Admin"},{password,confirm:password},{confirm:""},
    {password:"Password123456789!",confirm:"Password123456789!"}])
    assert.ok((await authenticate("admin",password,{...setup,...invalid})).error);
  const first = await authenticate("admin",password,setup);
  assert.equal(activeSession(pending.token),false);
  assert.equal(activeSession(pending.token,true),false);
  assert.equal(activeSession(first.token),true);
  assert.equal(activeSession(first.token+"x"),false);
  assert.ok((await authenticate("admin",password)).error);
  assert.ok((await authenticate("admin",next)).error);
  const second = await authenticate("writer",next);
  revoke(first.token);
  assert.equal(activeSession(first.token),false);
  assert.equal(activeSession(second.token),true);
  database().exec("UPDATE sessions SET expires=0");
  assert.equal(activeSession(second.token),false);
  const current = await authenticate("writer",next);
  await setPassword(password,true);
  assert.equal(activeSession(current.token),false);
  assert.equal(activeSession((await authenticate("admin",password)).token,true),true);
  for (let i=0;i<5;i++) assert.ok((await authenticate("other",password)).error);
  assert.match((await authenticate("admin",password)).error,/一分钟/);
});

const sample = {headline:"Author",intro:"Initial",sections:[]};
const draft = {...sample,intro:"Draft",sections:[{title:"Hidden",visible:false},{title:"Text",text:"Body"}]};

test("drafts are private, publishing is atomic and stale versions cannot overwrite either copy",()=>{
  assert.deepEqual(edition("about",sample).draft,sample);
  const saved = commit("about",0,draft,false);
  assert.equal(published("about"),undefined);
  assert.deepEqual(edition("about",sample).draft,draft);
  assert.deepEqual(edition("about",sample).published,sample);
  assert.throws(()=>commit("about",0,sample,true),/其他窗口/);
  assert.throws(()=>commit("about",saved.revision,{...draft,intro:""},true));
  const live = commit("about",saved.revision,draft,true);
  assert.throws(()=>commit("about",saved.revision,sample,false),/其他窗口/);
  commit("about",live.revision,sample,false);
  assert.deepEqual(publicProfile(published("about")).sections,[draft.sections[1]]);
  const read = execFileSync(process.execPath,["--experimental-strip-types","--input-type=module","-e",
    'import {edition} from "./src/services/documentsService.ts"; console.log(JSON.stringify(edition("about",null)))'],
    {encoding:"utf8"});
  const state = JSON.parse(read);
  assert.deepEqual(state.draft,sample);
  assert.deepEqual(state.published,draft);
});

test("footer has its own version and preserves valid settings while hidden",()=>{
  const value = {...footerConfig({brand:"My Journal"}),enabled:false};
  assert.throws(()=>commit("footer",0,{...value,links:[{label:"Bad",href:"javascript:void(0)"}]},true));
  commit("footer",0,value,true);
  assert.equal(footerConfig(published("footer")),null);
  assert.equal(edition("footer",null).draft.brand,"My Journal");
  commit("footer",1,{...value,enabled:true},false);
  assert.equal(footerConfig(published("footer")),null);
});
