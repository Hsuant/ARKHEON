import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { database } from "../../src/storage/database.ts";
import { route } from "../../src/http/router.ts";
import { activePlugins, packages, initialPlugins, install } from "../../src/domain/plugins.ts";
import { commit } from "../../src/services/documentsService.ts";
import { refreshNpm, packageSpec, runtimePackages, marketCatalog } from "../../src/services/npmPlugins.ts";

test("market shows only pinned recommendations, ignores installed packages and tolerates bad site data",t=>{
  const dir = mkdtempSync(join(tmpdir(),"arkheon-market-"));
  const prior = process.env.ARKHEON_DATA_DIR;
  process.env.ARKHEON_DATA_DIR = dir;
  t.after(()=>{
    if (prior===undefined) delete process.env.ARKHEON_DATA_DIR;
    else process.env.ARKHEON_DATA_DIR=prior;
    rmSync(dir,{recursive:true});
  });
  assert.deepEqual(marketCatalog([]),{market:[]});
  mkdirSync(join(dir,"content"));
  const file = join(dir,"content","market.json");
  const entry = {spec:"@example/paper@1.2.0",label:"Paper",description:"Page motion"};
  writeFileSync(file,JSON.stringify([entry]));
  assert.deepEqual(marketCatalog([]),{market:[entry]});
  assert.deepEqual(marketCatalog([{name:"@example/paper"}]),{market:[]});
  for (const invalid of ["[", "{}", JSON.stringify([entry,entry]),...["bad","../file","@example/paper","https://example.org"].map(spec=>JSON.stringify([{...entry,spec}]))]) {
    writeFileSync(file,invalid);
    assert.ok(marketCatalog([]).marketError);
  }
});

test("admin package spec accepts registry names and exact versions only",()=>{
  assert.equal(packageSpec("@example/paper@1.2.0").name,"@example/paper");
  assert.equal(packageSpec("paper").name,"paper");
  for (const spec of ["--help","../x","@scope/../x","x;echo","x@file:bad","https://example.org","x@latest","x@1.0.0\n",null,1])
    assert.throws(()=>packageSpec(spec));
});

test("missing site packages leave a working built-in scene and motion",()=>{
  const active = activePlugins({paper:install()});
  assert.ok(active.transformer && active.flip);
  assert.equal(active.paper,undefined);
});

test("npm changes are discovered without restart, fail closed and never execute package code on the API",async t=>{
  const dir = mkdtempSync(join(tmpdir(),"arkheon-live-"));
  process.env.ARKHEON_DATA_DIR = dir;
  t.after(()=>{database().close();rmSync(dir,{recursive:true});});
  const root = join(dir,"plugins");
  const folder = join(root,"node_modules","paper");
  mkdirSync(folder,{recursive:true});
  const json = (base,file,value)=>writeFileSync(join(base,file+".json"),JSON.stringify(value));
  const manifest = {...packages.find(p=>p.id==="flip"),id:"paper",source:"community",optional:true};
  const request = path=>route(new Request("http://local"+path));
  const path = "/api/site/plugin?id=paper";
  assert.equal((await request("/admin/api/module?id=paper")).status,401);
  assert.equal((await route(new Request("http://local/admin/api/npm",{method:"POST",body:"{}"}))).status,401);
  assert.equal((await request(path)).status,404);
  const change = (version,code)=>{
    json(folder,"package",{name:"paper",version,type:"module"});
    json(folder,"plugin",manifest);
    writeFileSync(join(folder,"index.js"),code);
    json(root,"package",{dependencies:{paper:version}});
    refreshNpm(true);
  };
  const code = 'throw Error("server must never execute"); export default {}';
  change("1.0.0",code);
  assert.equal(runtimePackages()[0].name,"paper");
  assert.equal((await request(path)).status,404);
  const next = {...initialPlugins,paper:install()};
  commit("plugins",0,next,false);
  assert.equal((await request(path)).status,404);
  commit("plugins",1,next,true);
  const response = await request(path);
  assert.match(response.headers.get("content-type"),/javascript/);
  assert.equal(await response.text(),code);
  for (const invalid of ["export default {","import x from 'x';export default x","export const x=1"]) {
    change("2.0.0",invalid);
    assert.equal(await (await request(path)).text(),code);
  }
  change("2.0.1","export default {v:2}");
  assert.equal(await (await request(path)).text(),"export default {v:2}");
  commit("plugins",2,initialPlugins,true);
  json(root,"package",{dependencies:{}});
  refreshNpm(true);
  assert.equal(runtimePackages().length,0);
  assert.equal((await request(path)).status,404);
});
