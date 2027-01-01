import test,{ after, beforeEach } from "node:test";
import { writeFixtures } from "../fixtures/articles.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database, transaction } from "../../src/storage/database.ts";
import { recordView, trafficReport, dayMs, dayOf } from "../../src/stats/traffic.ts";
import { POST } from "../../src/http/traffic.ts";
import { dashboard } from "../../src/stats/dashboard.ts";
import { hashedArticleId } from "../../src/domain/articleId.ts";
import { logActivity } from "../../src/storage/activity.ts";
import { isPublished, savePost } from "../../src/services/articlesService.ts";
import { commit } from "../../src/services/documentsService.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-stats-"));
process.env.ARKHEON_DATA_DIR = dir;
writeFixtures(dir);
const db = database();
beforeEach(()=>db.exec("DELETE FROM traffic; DELETE FROM visit_keys; DELETE FROM activity"));
after(()=>{
  db.close();
  rmSync(dir,{recursive:true});
});

const now = Date.parse("2026-01-01T16:00:00Z");
const view = {path:"/",source:"direct",session:"a".repeat(32)};
const read = {...view,path:"/articles/attention",source:"internal"};

test("only visits using the public article ID contribute to rankings",async()=>{
  const id = hashedArticleId("attention");
  for (const key of [id,"attention"]) {
    await POST(new Request("http://local/api/traffic",{method:"POST",headers:{"content-type":"application/json"},
      body:JSON.stringify({...read,path:"/articles/"+key,session:key[0].repeat(32)})}));
  }
  const {ranking} = await dashboard(7);
  assert.equal(ranking.length,1);
  assert.equal(ranking[0].id,id);
  assert.equal(ranking[0].views,1);
});

test("only public paths, published articles and predefined sources are counted",()=>{
  for (const path of ["/admin","/admin/themes/preview","/search?q=secret","/articles/missing","/articles/../about"])
    assert.equal(recordView({...view,path},isPublished,now),false);
  for (const invalid of [null,{},false,{...view,source:"https://external.example"},{...view,session:"invalid"}])
    assert.equal(recordView(invalid,isPublished,now),false);
  assert.equal(db.prepare("SELECT count(*) AS n FROM visit_keys").get().n,0);
  assert.equal(trafficReport(90,new Map(),now).series.length,90);
});

test("Beijing midnight resets tab sessions, repeated events are suppressed and days are zero-filled",()=>{
  assert.equal(dayOf(now-1),"2026-01-01");
  assert.equal(dayOf(now),"2026-01-02");
  assert.ok(recordView(view,isPublished,now-7*dayMs));
  assert.ok(recordView(view,isPublished,now-1));
  assert.ok(recordView(view,isPublished,now));
  assert.equal(recordView(view,isPublished,now+1999),false);
  assert.ok(recordView(read,isPublished,now+2000));
  assert.ok(recordView(read,isPublished,now+4000));
  assert.ok(recordView({...view,source:"search",session:"b".repeat(32)},isPublished,now+5000));
  const report = trafficReport(7,new Map([["attention","Attention"]]),now+5000);
  assert.equal(report.previous,1);
  assert.equal(report.series.length,7);
  assert.equal(report.series[0].views,0);
  assert.equal(report.series.at(-2).sessions,1);
  assert.deepEqual(report.series.at(-1),{day:"2026-01-02",views:4,reads:2,sessions:2});
  assert.deepEqual(report.ranking,[{id:"attention",title:"Attention",views:2}]);
  assert.deepEqual(report.sources.map(x=>[x.source,x.views]),[["direct",2],["internal",2],["search",1]]);
  assert.deepEqual(trafficReport(7,new Map(),now).ranking,[]);
  assert.ok(db.prepare("SELECT digest FROM visit_keys").all().every(r=>r.digest.length===64 && !r.digest.includes(view.session)));
});

test("new visits expire old daily aggregates and visit tokens",()=>{
  for (const ago of [180,179,0]) recordView(view,isPublished,now-ago*dayMs);
  assert.equal(db.prepare("SELECT count(*) AS n FROM visit_keys").get().n,1);
  assert.equal(db.prepare("SELECT count(*) AS n FROM traffic").get().n,2);
  db.exec("UPDATE visit_keys SET hits=1000");
  assert.equal(recordView(read,isPublished,now+60000),false);
});

test("draft, publish and withdrawal obey visibility and commit activity atomically",()=>{
  const post = {id:"memo",title:"Memo",summary:"",author:"",date:"2026-01-01",category:"Notes",
    topic:"",tags:"",markdown:"Test",cover:""};
  const hit = ()=>recordView({...read,path:"/articles/memo"},isPublished,now);
  savePost(post,0,"draft");
  assert.equal(hit(),false);
  savePost(post,1,"publish");
  assert.ok(hit());
  savePost(post,2,"withdraw");
  assert.equal(isPublished("memo"),false);
  assert.throws(()=>savePost(post,2,"draft"));
  commit("footer",0,{enabled:false},true);
  assert.throws(()=>transaction(()=>{logActivity("media","fail","");throw Error("rollback");}));
  assert.deepEqual(db.prepare("SELECT action FROM activity ORDER BY id").all().map(r=>r.action),
    ["保存稿件","发布文章","撤回文章","发布配置"]);
  transaction(()=>{for (let i=0;i<105;i++) logActivity("media","上传图片",String(i));});
  assert.equal(db.prepare("SELECT count(*) AS n FROM activity").get().n,100);
});
