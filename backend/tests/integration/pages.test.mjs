import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "../../src/storage/database.ts";
import { pageDefaults } from "../../src/contracts/pages.ts";
import { pageEdition, livePage, pageLinks } from "../../src/storage/pages.ts";
import { savePage } from "../../src/services/pages.ts";
import { site } from "../../src/http/site.ts";
import { recordView } from "../../src/stats/traffic.ts";
import { initialPlugins, install } from "../../src/domain/plugins.ts";
import { commit } from "../../src/services/documentsService.ts";
import { newBlock } from "../../src/contracts/home.ts";
import { homeIssue } from "../../src/sources/home.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-pages-"));
process.env.ARKHEON_DATA_DIR=dir;
after(()=>{database().close();rmSync(dir,{recursive:true});});
const id = "p/friends";
const visit = key=>recordView({path:"/"+id,source:"direct",session:key.repeat(32)},()=>false);
const block = {kind:"links",title:"独立博客",items:[{title:"朋友",href:"https://example.com"}]};
const page = {...pageDefaults(id),title:"友情链接",navigation:true,before:[block,{...block,visible:false,title:"仅草稿"}]};

test("published block visibility follows plugin changes without losing page or home configuration",async()=>{
  const plugin="arkheon-block-friends";
  const installed={...initialPlugins,[plugin]:install()};
  const entry={...block,kind:"block",plugin};
  const layout={...pageDefaults("about"),before:[entry]};
  const home={schemaVersion:1,blocks:[{...newBlock("block","block"),plugin,title:entry.title,items:block.items}]};
  const about=async()=>(await (await site(new Request("http://localhost/"),"about")).json()).layout.before;
  commit("plugins",0,installed,false);
  assert.throws(()=>savePage("about",0,layout,"publish"),/插件管理/);
  assert.throws(()=>commit("home",0,home,true),/插件管理/);
  assert.throws(()=>commit("home",0,{...home,blocks:[{...home.blocks[0],items:[{title:"x",href:"javascript:x"}]}]},false));
  assert.throws(()=>savePage("about",0,{...layout,before:[{...entry,plugin:"flip"}]},"draft"));
  commit("plugins",1,installed,true);
  savePage("about",0,layout,"publish");
  commit("home",0,home,true);
  assert.deepEqual(await about(),[entry]);
  commit("plugins",2,initialPlugins,true);
  assert.deepEqual(await about(),[]);
  assert.equal((await homeIssue()).home.blocks[0].type,"cover");
  assert.deepEqual(pageEdition("about").draft.before,[entry]);
  commit("plugins",3,installed,true);
  assert.deepEqual(await about(),[entry]);
  assert.equal((await homeIssue()).home.blocks[0].plugin,plugin);
});

test("page drafts, hidden blocks, navigation and withdrawal are isolated",async()=>{
  assert.equal(livePage(id),null);
  savePage(id,0,page,"draft");
  assert.equal(livePage(id),null);
  assert.equal(visit("a"),false);
  assert.deepEqual(pageLinks(),[]);
  assert.throws(()=>savePage(id,0,page,"publish"),/其他窗口/);
  savePage(id,1,page,"publish");
  assert.equal(visit("b"),true);
  assert.deepEqual(pageLinks(),[{id,title:page.title,navigation:true}]);
  const response = await site(new Request("http://localhost/?id="+id),"page");
  assert.deepEqual((await response.json()).before,[block]);
  const draft = {...page,title:"新标题",navigation:false};
  savePage(id,2,draft,"draft");
  assert.equal(livePage(id).title,page.title);
  assert.equal(pageEdition(id).published.before.length,2);
  savePage(id,3,null,"withdraw");
  assert.equal(visit("c"),false);
  assert.equal(pageEdition(id).draft.title,draft.title);
  assert.equal(livePage(id),null);
  assert.deepEqual(pageLinks(),[]);
  savePage(id,4,draft,"publish");
  assert.equal(pageLinks()[0].navigation,false);
});

test("fixed pages publish independently and reject malformed settings or unsafe links",()=>{
  const archive = {...pageDefaults("archive"),size:6,compact:true};
  savePage("archive",0,archive,"publish");
  assert.equal(livePage("archive").size,6);
  assert.equal(livePage("topics").size,24);
  assert.throws(()=>savePage("archive",1,null,"withdraw"));
  for (const key of ["p/../about","p/test?foo","p/","admin","__proto__","p/Friends"])
    assert.throws(()=>savePage(key,0,page,"draft"));
  for (const invalid of [{size:0},{size:1.5},{filters:1},{before:[{...block,kind:"script"}]},
    {after:[{...block,visible:false,items:[{title:"x",href:"javascript:alert(1)"}]}]}])
    assert.throws(()=>savePage("archive",1,{...archive,...invalid},"publish"));
  assert.throws(()=>savePage("p/empty",0,{...page,before:[]},"publish"));
  assert.equal(pageEdition("archive").revision,1);
});
