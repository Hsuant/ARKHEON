import test,{ before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { apiServer } from "../../src/http/apiServer.ts";
import { database } from "../../src/storage/database.ts";
import { setPassword } from "../../src/services/authService.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-http-"));
process.env.ARKHEON_DATA_DIR=dir;
const origin = "https://journal.example";
const password = randomBytes(20).toString("hex");
const server = apiServer(origin);
let base;
before(async()=>{
  await setPassword(password,false);
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  base="http://127.0.0.1:"+server.address().port;
});
after(async()=>{
  server.close();
  await once(server,"close");
  database().close();
  rmSync(dir,{recursive:true});
});

test("direct API enforces origin, length and session boundaries",async()=>{
  assert.throws(()=>apiServer("http://untrusted.example"));
  assert.throws(()=>apiServer("https://journal.example/extra"));
  assert.equal((await fetch(base+"/healthz")).status,200);
  for (const url of ["/admin/api/dashboard","/admin/api/profile","/admin/api/settings","/admin/api/storage","/admin/media/library","/admin/media/missing"])
    assert.equal((await fetch(base+url)).status,401);
  for (const headers of [{},{origin:"https://journal.example.evil"},{origin,"sec-fetch-site":"cross-site"}])
    assert.equal((await fetch(base+"/admin/api/login",{method:"POST",headers,body:"{}"})).status,403);
  assert.equal((await fetch(base+"/api/traffic",{method:"POST",headers:{origin},body:"a".repeat(513)})).status,413);
  const layout = await fetch(base+"/api/site/layout",{headers:{cookie:"arkheon-appearance="+encodeURIComponent('{"theme":"sage"}')}});
  assert.equal((await layout.json()).saved.theme,"sage");
});

test("HTTP document edits respect private drafts, publication revisions and logout",async()=>{
  assert.equal((await (await fetch(base+"/admin/api/session")).json()).mustReset,true);
  const pending = await fetch(base+"/admin/api/login",{
    method:"POST",headers:{origin},body:new URLSearchParams({username:"admin",password}),
  });
  assert.equal(pending.status,200);
  const temporary = pending.headers.get("set-cookie").split(";")[0];
  const headers = {origin,cookie:temporary};
  const initial = await (await fetch(base+"/admin/api/session",{headers})).json();
  assert.equal(initial.authenticated,true);
  assert.equal(initial.mustReset,true);
  for (const path of ["/admin/api/dashboard","/admin/api/settings","/admin/media/library"])
    assert.equal((await fetch(base+path,{headers})).status,401);
  assert.equal((await fetch(base+"/admin/api/document",{method:"POST",headers,body:"{}"})).status,401);
  const newPassword = randomBytes(20).toString("hex");
  const setup = (fields={})=>fetch(base+"/admin/api/account",{
    method:"POST",headers,body:new URLSearchParams({newUsername:"writer",newPassword,confirm:newPassword,...fields}),
  });
  for (const invalid of [{newUsername:"admin"},{newPassword:password,confirm:password},{confirm:""},{newPassword:"",confirm:""}])
    assert.equal((await setup(invalid)).status,422);
  const login = await setup();
  assert.equal(login.status,200);
  assert.equal((await setup()).status,401);
  assert.equal((await fetch(base+"/admin/api/dashboard",{headers})).status,401);
  const session = login.headers.get("set-cookie");
  for (const item of ["HttpOnly","SameSite=Lax","Path=/admin","Secure"]) assert.ok(session.includes(item));
  const cookie = session.split(";")[0];
  const account = await (await fetch(base+"/admin/api/session",{headers:{cookie}})).json();
  assert.equal(account.mustReset,false);
  assert.equal(account.username,"writer");
  const post = (key,value)=>fetch(base+"/admin/api/"+key,{
    method:"POST",headers:{origin,cookie,"content-type":"application/json"},body:JSON.stringify(value),
  });
  const storage = await fetch(base+"/admin/api/storage",{headers:{cookie}});
  assert.match(storage.headers.get("cache-control"),/no-store/);
  assert.equal((await storage.json()).revision,0);
  const settingsProbe = {action:"test",revision:0,input:{target:"local",directory:join(dir,"probe")}};
  assert.equal((await post("storage",settingsProbe)).status,200);
  assert.equal((await fetch(base+"/admin/api/storage",{method:"POST",headers:{origin},body:JSON.stringify(settingsProbe)})).status,401);
  assert.doesNotMatch(await (await fetch(base+"/api/site/settings")).text(),/hasCredentials|endpoint|secretKey|directory/);
  const input = {headline:"Test headline",intro:"Published only after approval",sections:[]};
  const draft = {name:"about",revision:0,publish:false,input};
  assert.equal((await post("document",{...draft,input:{}})).status,422);
  assert.equal((await post("document",draft)).status,200);
  assert.notEqual((await (await fetch(base+"/api/site/about")).json()).intro,input.intro);
  assert.equal((await post("document",draft)).status,409);
  assert.equal((await post("document",{...draft,revision:1,publish:true})).status,200);
  assert.equal((await (await fetch(base+"/api/about")).json()).intro,input.intro);
  const dashboard = await fetch(base+"/admin/api/dashboard?days=30",{headers:{cookie}});
  assert.match(dashboard.headers.get("cache-control"),/no-store/);
  const data = await dashboard.json();
  assert.equal(data.series.length,30);
  assert.equal(data.activity.length,2);
  const settings = {name:"settings",revision:0,publish:false,input:{domain:"journal.example"}};
  const domain = async()=> (await (await fetch(base+"/api/site/settings")).json()).domain;
  assert.equal(await domain(),"blog.example");
  for (const invalid of ["","localhost","a..com","-a.com","a.com/abc","a.com?x","a.com:443","user@a.com","https://a.com",null])
    assert.equal((await post("document",{...settings,input:{domain:invalid}})).status,422);
  assert.equal((await post("document",settings)).status,200);
  assert.equal(await domain(),"blog.example");
  const editor = await (await fetch(base+"/admin/api/settings",{headers:{cookie}})).json();
  assert.deepEqual(editor.draft,settings.input);
  assert.equal((await post("document",{...settings,revision:1,publish:true})).status,200);
  assert.equal(await domain(),"journal.example");
  assert.equal((await post("logout",{})).status,200);
  assert.equal((await post("document",draft)).status,401);
});

