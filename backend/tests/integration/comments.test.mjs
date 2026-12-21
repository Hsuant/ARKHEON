import test,{ after, before } from "node:test";
import { writeFixtures } from "../fixtures/articles.mjs";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { apiServer } from "../../src/http/apiServer.ts";
import { database } from "../../src/storage/database.ts";
import { authenticate, setPassword } from "../../src/services/authService.ts";
import { localCatalog, readDraft, savePost } from "../../src/services/articlesService.ts";
import { initialPlugins, install } from "../../src/domain/plugins.ts";
import { commit } from "../../src/services/documentsService.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-comments-"));
process.env.ARKHEON_DATA_DIR = dir;
writeFixtures(dir);
const origin = "https://journal.example";
const server = apiServer(origin);
let base;
before(async()=>{
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  base = "http://127.0.0.1:"+server.address().port;
});
after(()=>{
  server.close();
  database().close();
  rmSync(dir,{recursive:true});
});

test("SQLite enforces reply targets and pinning even outside the HTTP layer",()=>{
  const db = database();
  db.exec("SAVEPOINT comment_constraints");
  try {
    const add = db.prepare(`INSERT INTO comments(article,title,parent,name,text,createdAt,status)
      VALUES(?,'文章',?,'访客','内容',0,?)`);
    const root = add.run("a",null,"pending").lastInsertRowid;
    const pin = db.prepare("UPDATE comments SET pinned=1 WHERE id=?");
    assert.throws(()=>pin.run(root),/invalid comment pin/);
    assert.throws(()=>add.run("a",root,"pending"),/invalid comment parent/);
    db.prepare("UPDATE comments SET status='approved' WHERE id=?").run(root);
    pin.run(root);
    assert.throws(()=>add.run("b",root,"pending"),/invalid comment parent/);
    const child = add.run("a",root,"approved").lastInsertRowid;
    assert.throws(()=>db.prepare("UPDATE comments SET ownerReplyTo=? WHERE id=?").run(root,child),/immutable comment identity/);
    assert.throws(()=>db.prepare("UPDATE comments SET name='ARKHEON' WHERE id=?").run(child),/immutable comment identity/);
    assert.throws(()=>add.run("a",child,"pending"),/invalid comment parent/);
    assert.throws(()=>pin.run(child),/invalid comment pin/);
    assert.throws(()=>db.prepare("UPDATE comments SET article='b' WHERE id=?").run(child),/immutable comment target/);
    db.prepare("DELETE FROM comments WHERE id=?").run(root);
    assert.equal(db.prepare("SELECT id FROM comments WHERE id=?").get(child),undefined);
  } finally {
    db.exec("ROLLBACK TO comment_constraints; RELEASE comment_constraints");
  }
});

