import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { database } from "../../src/storage/database.ts";
import { localArticle, localIssue, localCatalog, postPage, externalArticles } from "../../src/services/articlesService.ts";
import { writePost } from "../../src/http/posts.ts";
import { compileArticle } from "../../src/domain/manuscript.ts";
import { route } from "../../src/http/router.ts";
import { searchSite, localSearch } from "../../src/sources/search.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-pages-"));
for (const key of Object.keys(process.env)) if (key.startsWith("ARKHEON_")) delete process.env[key];
process.env.ARKHEON_DATA_DIR=dir;
after(()=>{ database().close(); rmSync(dir,{recursive:true}); });

const article = {id:"sample",date:"2026-01-01",title:"旧版本",author:"作者",category:"天文",topic:"远行",
  tags:"银河,宇宙",summary:"观测",cover:"",markdown:'## 小节 {#sky}\n\n猎户星云 RoPe a"bc\n\n> [!note] 望远镜'};
const query = text=>new URLSearchParams(text);
const get = async path=>(await route(new Request("http://local/api/site/"+path))).json();

test("existing posts are indexed on upgrade and readers observe other processes' commits",async()=>{
  const db = new DatabaseSync(join(dir,"site.sqlite"));
  db.exec("CREATE TABLE posts(id TEXT PRIMARY KEY,revision INTEGER,savedAt INTEGER,draft TEXT,live TEXT,publishedAt INTEGER,changed INTEGER,cover BLOB)");
  db.prepare("INSERT INTO posts VALUES (?,1,1,?,?,1,0,NULL)").run(article.id,JSON.stringify(article),JSON.stringify(compileArticle(article,"")));
  db.close();
  for (const q of ["猎","星云","猎户星云","望远镜","ROPE 宇宙","a\"bc"]) {
    const result = await searchSite(q);
    assert.equal(result.total,1,q);
    assert.equal(result.hits[0].id,article.id);
  }
  assert.equal((await localSearch("望远镜"))[0].chapterId,"sky");
  assert.equal(localArticle(article.id).title,"旧版本");
  const originalId = localArticle(article.id).articleId;
  assert.ok(originalId);
  assert.equal(await get("article?id="+article.id),null);
  assert.equal((await route(new Request("http://local/api/articles/"+article.id))).status,404);
  assert.equal((await route(new Request("http://local/api/articles/"+originalId))).status,200);
  assert.equal(localIssue().articles[0].title,"旧版本");
  const child = spawnSync(process.execPath,["--input-type=module","-e",`
    import {savePost} from "${new URL("../../src/services/articlesService.ts",import.meta.url)}";
    savePost(${JSON.stringify({...article,title:"跨进程发布"})},1,"publish");
  `],{encoding:"utf8"});
  assert.equal(child.status,0,child.stderr);
  assert.equal(localArticle(article.id).title,"跨进程发布");
  assert.equal(localArticle(article.id).articleId,originalId);
  assert.equal(localIssue().articles[0].title,"跨进程发布");
  assert.equal((await searchSite("跨进程")).total,1);
});

test("drafts, failed transactions and withdrawal preserve index and cache semantics",async()=>{
  const data = {...article,id:"editing",title:"实时缓存验证"};
  const result = writePost(data,0,"publish");
  assert.equal(result.item.id,data.id);
  assert.ok(!("items" in result || "markdown" in result.item));
  assert.equal((await searchSite(data.title)).total,1);
  assert.ok(localCatalog().some(a=>a.id===data.id));
  assert.equal(localIssue().articles[0].id,data.id);
  writePost({...data,title:"尚未公开"},1,"draft");
  assert.equal((await searchSite("尚未公开")).total,0);
  assert.equal(localArticle(data.id).title,data.title);
  assert.throws(()=>writePost(data,1,"withdraw"));
  assert.throws(()=>writePost({...data,title:"索引回滚",cover:"/api/media/"+crypto.randomUUID()},2,"publish"),/已删除/);
  assert.equal((await searchSite("索引回滚")).total,0);
  assert.equal(localArticle(data.id).title,data.title);
  assert.equal((await searchSite(data.title)).total,1);
  writePost(data,2,"withdraw");
  assert.equal((await searchSite(data.title)).total,0);
  assert.equal(localArticle(data.id),null);
  assert.ok(!localCatalog().some(a=>a.id===data.id));
  assert.ok(!localIssue().articles.some(a=>a.id===data.id));
});

