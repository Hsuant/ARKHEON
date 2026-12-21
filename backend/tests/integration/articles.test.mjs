import test, { after } from "node:test";
import { writeFixtures } from "../fixtures/articles.mjs";
import assert from "node:assert/strict";
import sharp from "sharp";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "../../src/storage/database.ts";
import { historicalDraft, postHistory, localArticle, localCatalog, localIssue, postPage, publishedCover, readDraft, savePost } from "../../src/services/articlesService.ts";
import { compileArticle, fromArticle, tagList, validImage } from "../../src/domain/manuscript.ts";
import { parseMarkdown } from "../../src/domain/markdown.ts";
import { matchArticle } from "../../src/domain/match.ts";
import { commit } from "../../src/services/documentsService.ts";
import { loadPublicArticle } from "../../src/sources/source.ts";

const folder = mkdtempSync(join(tmpdir(),"arkheon-posts-"));
process.env.ARKHEON_DATA_DIR=folder;
writeFixtures(folder);
after(()=>{
  database().close();
  rmSync(folder,{recursive:true});
});

const data = {id:"night",title:"夜航",date:"2026-12-18",topic:"观测",category:"天文",tags:"星空, 星系，星空",
  author:"作者",summary:"",cover:"",markdown:"## 星图\n\n**第一**段。\n\n## 实地 {#sky}\n\n- 猎户星云\n- 星团\n\n> [!note] 观测点"};

test("article identifiers survive edits and strategy changes, copies receive new identifiers",async()=>{
  const input = {...data,id:"identity"};
  const configure = (revision,idMethod,publish=true)=>commit("settings",revision,{domain:"blog.example",idMethod},publish);
  assert.throws(()=>configure(0,"unknown"),/ID/);
  configure(0,"sequence",false);
  const uuid = savePost(input,0,"draft").item.articleId;
  assert.match(uuid,/^[a-f0-9-]{36}$/);
  configure(1,"sequence");
  assert.equal(savePost(input,1,"publish").item.articleId,uuid);
  assert.equal(localArticle(input.id).articleId,uuid);
  assert.equal((await loadPublicArticle(uuid)).id,input.id);
  assert.throws(()=>savePost({...input,id:uuid},0,"publish"),/重复/);
  savePost(input,2,"withdraw");
  assert.equal(await loadPublicArticle(uuid),null);
  assert.equal(readDraft(input.id).articleId,uuid);
  const first = savePost({...input,id:"copy-a"},0,"draft").item.articleId;
  const second = savePost({...input,id:"copy-b"},0,"draft").item.articleId;
  assert.equal(Number(second),Number(first)+1);
  configure(2,"sha256");
  const digest = savePost({...input,id:"copy-c"},0,"publish").item.articleId;
  assert.match(digest,/^[a-f0-9]{64}$/);
  assert.equal(postPage(new URLSearchParams({q:digest})).items[0].id,"copy-c");
  assert.equal(readDraft("copy-b").articleId,second);
  // Future sequential IDs skip numbers already reserved by a legacy URL.
  const n = database().prepare("SELECT max(seq)+2 AS n FROM post_index").get().n;
  savePost({...data,id:String(n)},0,"publish");
  configure(3,"sequence");
  const slug = "new-numeric";
  const key = savePost({...data,id:slug},0,"publish").item.articleId;
  assert.equal(Number(key),n+1);
  assert.equal((await loadPublicArticle(key)).id,slug);
  assert.equal((await loadPublicArticle(String(n))).id,String(n));
  configure(4,"uuid");
});

test("history is bounded, keeps the full outgoing snapshot and never publishes a restore",()=>{
  const draft = {...data,id:"versioned"};
  savePost(draft,0,"publish");
  savePost({...draft,title:"修改"},1,"draft");
  assert.deepEqual(historicalDraft(draft.id,1),draft);
  assert.equal(postHistory(draft.id)[0].published,true);
  assert.ok(!("markdown" in postHistory(draft.id)[0]));
  assert.throws(()=>savePost(draft,1,"draft"));
  assert.equal(postHistory(draft.id).length,1);
  savePost(historicalDraft(draft.id,1),2,"draft");
  assert.equal(readDraft(draft.id).revision,3);
  assert.equal(historicalDraft(draft.id,2).title,"修改");
  for (let i=3;i<25;i++) savePost({...draft,title:String(i)},i,"draft");
  assert.equal(localArticle(draft.id).title,data.title);
  assert.equal(postHistory(draft.id).length,20);
  assert.equal(postHistory(draft.id)[0].revision,24);
  assert.equal(historicalDraft(draft.id,4),null);
  savePost(draft,25,"withdraw");
});