test("enabled discussions publish safe text immediately and protect all management actions",async()=>{
  const password = randomBytes(24).toString("hex");
  await setPassword(password);
  const {token} = await authenticate("admin",password);
  const headers = {origin,"content-type":"application/json"};
  const admin = {...headers,cookie:"arkheon-session="+token};
  const [a,b] = localCatalog();
  const path = base+"/api/comments?article=";
  const url = path+a.articleId;
  const queue = base+"/admin/api/comments";
  const post = (data,target=url,h=headers)=>fetch(target,{method:"POST",headers:h,body:JSON.stringify(data)});
  const get = async(target=url,h={})=>(await fetch(target,{headers:h})).json();
  const input = {name:"读者",text:"读完了，3 < 5 👍🏽 👩‍💻"};
  const plugins = {...initialPlugins,comments:install()};
  const inNavigation = async()=> (await get(base+"/admin/api/session",admin)).commentsEnabled;
  assert.equal(await inNavigation(),false);
  assert.equal((await fetch(url)).status,404);
  assert.equal((await fetch(queue,{headers:admin})).status,404);
  assert.equal((await post({},queue,admin)).status,404);
  commit("plugins",0,plugins,false);
  assert.equal(await inNavigation(),false);
  assert.equal((await post(input)).status,404);
  commit("plugins",1,plugins,true);
  assert.equal(await inNavigation(),true);
  assert.equal((await fetch(queue)).status,401);
  assert.equal((await post({},queue)).status,401);
  assert.equal((await post(input,url,{...headers,origin:"https://evil.example"})).status,403);
  assert.equal((await post(input,url,{origin})).status,415);
  assert.equal((await post({...input,text:"A".repeat(8200)})).status,413);
  assert.equal((await post(input,path+"missing")).status,404);
  const filter = {action:"saveFilter",revision:0,words:"测试推广\nScam\nＳＣＡＭ"};
  assert.deepEqual((await get(queue,admin)).filter,{revision:0,words:""});
  assert.equal((await post(filter,queue)).status,401);
  assert.equal((await post(filter,queue,{...admin,origin:"https://evil.example"})).status,403);
  assert.equal((await post(filter)).status,422);
  for (const patch of [{revision:-1},{revision:"0"},{id:1},{words:["spam"]},{words:"投"},{words:"异常\u200b词"}])
    assert.equal((await post({...filter,...patch},queue,admin)).status,422);
  const settings = {revision:1,words:"测试推广\nScam"};
  assert.deepEqual(await (await post(filter,queue,admin)).json(),settings);
  assert.equal((await post({...filter,words:""},queue,admin)).status,409);
  assert.deepEqual((await get(queue,admin)).filter,settings);
  for (const patch of [{name:"测试推广号"},{text:"测·试 推广"},{text:"ＳＣＡＭ!"},{text:"加微信 abc12345，刷单返利"}]) {
    const refusal = await post({...input,...patch});
    assert.equal(refusal.status,422);
    assert.doesNotMatch(await refusal.text(),/测试推广|scam|abc12345/i);
  }
  assert.deepEqual((await get(queue,admin)).counts,{approved:0,hidden:0,pending:0});
  assert.equal((await get()).filter,undefined);
  assert.doesNotMatch(JSON.stringify(await get(base+"/api/site/layout")),/测试推广|Scam/);
  for (const patch of [{name:"管理员"},{name:"A".repeat(21)},{text:" \u200b "},{text:42},
    {text:"<script>alert(1)</script>"},{text:"＜img src=x＞"},{text:"[点我](https://example.com)"},
    {text:"\u200d"},{text:"\ufe0f"},{text:"误导\u202e名称"},{text:"👋\u200b"},{name:"www.example.com"},
    {text:"a".repeat(1001)},{parent:-1},{status:"approved"},{pinned:1}])
    assert.equal((await post({...input,...patch})).status,422);
  const sent = await post(input);
  assert.equal(sent.status,201);
  assert.equal((await sent.json()).status,"approved");
  assert.equal((await post(input)).status,409);
  assert.equal((await get()).total,1);
  const first = (await get(queue,admin)).items[0];
  assert.equal(first.status,"approved");
  const moderate = (row,action)=>post({id:row.id,revision:row.revision,action},queue,admin);
  const reply = {name:"乙",text:"回复",parent:first.id};
  const owner = (row,text,action="reply",h=admin)=>post({id:row.id,revision:row.revision,action,text},queue,h);
  assert.equal((await post({...reply,text:"Scam"})).status,422);
  assert.equal((await owner(first,"回复测试推广")).status,422);
  assert.deepEqual((await get(queue,admin)).items,[first]);
  assert.equal((await owner(first,"你好","reply",headers)).status,401);
  assert.equal((await owner(first,"你好","reply",{...admin,origin:"https://evil.example"})).status,403);
  for (const patch of [{name:"博 主 ✓"},{name:"【博主】本人"},{name:"ＡＲＫＨＥＯＮ官方"},{name:"博·主"},
    {name:"博\u200b主"},{ownerReplyTo:first.id},{isOwner:true},{role:"admin"},{action:"reply"}])
    assert.equal((await post({...reply,...patch},url,admin)).status,422);
  const live = (await get()).items[0];
  assert.equal(live.text,input.text);
  assert.equal(live.status,undefined);
  assert.equal((await post(reply,path+b.articleId)).status,409);
  assert.equal((await post(reply)).status,201);
  assert.equal((await get()).total,2);
  const second = (await get(queue,admin)).items[0];
  assert.equal(second.status,"approved");
  assert.equal((await get()).items[0].replies[0].text,reply.text);
  assert.equal((await post({...reply,parent:second.id})).status,409);
  const approved = async()=> (await get(queue+"?status=approved",admin)).items.find(c=>c.id===first.id);
  assert.equal((await moderate(await approved(),"pin")).status,200);
  assert.equal((await moderate(first,"hide")).status,409);
  assert.equal((await get()).items[0].pinned,1);
  assert.equal((await moderate(await approved(),"hide")).status,200);
  assert.equal((await get()).total,0);
  assert.equal((await fetch(url+"&parent="+first.id)).status,404);
  const hidden = (await get(queue+"?status=hidden",admin)).items[0];
  assert.equal((await moderate(hidden,"approve")).status,200);
  assert.equal((await get()).total,2);
  const reader = (await get(queue+"?status=approved",admin)).items.find(c=>c.id===second.id);
  assert.equal(reader.ownerReplyTo,null);
  assert.equal((await owner(reader,"  ")).status,422);
  assert.equal((await owner(reader,"x".repeat(1001))).status,422);
  assert.equal((await owner(reader,"谢谢补充")).status,201);
  assert.equal((await owner(reader,"重复发送")).status,409);
  const byOwner = (await get()).items[0].replies[1];
  assert.equal(byOwner.name,"ARKHEON");
  assert.equal(byOwner.ownerReplyTo,second.id);
  assert.equal(byOwner.replyToName,"乙");
  assert.equal(byOwner.parent,first.id);
  assert.equal((await get(url+"&parent="+first.id+"&after="+second.id))[0].ownerReplyTo,second.id);
  const recent = async()=> (await get(queue+"?status=approved",admin)).items;
  assert.equal((await owner((await recent())[0],"自我回复")).status,409);
  assert.equal((await moderate((await recent()).find(c=>c.id===second.id),"hide")).status,200);
  assert.equal((await get()).total,1);
  assert.deepEqual(await get(url+"&parent="+first.id),[]);
  const hiddenChild = (await get(queue+"?status=hidden",admin)).items[0];
  assert.equal((await owner(hiddenChild,"无法回复")).status,409);
  assert.equal((await moderate(hiddenChild,"approve")).status,200);
  assert.equal((await get()).total,3);
  assert.equal((await moderate((await recent()).find(c=>c.id===second.id),"delete")).status,200);
  assert.equal((await get()).total,1);
  assert.equal((await owner(await approved(),"谢谢阅读")).status,201);
  assert.equal((await get()).items[0].replies[0].ownerReplyTo,first.id);
  const saved = await approved();
  commit("plugins",2,initialPlugins,true);
  assert.equal(await inNavigation(),false);
  assert.equal((await owner(saved,"无法回复")).status,404);
  const clear = {...filter,revision:1,words:""};
  assert.equal((await post(clear,queue,admin)).status,404);
  assert.equal((await fetch(queue,{headers:admin})).status,404);
  assert.equal((await moderate(saved,"delete")).status,404);
  assert.equal((await fetch(url)).status,404);
  assert.equal((await post(reply)).status,404);
  commit("plugins",3,plugins,true);
  assert.deepEqual((await get(queue,admin)).filter,settings);
  assert.equal((await get()).total,2);
  assert.equal((await moderate(await approved(),"delete")).status,200);
  assert.equal((await get(queue,admin)).counts.approved,0);
  database().prepare("INSERT INTO comments(article,title,name,text,createdAt,status) VALUES(?,?,?,?,0,'pending')")
    .run(a.articleId,a.title,"旧读者","还未公开的留言");
  const question = (await get(queue+"?status=pending",admin)).items[0];
  assert.equal((await owner(question,"不能隐式通过")).status,409);
  assert.equal((await get()).total,0);
  assert.equal((await moderate(question,"approve")).status,200);
  assert.equal((await get()).total,1);
  const restored = (await recent())[0];
  const draft = readDraft(a.id);
  savePost(draft.data,draft.revision,"withdraw");
  assert.equal((await owner((await recent()).find(c=>c.id===question.id),"不可见")).status,404);
  assert.equal((await fetch(url)).status,404);
  assert.equal((await post(input)).status,404);
  commit("plugins",4,initialPlugins,true);
  commit("plugins",5,{...plugins,comments:{...plugins.comments,enabled:false}},true);
  assert.equal(await inNavigation(),false);
  assert.equal((await fetch(path+b.articleId)).status,404);
  assert.equal((await post(input,path+b.articleId)).status,404);
  assert.equal((await fetch(queue,{headers:admin})).status,404);
  for (const action of ["approve","pin","unpin","hide","delete","reply"])
    assert.equal((await moderate(restored,action)).status,404);
  commit("plugins",6,plugins,true);
  assert.deepEqual((await recent())[0],restored);
  assert.equal((await post({name:"乙",text:"测试推广"},path+b.articleId)).status,422);
  assert.deepEqual(await (await post(clear,queue,admin)).json(),{revision:2,words:""});
  const send = (name,text)=>post({name,text},path+b.articleId);
  assert.equal((await send("Alice","测试推广")).status,201);
  assert.equal((await send("Bob","测试推广")).status,201);
  assert.equal((await send("ＡＬＩＣＥ","测试推广")).status,409);
  const bulk = "这是一段短时间内反复发送的完全相同的长文，用来测试跨昵称批量复制的拦截效果。";
  assert.equal((await send("小一",bulk)).status,201);
  assert.equal((await send("小二",bulk)).status,201);
  assert.equal((await send("小三",bulk)).status,409);
});