test("account changes require the current password, reject weak credentials and revoke every session",async()=>{
  const current = crypto.randomUUID(), next = crypto.randomUUID(), last = crypto.randomUUID();
  await setPassword(password,true);
  const submit = (path,fields,cookie="")=>fetch(base+"/admin/api/"+path,{
    method:"POST",headers:{origin,cookie},body:new URLSearchParams(fields),
  });
  const login = async (username,password,setup={})=>{
    const res = await submit("login",{username,password,...setup});
    assert.equal(res.status,200);
    return res.headers.get("set-cookie").split(";")[0];
  };
  const change = (cookie,fields)=>submit("account",fields,cookie);
  const first = await login("admin",password,{newUsername:"author",newPassword:current,confirm:current});
  const other = await login("author",current);
  const rename = {password:current,newUsername:"编辑者"};
  assert.equal((await change("",rename)).status,401);
  const weak = "1".repeat(18);
  for (const invalid of [{password:""},{password:"wrong"},{newUsername:"ADMIN"},{newUsername:"author"},
    {newUsername:".."},{newPassword:next,confirm:""},{newPassword:current,confirm:current},
    {newPassword:weak,confirm:weak},{newPassword:"编辑者"+next,confirm:"编辑者"+next}]) {
    const res = await change(first,{...rename,...invalid});
    assert.equal(res.status,422);
    assert.equal(res.headers.has("set-cookie"),false);
  }
  const renamed = await change(first,rename);
  assert.equal(renamed.status,200);
  assert.match(renamed.headers.get("set-cookie"),/Max-Age=0/);
  for (const cookie of [first,other]) assert.equal((await change(cookie,rename)).status,401);
  assert.equal((await submit("login",{username:"author",password:current})).status,401);
  const active = await login("编辑者",current);
  const reset = {...rename,newPassword:next,confirm:next};
  assert.equal((await change(active,reset)).status,200);
  assert.equal((await submit("login",{username:"编辑者",password:current})).status,401);
  const signedIn = await login("编辑者",next);
  const both = {password:next,newUsername:"editor",newPassword:last,confirm:last};
  const results = await Promise.all([change(signedIn,both),change(signedIn,both)]);
  assert.equal(results.filter(r=>r.ok).length,1);
  assert.equal((await submit("login",{username:"编辑者",password:next})).status,401);
  await login("editor",last);
});