test("Markdown extracts searchable text, stable anchors, notes and ignores fenced headings",()=>{
  const article = compileArticle(data,"");
  assert.deepEqual(article.tags,["星空","星系"]);
  assert.equal(article.summary,"第一段。");
  assert.equal(article.chapters[1].note,"观测点");
  assert.equal(matchArticle(article,["星系","猎户星云"]).chapterId,"sky");
  assert.equal(matchArticle(article,["观测点"]).chapterId,"sky");
  assert.equal(matchArticle(article,["**"]),null);
  const parts = parseMarkdown("前言\n\n## Test\n\n```md\n## Code\n```\n\n## Test\n\n正文");
  assert.deepEqual(parts.map(c=>c.id),["body","test","test-2"]);
  assert.deepEqual(tagList("  A、A, B，  "),["A","B"]);
});

test("unpublished work accepts missing fields, but publishing validates the complete document",()=>{
  const draft = {...data,id:"unfinished",title:"",markdown:""};
  savePost(draft,0,"draft");
  assert.equal(localArticle(draft.id),null);
  assert.throws(()=>savePost(draft,1,"publish"),/标题/);
  assert.throws(()=>savePost({...data,date:"2026-02-30"},0,"publish"),/日期/);
  assert.throws(()=>savePost({...data,markdown:"## 空章节"},0,"publish"),/正文/);
  assert.throws(()=>savePost({...data,id:"../../admin"},0,"draft"),/网址标识/);
  for (const cover of ["javascript:alert(1)","//bad.test","data:text/html,x","mailto:a@b"]) {
    assert.equal(validImage(cover),false);
    assert.throws(()=>savePost({...data,cover},0,"draft"));
  }
  assert.equal(readDraft(draft.id).revision,1);
});

test("drafts, covers and unpublished revisions stay out of all public projections",async()=>{
  const bytes = await sharp({create:{width:4,height:4,channels:3,background:"red"}}).webp().toBuffer();
  const withImage = {...data,cover:"data:image/webp;base64,"+bytes.toString("base64")};
  savePost(withImage,0,"draft");
  assert.equal(localArticle(data.id),null);
  assert.ok(!publishedCover(data.id));
  assert.ok(!localCatalog().some(a=>a.id===data.id));
  assert.throws(()=>savePost(withImage,0,"publish"),/网址已使用/);
  savePost(withImage,1,"publish");
  assert.equal(localIssue().articles[0].id,data.id);
  assert.equal(localArticle(data.id).cover,"/api/covers/night?v=2");
  assert.deepEqual(Buffer.from(publishedCover(data.id)),bytes);
  const entry = localCatalog().find(a=>a.id===data.id);
  assert.ok(entry && !("chapters" in entry));
  savePost({...data,title:"新版"},2,"draft");
  assert.equal(localArticle(data.id).title,data.title);
  assert.deepEqual(Buffer.from(publishedCover(data.id)),bytes);
  assert.equal(readDraft(data.id).data.title,"新版");
  assert.ok(postPage(new URLSearchParams()).items.find(a=>a.id===data.id).changed);
  assert.throws(()=>savePost(data,2,"publish"),/版本/);
  savePost(data,3,"withdraw");
  assert.ok(!publishedCover(data.id));
  assert.equal(localArticle(data.id),null);
  assert.ok(!localIssue().articles.some(a=>a.id===data.id));
  savePost(data,4,"publish");
  assert.equal(localCatalog().filter(a=>a.id===data.id).length,1);
});

test("built-in issue and backlist posts retain their links and notes through editing and withdrawal",()=>{
  for (const id of ["attention","causal-mask"]) {
    const original = localArticle(id);
    assert.ok(original.articleId);
    assert.equal(readDraft(id).articleId,original.articleId);
    const input = {...fromArticle(original),title:"新标题"};
    assert.throws(()=>savePost(input,0,"publish"));
    savePost(input,1,"draft");
    assert.deepEqual(localArticle(id),original);
    savePost(input,2,"publish");
    assert.equal(localArticle(id).articleId,original.articleId);
    assert.equal(localIssue().articles[0].id,id);
    assert.deepEqual(localArticle(id).chapters.map(({markdown,...rest})=>rest),original.chapters);
    savePost(input,3,"withdraw");
    assert.equal(localArticle(id),null);
    assert.ok(!localCatalog().some(a=>a.id===id));
    assert.ok(!localIssue().articles.some(a=>a.id===id));
  }
});
