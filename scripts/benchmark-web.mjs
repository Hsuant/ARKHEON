import assert from "node:assert/strict";
import { once } from "node:events";
import { cpSync, mkdtempDisposableSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { apiServer } from "../backend/src/http/apiServer.ts";
import { setPassword } from "../backend/src/services/authService.ts";
import { savePost } from "../backend/src/services/articlesService.ts";
import { database } from "../backend/src/storage/database.ts";
import { formatHtml, readablePages } from "../frontend/response.mjs";
import { runInNewContext } from "node:vm";

using temp = mkdtempDisposableSync(join(tmpdir(),"arkheon-web-"));
for (const key of Object.keys(process.env)) if (key.startsWith("ARKHEON_")) delete process.env[key];
process.env.ARKHEON_DATA_DIR = temp.path;
process.env.NODE_ENV = "production";
process.env.NEXT_TELEMETRY_DISABLED = "1";
const next = createRequire(new URL("../frontend/package.json",import.meta.url))("next");
// ISR writes route files alongside the build. Give test publications a private copy.
using web = mkdtempDisposableSync(join("frontend",".benchmark-"));
cpSync("frontend/next.config.ts",join(web.path,"next.config.ts"));
cpSync("frontend/.next",join(web.path,".next"),{recursive:true,
  filter:path=>!/^frontend[\\/]\.next[\\/](cache|dev|server[\\/]route-cache)$/.test(path)});
const app = next({dev:false,dir:web.path,hostname:"127.0.0.1"});

async function listen(server) {
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  return "http://127.0.0.1:"+server.address().port;
}

function measure(files) {
  let js = 0, gzip = 0;
  for (const file of new Set(files)) {
    const bytes = readFileSync(join("frontend/.next",decodeURIComponent(file)));
    js+=bytes.length;
    gzip+=gzipSync(bytes).length;
  }
  return {js,gzip};
}

const server = createServer();
const fixture = '第一行\n含有 "\\n"、逗号、</script> 和 😀'+",".repeat(250)+"\n";
const flight = '<script>self.__next_f.push([1,'+JSON.stringify(fixture).replaceAll("<","\\u003c")+'])</script>';
const context = {self:{__next_f:[]}};
const formatted = formatHtml("<body>"+flight+"</body>",js=>{
  runInNewContext(js,context);
  return "/test.js";
});
assert.ok(formatted.includes('<script src="/test.js"></script>'));
assert.equal(context.self.__next_f[0][1],fixture);
const markup = "<pre><code>  a &lt; b\n\n  x, y;</code></pre>";
assert.equal(formatHtml(markup),markup);
const origin = await listen(server);
const api = apiServer(origin);
try {
  process.env.ARKHEON_API_ORIGIN = await listen(api);
  const password = crypto.randomUUID(), newPassword = crypto.randomUUID();
  await setPassword(password,false);
  await app.prepare();
  server.on("request",readablePages(app.getRequestHandler()));
  const data = {topic:"开发日志",author:"作者",category:"技术",tags:"演示,编程",summary:"测试用摘要",
    date:"2026-12-20",cover:"",markdown:"## 标题\n\n自动化检索验证"};
  const paths = [];
  for (let i=0;i<33;i++) paths.push("/articles/"+savePost({...data,id:"uitest"+i,title:"测试文章"+i},0,"publish").item.articleId);
  const sample = "/articles/"+savePost({...data,id:"attention",title:"链接测试"},0,"publish").item.articleId;
  const testArticle = paths[1];
  const weak = "1".repeat(20);
  const rejected = await fetch(origin+"/admin/api/login",{method:"POST",headers:{origin},
    body:new URLSearchParams({username:"admin",password,newUsername:"editor",newPassword:weak,confirm:weak})});
  assert.equal(rejected.status,401);
  assert.match((await rejected.json()).error,/太弱/);
  const login = await fetch(origin+"/admin/api/login",{method:"POST",headers:{origin},
    body:new URLSearchParams({username:"admin",password,newUsername:"editor",newPassword,confirm:newPassword})});
  assert.equal(login.status,200);
  const cookie = login.headers.get("set-cookie").split(";")[0];
  const rows = {};
  for (const path of ["/",sample,testArticle,"/archive","/search?q=RoPE","/about",
    "/admin","/admin/articles","/admin/media","/admin/home","/admin/reading","/admin/pages","/admin/themes","/admin/plugins","/admin/community"]) {
    const response = await fetch(origin+path,{headers:{cookie}});
    assert.equal(response.status,200,path);
    const html = await response.text();
    if (!path.startsWith("/admin")) await checkExternal(html,path);
    const files = [...html.matchAll(/static\/chunks\/[^"\\\s]+?\.js/g)].map(m=>m[0]).filter(f=>!f.includes("polyfills"));
    assert.ok(files.length,path);
    rows[path] = {html:Buffer.byteLength(html),...measure(files)};
  }
  const manifest = JSON.parse(readFileSync("frontend/.next/react-loadable-manifest.json","utf8"));
  const chunk = name=>{
    const files = Object.entries(manifest).filter(([key])=>key.endsWith("/"+name))
      .flatMap(([,v])=>v.files).filter(file=>file.endsWith(".js"));
    assert.ok(files.length,"Missing async chunk "+name);
    return files;
  };
  for (const name of ["Transformer","Embedding","Orbit"]) rows[name] = measure([...chunk("Stage"),...chunk(name)]);
  for (const name of ["Writer","Versions"]) rows[name] = measure(chunk(name));
  console.table(rows);
  if (process.argv.includes("--check")) {
    const limits = {"/":168000,[sample]:160000,[testArticle]:160000,
      "/archive":162000,"/search?q=RoPE":162000,"/about":160000,
      "/admin":162000,"/admin/articles":154000,"/admin/media":152000,"/admin/home":155000,"/admin/reading":155000,"/admin/themes":155000,"/admin/plugins":170000,
      "/admin/pages":155000,"/admin/community":155000,Transformer:145000,Embedding:145000,Orbit:145000,Writer:30000,Versions:4000};
    for (const [path,max] of Object.entries(limits))
      assert.ok(rows[path].gzip<=max,path+" exceeds JS gzip budget: "+rows[path].gzip+" > "+max);
    assert.ok(rows["/admin/articles"].html<80000,"Article library markup exceeds 80 KB");
  }

  const post = {...data,id:"web-check",title:"动态发布验证",date:"2026-12-21",
    author:"甲 & 乙",summary:"比较 a < b & c",
    markdown:"## 标题 {#sample}\n\n**实时检索测试**\n\n[关联阅读]("+sample+"#chapter-attention) 和 `/articles/attention`"};
  let article;
  const lists = ["/","/archive","/topics","/search"];
  async function cached(path) {
    const res = await fetch(origin+path);
    assert.equal(res.headers.get("x-nextjs-cache"),"HIT",path+" should reuse static HTML");
    return res.text();
  }
  await cached("/");
  await cached(testArticle);
  async function checkExternal(html,path) {
    assert.doesNotMatch(html,/self\.__next_f|<script(?![^>]*\bsrc=)|<style\b|\sstyle="/i,path);
    const src = html.match(/<script src="(\/_page\/[a-f0-9]{64}\.js)"/)?.[1];
    assert.ok(src,path+" should reference an external Flight script");
    const js = await fetch(origin+src);
    assert.equal(js.status,200);
    assert.match(js.headers.get("content-type"),/javascript/);
    assert.match(await js.text(),/self\.__next_f\.push\(\[0\]\);[\s\S]*self\.__next_f\.push\(\[1,/);
  }
  const read = async path=>{
    const response = await fetch(origin+path);
    assert.equal(response.status,200,path);
    return response.text();
  };
  const canonicalUrl = html=>html.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  const source = await read("/");
  const old = await fetch(origin+"/articles/attention?from=archive&tag=abc",{redirect:"manual"});
  assert.equal(old.status,404);
  assert.ok(!(await read("/about")).includes('href="'+sample+'"'));
  assert.ok(source.includes("\n<head>\n  <meta"));
  assert.ok(source.includes("\n    <nav"));
  assert.ok(source.split("</head>")[0].includes('href="/appearance.css"'));
  const footerPages = ["/guestbook","/links","/rss"];
  for (const path of footerPages) assert.ok(source.split('<footer class="site-footer"')[1].includes('href="'+path+'"'));
  const directory = await read("/links");
  for (const service of ["links","circle"]) assert.ok(directory.includes('href="https://'+service+'.blog.devnest.top/"'));
  assert.match(await read("/guestbook"),/留言板暂未开放/);
  assert.match(await read("/rss"),/href="\/rss\.xml" type="application\/rss\+xml"[^>]*>https:\/\/blog\.example\/rss\.xml/);
  const feed = await fetch(origin+"/rss.xml");
  assert.match(feed.headers.get("content-type"),/^application\/rss\+xml/);
  assert.ok((await feed.text()).includes('href="https://blog.example/rss.xml"'));
  assert.match(await read("/appearance.css"),/\.swatch\[data-theme=/);
  assert.equal((await fetch(origin+"/_page/missing.js")).status,404);
  for (const ext of ["js","css"]) {
    const asset = source.match(new RegExp('(?:href|src)="(/_next/static/[^"]+\\.'+ext+')"'))[1];
    assert.ok((await read(asset)).split("\n").length>2,asset);
  }
  assert.match(await read("/search?q=RoPE"),/<meta name="robots" content="noindex, follow"/);
  const domain = "journal.example";
  const editor = await fetch(origin+"/admin/settings",{headers:{cookie}});
  assert.equal(editor.status,200);
  assert.ok((await editor.text()).includes('value="blog.example"'));
  const settings = await fetch(origin+"/admin/api/document",{method:"POST",headers:{origin,cookie,"content-type":"application/json"},
    body:JSON.stringify({name:"settings",revision:0,publish:true,input:{domain}})});
  assert.equal(settings.status,200);
  const site = "https://"+domain;
  assert.ok((await read("/rss")).includes(site+"/rss.xml"));
  const rss = await read("/rss.xml");
  assert.ok(rss.includes('href="'+site+'/rss.xml"'));
  assert.equal(rss.match(/<item>/g)?.length,20);
  // Direct publications don't send the Next.js gateway a cache invalidation.
  const direct = {...data,id:"rss-direct",title:"RSS 直发验证",date:"2026-12-22"};
  for (const [action,revision] of [["publish",0],["withdraw",1]]) {
    const path = "/articles/"+savePost(direct,revision,action).item.articleId;
    const preview = await read("/rss");
    const xml = await read("/rss.xml");
    const visible = action==="publish";
    assert.deepEqual({preview:preview.includes('href="'+path+'"'),feed:xml.includes("<link>"+site+path+"</link>")},
      {preview:visible,feed:visible},"RSS immediately after direct "+action);
  }
  assert.ok((await read("/robots.txt")).includes("Sitemap: "+site+"/sitemap.xml"));
  const map = await read("/sitemap.xml");
  for (const [,url] of map.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    assert.equal(new URL(url).origin,site);
    assert.doesNotMatch(new URL(url).pathname,/^\/(?:search|admin|results)\b/);
    assert.equal(new URL(url).search,"");
  }
  for (const path of paths) assert.ok(map.includes("<loc>"+site+path+"</loc>"));
  for (const path of ["/","/archive","/topics","/about",...footerPages,testArticle]) {
    const head = (await read(path)).split("</head>")[0];
    assert.equal(canonicalUrl(head),site+path,path);
    assert.match(head,/<link rel="alternate" type="application\/rss\+xml"[^>]*href="\/rss\.xml"/);
    assert.ok(map.includes("<loc>"+site+path+"</loc>"));
  }
  for (const view of ["archive","topics"]) {
    const path = "/"+view+"?page=2";
    assert.ok((await read("/"+view)).includes('href="'+path+'"'));
    const html = await read(path);
    assert.equal(canonicalUrl(html),site+path);
    const {items} = await (await fetch(origin+"/api/site/catalog?view="+view+"&page=2")).json();
    const visible = html.replace(/<script\b[^>]*>.*?<\/script>/gs,"");
    await checkExternal(html,path);
    for (const item of items) assert.ok(visible.includes('href="/articles/'+item.articleId+'?from='+view),path);
    assert.equal((await fetch(origin+"/"+view+"?page=999")).status,404);
  }
  const edited = {...post,title:"重新发布验证"};
  for (const [action,revision,status,live,input] of [
    ["draft",0,200,null,post],["publish",1,200,post,post],["withdraw",1,409,post,post],
    ["draft",2,200,post,edited],["publish",3,200,edited,edited],["withdraw",4,200,null,edited],
  ]) {
    const result = await fetch(origin+"/admin/api/post",{method:"POST",headers:{origin,cookie,"content-type":"application/json"},
      body:JSON.stringify({action,revision,data:input})});
    assert.equal(result.status,status);
    if (result.ok) article ??= "/articles/"+(await result.json()).item.articleId;
    const visible = !!live;
    assert.equal((await read("/sitemap.xml")).includes("<loc>"+site+article+"</loc>"),visible,"sitemap after "+action);
    const xml = await read("/rss.xml");
    assert.equal(xml.includes("<link>"+site+article+"</link>"),visible,"RSS after "+action);
    assert.equal((await read("/rss")).includes('href="'+article+'"'),visible,"RSS preview after "+action);
    if (visible) {
      const first = xml.split("<item>")[1].split("</item>")[0];
      assert.ok(first.includes("<title>"+live.title+"</title>"));
      assert.ok(first.includes('<guid isPermaLink="true">'+site+article+'</guid>'));
      assert.ok(first.includes("<dc:creator>甲 &amp; 乙</dc:creator>"));
      assert.ok(first.includes("<description>比较 a &amp;lt; b &amp;amp; c</description>"));
      assert.ok(first.includes("<pubDate>Mon, 21 Dec 2026 00:00:00 GMT</pubDate>"));
    }
    const canonical = await fetch(origin+article);
    assert.equal(canonical.status,visible ? 200 : 404);
    const legacy = await fetch(origin+"/articles/web-check",{redirect:"manual"});
    assert.equal(legacy.status,404);
    const jsonld = await fetch(origin+article+"/schema.jsonld");
    assert.equal(jsonld.status,visible ? 200 : 404);
    if (visible) {
      const source = await canonical.text();
      await checkExternal(source,article);
      assert.match(jsonld.headers.get("content-type"),/application\/ld\+json/);
      const schema = await jsonld.json();
      assert.ok(source.includes('href="'+site+article+'/schema.jsonld"'));
      assert.match(source,/itemprop="headline"/i);
      assert.equal(schema.headline,live.title);
      assert.ok(schema.identifier);
      assert.ok(source.includes('href="'+sample+'#chapter-attention"'));
      assert.ok(source.includes('<code>/articles/attention</code>'));
      assert.ok(source.includes('data-article-id="'+schema.identifier+'"'));
      assert.equal(schema.mainEntityOfPage,site+article);
      assert.equal(canonicalUrl(source),site+article);
      assert.ok((await cached(article)).includes(live.title));
    }
    for (const path of lists) {
      const list = await fetch(origin+path);
      const html = await list.text();
      for (const item of [post,edited]) assert.equal(html.includes(item.title),live===item,path+" after "+action);
      assert.equal((await cached(path)).includes(article),visible);
    }
    await cached(testArticle);
    const page = await fetch(origin+article+"?from=search&q=实时检索测试");
    const html = await page.text();
    if (visible) await checkExternal(html,"search article");
    if (visible) assert.equal(canonicalUrl(html),site+article);
    assert.equal(html.includes("<strong><mark>实时检索测试</mark></strong>"),visible);
    assert.equal(html.includes('id="chapter-sample"'),visible);
    const search = await (await fetch(origin+"/api/site/search?q=实时检索测试")).json();
    assert.equal(search.hits.length,visible ? 1 : 0);
  }
  const history = origin+"/admin/api/history?id=web-check";
  assert.equal((await fetch(history)).status,401);
  const response = await fetch(history,{headers:{cookie}});
  assert.match(response.headers.get("cache-control"),/no-store/);
  const versions = await response.json();
  assert.deepEqual(versions.map(v=>v.revision),[4,3,2,1]);
  assert.ok(!("draft" in versions[0]) && !("markdown" in versions[0]));
  assert.deepEqual(await (await fetch(history+"&revision=2",{headers:{cookie}})).json(),post);
  assert.equal((await fetch(history+"&revision=99",{headers:{cookie}})).status,404);
  const {initial:{draft:home}} = await (await fetch(origin+"/admin/api/home",{headers:{cookie}})).json();
  const publishHome = async(revision,publish)=>{
    const response = await fetch(origin+"/admin/api/document",{method:"POST",headers:{origin,cookie,"content-type":"application/json"},
      body:JSON.stringify({name:"home",revision,publish,input:home})});
    assert.equal(response.status,200);
  };
  const sheets = html=>[...html.matchAll(/class="sheet" id="([^"]+)"/g)].map(m=>m[1]);
  const defaults = ["cover","feature","topics","archive"];
  assert.deepEqual(sheets(await cached("/")),defaults);
  home.blocks.reverse();
  home.blocks[1].enabled=false;
  home.blocks[2].article="uitest0";
  home.blocks[1].title="隐藏版面内容";
  await publishHome(0,false);
  assert.deepEqual(sheets(await cached("/")),defaults);
  await publishHome(1,true);
  const reordered = await (await fetch(origin+"/")).text();
  assert.deepEqual(sheets(reordered),["archive","feature","cover"]);
  assert.ok(!reordered.includes("隐藏版面内容"));
  assert.ok(reordered.includes("测试文章0"));
  await cached(testArticle);
  home.blocks=[{id:"text",type:"text",enabled:true,label:"随笔",title:"独立版面",text:"模块正文"}];
  await publishHome(2,true);
  const single = await (await fetch(origin+"/")).text();
  assert.deepEqual(sheets(single),["text"]);
  assert.ok(single.includes("模块正文"));
  const {initial:{draft:theme}} = await (await fetch(origin+"/admin/api/themes",{headers:{cookie}})).json();
  const switchTheme = async(revision,publish,active)=>{
    const res = await fetch(origin+"/admin/api/document",{method:"POST",headers:{origin,cookie,"content-type":"application/json"},
      body:JSON.stringify({name:"theme",revision,publish,input:{...theme,active}})});
    assert.equal(res.status,200);
  };
  theme.profiles.minimal.size=115;
  await switchTheme(0,false,"minimal");
  assert.match(await cached("/"),/data-design="journal"/);
  await switchTheme(1,true,"minimal");
  const minimal = await read("/");
  assert.match(minimal,/class="minimal-home"/);
  assert.match(minimal,/模块正文/);
  assert.doesNotMatch(minimal,/class="sheet"|class="anchor"/);
  const files = [...minimal.matchAll(/static\/chunks\/[^"\\\s]+?\.js/g)].map(m=>m[0]).filter(f=>!f.includes("polyfills"));
  assert.ok(files.length);
  const stack = chunk("Home");
  for (const file of chunk("Journal").filter(file=>!stack.includes(file)))
    assert.ok(!files.includes(file),"Minimal should not preload Journal");
  for (const file of chunk("Stage")) assert.ok(!files.includes(file),"Minimal should not preload WebGL");
  const minimalSize = measure(files);
  console.log("Minimal",minimalSize);
  assert.ok(minimalSize.gzip<rows["/"].gzip,"Minimal should load less JavaScript than Journal");
  assert.match(await read("/appearance.css"),/--text-scale: 1.15/);
  for (const path of [testArticle,sample,testArticle+"?from=search&q=测试"]) {
    const html = await read(path);
    assert.match(html,/data-template="simple"/);
    assert.doesNotMatch(html,/class="note-figure"|class="toc"/);
  }
  for (const path of ["/archive","/topics","/search","/about"])
    assert.doesNotMatch(await read(path),/class="catalog-figure"/);
  await switchTheme(2,true,"journal");
  assert.deepEqual(sheets(await read("/")),["text"]);
  assert.match(await read(testArticle),/data-template="immersive"/);
  assert.match(await read("/archive"),/class="catalog-figure"/);
  await cached("/");
  const {initial:{draft:reading}} = await (await fetch(origin+"/admin/api/reading",{headers:{cookie}})).json();
  const input = {...reading,template:"simple",toc:false,progress:false,author:false,date:false,animated:false};
  for (const [revision,publish] of [[0,false],[1,true]]) {
    const result = await fetch(origin+"/admin/api/document",{method:"POST",headers:{origin,cookie,"content-type":"application/json"},
      body:JSON.stringify({name:"reading",revision,publish,input})});
    assert.equal(result.status,200);
    if (!publish) assert.match(await cached(testArticle),/data-template="immersive"/);
  }
  for (const path of [testArticle,sample,testArticle+"?from=search&q=测试"]) {
    const html = await (await fetch(origin+path)).text();
    assert.match(html,/data-template="simple"/);
    assert.doesNotMatch(html,/class="toc"|class="mobile-contents"|<progress|class="essay-figure"|class="note-figure"|<time /);
  }
  await cached("/");
  const brand = "全站页脚更新验证";
  const footer = await fetch(origin+"/admin/api/document",{method:"POST",headers:{origin,cookie,"content-type":"application/json"},
    body:JSON.stringify({name:"footer",revision:0,publish:true,input:{brand,enabled:true,links:[{label:"友邻",href:"/links/"}]}})});
  assert.equal(footer.status,200);
  const updatedFooter = (await read("/")).split('<footer class="site-footer"')[1];
  assert.match(updatedFooter,/href="\/links\/?">友邻/);
  assert.equal(updatedFooter.match(/href="\/links\/?"/g)?.length,1);
  for (const path of ["/",testArticle,"/about"])
    assert.ok((await (await fetch(origin+path)).text()).includes(brand),path+" should refresh the shared layout");
  const pageInput=async id=>(await (await fetch(origin+"/admin/api/pages?id="+id,{headers:{cookie}})).json()).initial.draft;
  async function updatePage(id,revision,input,action) {
    const response=await fetch(origin+"/admin/api/page",{method:"POST",headers:{origin,cookie,"content-type":"application/json"},
      body:JSON.stringify({id,revision,input,action})});
    assert.equal(response.status,200);
  }
  const custom="p/friends";
  const intro={kind:"text",title:"站点推荐",text:"独立写作者的博客"};
  const content={...await pageInput("new"),title:"友邻名单",navigation:true,before:[intro,{...intro,title:"不公开模块",visible:false}]};
  await updatePage(custom,0,content,"draft");
  assert.equal((await fetch(origin+"/"+custom)).status,404);
  assert.ok(!(await read("/sitemap.xml")).includes("/p/friends"));
  await updatePage(custom,1,content,"publish");
  const friends=await read("/p/friends");
  assert.equal(canonicalUrl(friends),site+"/p/friends");
  assert.ok(friends.includes(intro.text) && !friends.includes("不公开模块"));
  await cached("/p/friends");
  for (const path of ["/","/topics",testArticle,"/sitemap.xml"]) assert.ok((await read(path)).includes("/p/friends"),path);
  await updatePage(custom,2,{...content,title:"新的友邻名单",navigation:false},"publish");
  assert.ok(!(await read("/")).includes("/p/friends"));
  assert.ok((await read("/p/friends")).includes("新的友邻名单"));
  assert.ok((await read("/sitemap.xml")).includes("/p/friends"));
  await updatePage(custom,3,null,"withdraw");
  assert.equal((await fetch(origin+"/p/friends")).status,404);
  assert.ok(!(await read("/sitemap.xml")).includes("/p/friends"));
  for (const id of ["archive","topics","search","about"]) {
    const layout={...await pageInput(id),title:"页面测试"+id,before:[intro],after:[{...intro,title:"底部测试"}],
      size:6,placeholder:"输入测试关键词",compact:true};
    await updatePage(id,0,layout,"draft");
    assert.ok(!(await read("/"+id)).includes(layout.title));
    await updatePage(id,1,layout,"publish");
    const html=await read("/"+id);
    assert.ok(html.includes(layout.title) && html.includes(intro.text) && html.includes("底部测试"),id);
    if (id==="search") assert.ok(html.includes(layout.placeholder));
    if (id==="archive" || id==="topics") {
      assert.equal((html.match(/class="article-card"/g) ?? []).length,6);
      assert.ok((await read("/"+id+"?page=2")).includes(layout.title));
    }
  }
  console.log("SEO, pagination, draft, publish, conflict, edit, withdrawal, ISR, layout, history, search and pages passed.");
} catch (error) {
  process.exitCode=1;
  throw error;
} finally {
  server.close();
  api.close();
  await app.close();
  database().close();
}