test("catalog, search and editor paginate after filtering and preserve global facets",async()=>{
  for (let i=0;i<29;i++) writePost({...article,id:"page"+i,title:"分页测试"+i,tags:"甲,乙",category:"分页"},0,"publish");
  const first = await get("catalog?view=topics&tag=乙&tag=甲");
  const next = await get("catalog?view=topics&tag=乙&tag=甲&page=999");
  assert.equal(first.sizes["远行"],29);
  assert.equal(first.items.length,24);
  assert.deepEqual((await get("sitemap")).sort(),localCatalog().map(a=>a.articleId).sort());
  for (const a of first.items) assert.equal((await get("article?id="+a.articleId)).id,a.id);
  assert.equal(next.items.length,5);
  assert.equal(new Set([...first.items,...next.items].map(a=>a.id)).size,29);
  const search = await get("search?q=分页测试&page=2&category=分页");
  assert.equal(search.total,29);
  assert.equal(search.hits.length,5);
  assert.ok(!("catalog" in search));
  assert.equal((await get("search?tag=甲&page=2")).hits.length,5);
  assert.equal(postPage(query("q=PAGE&category=分页")).total,0);
  const page = postPage(query("q=分页测试&category=分页&state=2&page=2"));
  assert.equal(page.total,29);
  assert.equal(page.items.length,5);
  assert.ok(page.options.tags.includes("银河"));
  assert.ok(page.counts[0]>page.total);
  const all = postPage(query(""));
  const tail = postPage(query("page=2"));
  assert.equal(new Set([...all.items,...tail.items].map(a=>a.id)).size,all.total);
});

test("RSS selects the 20 newest public summaries by article date",async()=>{
  for (let day=21;day>=1;day--) {
    writePost({...article,id:"rss"+day,date:"2026-02-"+String(day).padStart(2,"0")},0,"publish");
  }
  writePost({...article,id:"rss21",title:"未发布的修改"},1,"draft");
  const items = await get("rss");
  assert.deepEqual(items.map(a=>a.id),Array.from({length:20},(_,i)=>"rss"+(21-i)));
  assert.equal(items[0].title,article.title);
  assert.ok(!("chapters" in items[0]));
});

test("out-of-range queries return JSON errors and reader preferences remain private",async()=>{
  for (const path of ["search","site/search"]) {
    const bad = await route(new Request("http://local/api/"+path+"?q="+"a".repeat(513)));
    assert.equal(bad.status,400);
    assert.ok((await bad.json()).error);
  }
  const request = new Request("http://local/api/site/layout",{headers:{
    cookie:"arkheon-appearance="+encodeURIComponent(JSON.stringify({theme:"sage"})),
  }});
  const view = await route(request);
  assert.equal((await view.json()).saved.theme,"sage");
  assert.deepEqual((await get("layout")).saved,{});
});

test("external search alone allows local edits and ignores withdrawn IDs",async()=>{
  const oldFetch = globalThis.fetch;
  process.env.ARKHEON_SEARCH_URL = "https://search.example";
  try {
    const data = {...article,id:"remote"};
    assert.equal(externalArticles(),false);
    writePost(data,0,"publish");
    globalThis.fetch = async()=>Response.json({articles:[{...localArticle(article.id),id:data.id,excerpt:"远端"}]});
    assert.equal((await searchSite("星云")).hits[0].excerpt,"远端");
    writePost(data,1,"withdraw");
    assert.equal((await searchSite("星云")).total,0);
  } finally {
    globalThis.fetch = oldFetch;
    delete process.env.ARKHEON_SEARCH_URL;
  }
});
