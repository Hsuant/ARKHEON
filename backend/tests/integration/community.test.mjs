import test from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { once } from "node:events";
import { createHash } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { community, repositoryState } from "../../src/services/community.ts";
import { parseBlockPack, parseIndex } from "../../src/domain/community.ts";
import { database } from "../../src/storage/database.ts";
import { commit, edition, published } from "../../src/services/documentsService.ts";
import { initialPlugins } from "../../src/domain/plugins.ts";
import { initialTheme } from "../../src/domain/theme.ts";
import { themePack } from "../../src/contracts/theme.ts";
import { pageDefaults } from "../../src/contracts/pages.ts";
import { newBlock } from "../../src/contracts/home.ts";
import { savePage } from "../../src/services/pages.ts";
import { site } from "../../src/http/site.ts";
import { adminRead, adminWrite } from "../../src/http/adminRoutes.ts";

const block={kind:"block",id:"news",name:"新闻",version:"1.0.0",api:1,publisher:"Studio",
  description:"新文章",layout:"cards",source:"articles",limit:3,fields:["title","detail"]};
const theme={...themePack({active:"journal",profiles:{journal:initialTheme}}),name:"青山",id:"hill"};

test("repository packages only accept supported layouts, fields, versions and identifiers",()=>{
  for (const patch of [{api:2},{id:"constructor"},{id:"../news"},{fields:["html"]},{limit:7},
    {layout:"script"},{script:"x"},{fields:["title","title"]},{source:"remote"},{version:"1"}])
    assert.throws(()=>parseBlockPack({...block,...patch}));
  assert.throws(()=>parseIndex({api:2,packages:[]}));
  assert.throws(()=>parseIndex({api:1,packages:[{...block,url:"https://external.invalid"}]}));
});

test("online installs and updates stay in drafts until publication, and removal works offline",async t=>{
  const dir=mkdtempSync(join(tmpdir(),"arkheon-repo-"));
  process.env.ARKHEON_DATA_DIR=dir;
  const files=new Map();
  const server=createServer((req,res)=>{
    if (req.url==="/redirect") {res.writeHead(302,{location:"/index.json"});res.end();return;}
    if (!files.has(req.url)) res.statusCode=404;
    res.end(files.get(req.url));
  });
  t.after(()=>{
    server.close();
    database().close();
    rmSync(dir,{recursive:true});
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  const root="http://127.0.0.1:"+server.address().port;
  const list=()=>community({action:"list"});
  process.env.ARKHEON_COMMUNITY_URL=root+"/redirect";
  await assert.rejects(list);
  process.env.ARKHEON_COMMUNITY_URL=root+"/index.json";
  const request=new Request("http://localhost/admin/api/community");
  assert.equal((await adminRead(request,"community",new URLSearchParams())).status,401);
  assert.equal((await adminWrite("community",request)).status,401);
  function offer(pack,content=pack) {
    const {id,kind,name,version}=pack;
    const body=JSON.stringify(content);
    files.set("/"+kind+"/"+id+"/"+version+".json",body);
    const entry={id,kind,name,version,publisher:"Studio",description:"新文章",
      sha256:createHash("sha256").update(body).digest("hex")};
    files.set("/index.json",JSON.stringify({api:1,packages:[entry]}));
    return entry;
  }
  const item=offer(block);
  assert.deepEqual((await list()).offers,[item]);
  const install={action:"install",revision:0,...item};
  await community(install);
  assert.equal(published("plugins"),undefined);
  await assert.rejects(community(install),/其他窗口/);
  const publish=()=>{
    const snapshot=edition("plugins",initialPlugins);
    commit("plugins",snapshot.revision,snapshot.draft,true);
  };
  publish();
  const home={schemaVersion:1,blocks:[{...newBlock("block","block"),plugin:"news",title:"新文章"}]};
  commit("home",0,home,true);
  const page={...pageDefaults("p/sample"),title:"示例",before:[{kind:"block",title:"测试",plugin:"news"}]};
  savePage("p/sample",0,page,"publish");
  const visible=async()=> (await (await site(new Request("http://localhost/?id=p/sample"),"page")).json()).before;
  assert.deepEqual(await visible(),page.before);
  const next={...block,version:"1.10.0",layout:"timeline"};
  const update={action:"update",revision:2,...offer(next)};
  files.set("/block/news/1.10.0.json","{}");
  await assert.rejects(community(update),/SHA-256/);
  await assert.rejects(community({...update,...offer(next,{...next,id:"other"})}),/不匹配/);
  await assert.rejects(community({...update,...offer(next,{...next,script:"x"})}),/页面模块/);
  assert.equal(repositoryState().pluginRevision,2);
  offer(next);
  await community(update);
  assert.equal(published("plugins").news.remote.layout,"cards");
  publish();
  assert.equal(published("plugins").news.remote.layout,"timeline");
  await assert.rejects(community({...update,revision:4,...offer({...block,version:"1.9.0"})}),/更高版本/);

  await community({action:"install",revision:0,...offer(theme)});
  const publishTheme=()=>{
    const snapshot=edition("theme",initialTheme);
    commit("theme",snapshot.revision,snapshot.draft,true);
  };
  publishTheme();
  const replacement={...theme,version:"2.0.0",config:{...theme.config,size:116}};
  await community({action:"update",revision:2,...offer(replacement)});
  assert.equal(published("theme").profiles.hill.size,100);
  publishTheme();
  assert.equal(published("theme").profiles.hill.size,116);
  files.clear();
  await assert.rejects(list);
  await community({action:"remove",revision:4,kind:"theme",id:"hill"});
  await community({action:"remove",revision:4,kind:"block",id:"news"});
  assert.equal(published("theme").active,"hill");
  assert.deepEqual(await visible(),page.before);
  publishTheme();
  publish();
  assert.equal(published("theme").active,"journal");
  assert.deepEqual(await visible(),[]);
  assert.deepEqual(repositoryState().installed,[]);
});