test("discussion pages are bounded, sorted and rate limited",async()=>{
  const revision = database().prepare("SELECT revision FROM documents WHERE name='plugins'").get()?.revision ?? 0;
  commit("plugins",revision,{...initialPlugins,comments:install()},true);
  const {articleId} = localCatalog().at(-1);
  const url = base+"/api/comments?article="+articleId;
  const send = (name,text)=>fetch(url,{method:"POST",headers:{origin,"content-type":"application/json"},
    body:JSON.stringify({name,text})});
  for (let i=0;i<12;i++) assert.equal((await send("访客"+Math.floor(i/5),"观点"+i)).status,201);
  assert.equal((await send("访客0","第六次")).status,429);
  assert.equal((await fetch(url+"&page=-1")).status,400);
  const db = database();
  const page = async query=>(await fetch(url+query)).json();
  const latest = await page("");
  assert.equal(latest.items.length,10);
  assert.equal(latest.total,12);
  assert.equal(latest.items[0].text,"观点11");
  assert.equal((await page("&page=2")).items.length,2);
  assert.equal((await page("&sort=oldest")).items[0].text,"观点0");
  const {id} = latest.items[0];
  for (let i=0;i<13;i++) db.prepare(`INSERT INTO comments(article,title,name,text,createdAt,parent,status)
    VALUES(?,?,?,?,?,?,'approved')`).run(articleId,"文章","访客",String(i),Date.now(),id);
  const thread = (await page("")).items[0];
  assert.equal(thread.replyCount,13);
  assert.equal(thread.replies.length,2);
  const more = await page("&parent="+id+"&after="+thread.replies[1].id);
  assert.equal(more.length,10);
  assert.equal(more[0].text,"2");
  assert.equal((await page("&parent="+id+"&after="+more.at(-1).id)).length,1);
});
