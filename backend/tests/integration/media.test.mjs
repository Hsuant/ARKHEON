import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { database, transaction } from "../../src/storage/database.ts";
import { storeImage, manageMedia, manageCategory, queryMedia, readImage } from "../../src/services/mediaService.ts";
import { articleImages } from "../../src/domain/markdown.ts";
import { replaceMediaRefs } from "../../src/storage/mediaRefs.ts";
import { savePost, readDraft, localArticle } from "../../src/services/articlesService.ts";
import { commit, published } from "../../src/services/documentsService.ts";
import { mediaUrl, uploadLimit } from "../../src/contracts/media.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-media-"));
process.env.ARKHEON_DATA_DIR=dir;
process.env.ARKHEON_MEDIA_STORAGE="local";
delete process.env.ARKHEON_MEDIA_DIR;
after(()=>{
  database().close();
  rmSync(dir,{recursive:true});
});

const input = (background,width=40)=>sharp({create:{width,height:30,channels:3,background}}).png().toBuffer();
const list = (params={})=>queryMedia(new URLSearchParams(params));
const upload = async color=>(await storeImage(await input(color),color+".png","插图")).id;
const article = {id:"diagram",title:"图版",author:"",category:"",topic:"网络",date:"2026-12-18",
  summary:"",tags:"",markdown:"正文",cover:""};

test("upload checks decoded content, deduplicates, downsizes and strips metadata",async()=>{
  await assert.rejects(storeImage(Buffer.from("not an image"),"bad.png",""));
  await assert.rejects(storeImage(Buffer.alloc(uploadLimit+1),"big.jpg",""));
  await assert.rejects(storeImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"/>'),"fake.jpg",""));
  const bytes = await sharp(await input("black",3200)).withMetadata().jpeg().toBuffer();
  const first = await storeImage(bytes,"Sketch.jpg","草图");
  const second = await storeImage(bytes,"duplicate.jpg","其他");
  assert.ok(second.duplicate);
  assert.equal(first.id,second.id);
  assert.equal(list().total,1);
  assert.equal(readdirSync(join(dir,"media")).length,2);
  assert.equal(database().prepare("SELECT length(image)+length(thumb) AS bytes FROM media").get().bytes,0);
  assert.equal((await readImage(first.id,false)).status,404);
  for (const thumb of [false,true]) {
    const res = await readImage(first.id,thumb,true);
    const info = await sharp(await res.arrayBuffer()).metadata();
    assert.equal(info.width,thumb ? 480 : 2400);
    assert.equal(info.format,"webp");
    assert.equal(info.exif,undefined);
  }
  assert.equal(list({category:"草图",q:"SKETCH"}).count,1);
});

test("batch edits and search apply to metadata only, references protect entire delete batch",async()=>{
  const id = await upload("red"), other = await upload("blue");
  await manageMedia({ids:[id,other],category:"封面"},false);
  assert.equal(list({category:"封面",usage:"unused"}).count,2);
  await manageMedia({ids:[id],category:"封面",name:"新图",alt:"图版[1]"},false);
  const item = list({q:"图版"}).items[0];
  assert.equal(item.name,"新图");
  const md = "![图版]("+mediaUrl(item.id)+")";
  assert.equal(articleImages("",["`"+md+"`"]).length,1);
  savePost({...article,cover:mediaUrl(id),markdown:md+"\n\n"+md},0,"draft");
  assert.equal(list({usage:"draft"}).items[0].refs.length,2);
  assert.equal((await readImage(id,true)).status,404);
  await assert.rejects(manageMedia({ids:[other,id]},true),/引用/);
  assert.equal((await readImage(other,true,true)).status,200);
  await manageMedia({ids:[other]},true);
  for (const suffix of [".webp",".thumb.webp"]) assert.ok(!existsSync(join(dir,"media",other+suffix)));
  assert.equal((await readImage(other,true,true)).status,404);
  assert.throws(()=>savePost({...article,cover:mediaUrl(other)},1,"publish"),/已删除/);
  assert.equal(readDraft(article.id).revision,1);
  assert.equal(localArticle(article.id),null);
  assert.equal(list({usage:"draft"}).items[0].refs.length,2);
});

test("custom categories survive emptying and protect occupied and default groups",async()=>{
  manageCategory("  摄影  ",false);
  assert.ok(list().categories.includes("摄影"));
  for (const invalid of ["摄影","未分类"," ","a".repeat(41),"x\ny",null])
    assert.throws(()=>manageCategory(invalid,false));
  const id = await upload("purple");
  await manageMedia({ids:[id],category:"摄影"},false);
  assert.throws(()=>manageCategory("摄影",true),/空分类/);
  await manageMedia({ids:[id],category:""},false);
  assert.ok(list().categories.includes("摄影"));
  manageCategory("摄影",true);
  assert.ok(!list().categories.includes("摄影"));
  assert.throws(()=>manageCategory("未分类",true));
});

test("draft replacement, publication, withdrawal and shared avatar control access independently",async()=>{
  const a = await upload("green"), b = await upload("yellow");
  const first = {...article,id:"sky",cover:mediaUrl(a)};
  const next = {...first,cover:"",markdown:"![sky]("+mediaUrl(b)+")"};
  savePost(first,0,"publish");
  savePost(next,1,"draft");
  assert.equal((await readImage(a,false)).status,200);
  assert.equal((await readImage(b,false)).status,404);
  await assert.rejects(manageMedia({ids:[a]},true),/引用/);
  savePost(next,2,"publish");
  assert.equal((await readImage(a,false)).status,404);
  assert.equal((await readImage(b,true)).status,200);
  const profile = {headline:"Author",intro:"Intro",sections:[],avatar:mediaUrl(b)};
  commit("about",0,profile,true);
  savePost(next,3,"withdraw");
  assert.equal((await readImage(b,false)).status,200);
  assert.equal(published("about").avatar,mediaUrl(b));
  commit("about",1,{...profile,avatar:""},false);
  assert.equal((await readImage(b,false)).status,200);
  commit("about",2,{...profile,avatar:""},true);
  assert.equal((await readImage(b,false)).status,404);
  await assert.rejects(manageMedia({ids:[b]},true),/引用/);
  savePost({...next,markdown:"正文"},4,"draft");
  await manageMedia({ids:[a,b]},true);
  assert.throws(()=>commit("about",3,profile,true),/已删除/);
  assert.equal(published("about").avatar,"");
});

test("theme and plugin resources share the same publication and removal rules",async()=>{
  const id = await upload("pink");
  for (const owner of ["theme","plugin"]) {
    const source = {owner,ownerId:"sample",version:"published",title:"Example"};
    transaction(()=>replaceMediaRefs(source,[{slot:"背景",url:mediaUrl(id)}]));
    assert.equal((await readImage(id,false)).status,200);
    await assert.rejects(manageMedia({ids:[id]},true));
    transaction(()=>replaceMediaRefs(source,[]));
    assert.equal((await readImage(id,false)).status,404);
  }
});
