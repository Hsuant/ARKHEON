import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { communityPlugins, npmPlugins, pluginFiles } from "../scripts/plugins.mjs";
import { packages } from "../backend/src/domain/plugins.ts";
import { blocks } from "../frontend/plugins/registry.ts";

test("local page blocks register lazy TSX entries and only declared data",t=>{
  const root=mkdtempSync(join(tmpdir(),"arkheon-blocks-"));
  t.after(()=>rmSync(root,{recursive:true}));
  const id="local-projects";
  const dir=join(root,id);
  mkdirSync(dir);
  const sample=packages.find(p=>p.id==="arkheon-block-projects");
  const register=capabilities=>{
    writeFileSync(join(dir,"plugin.json"),JSON.stringify({...sample,id,capabilities}));
    return communityPlugins(root,packages);
  };
  assert.throws(()=>register(sample.capabilities),/index.tsx/);
  writeFileSync(join(dir,"index.tsx"),'throw Error("must never execute while registering")');
  for (const invalid of [["block.articles"],["block.render","scene.render"],["block.render","script"]])
    assert.throws(()=>register(invalid),/能力/);
  const files=pluginFiles(packages,register(sample.capabilities),[]);
  assert.match(files["frontend/plugins/registry.ts"],/articles:true,load:.*community\/local-projects\/index/);
  for (const pkg of packages.filter(p=>p.kind==="block"))
    assert.equal(blocks[pkg.id].articles,pkg.capabilities.includes("block.articles"));
});

test("community packages require matching IDs, a local entry and valid dependencies",t=>{
  const root = mkdtempSync(join(tmpdir(),"arkheon-plugins-"));
  t.after(()=>rmSync(root,{recursive:true}));
  const dir = join(root,"test-motion");
  mkdirSync(dir);
  const candidate = {...packages.find(p=>p.id==="flip"),id:"test-motion",source:"community",optional:true};
  const manifest = patch=>writeFileSync(join(dir,"plugin.json"),JSON.stringify({...candidate,...patch}));
  const read = ()=>communityPlugins(root,packages);
  manifest({});
  assert.throws(read,/index.ts/);
  writeFileSync(join(dir,"index.ts"),'throw Error("must never execute while registering")');
  assert.deepEqual(read(),[candidate]);
  for (const patch of [{id:"wrong"},{source:"builtin"},{optional:false},{script:"remote"},
    {requires:{id:"missing",version:"1.1.0"}}]) {
    manifest(patch);
    assert.throws(read);
  }
});

test("only direct npm dependencies with a matching identity can register",t=>{
  const root = mkdtempSync(join(tmpdir(),"arkheon-npm-"));
  t.after(()=>rmSync(root,{recursive:true}));
  const name = "@example/paper";
  const folder = join(root,"node_modules",name);
  mkdirSync(folder,{recursive:true});
  const write = (base,file,value)=>writeFileSync(join(base,file),JSON.stringify(value));
  write(root,"package.json",{dependencies:{[name]:"2.0.0"}});
  write(folder,"package.json",{name,version:"2.0.0"});
  const manifest = {...packages.find(p=>p.id==="flip"),id:"paper",source:"community",optional:true};
  write(folder,"plugin.json",manifest);
  writeFileSync(join(folder,"index.js"),'throw Error("registration must not execute package code")');
  const plugins = npmPlugins(root);
  assert.deepEqual(plugins,[{name,manifest}]);
  const files = pluginFiles(packages,[],plugins);
  assert.match(files["frontend/plugins/registry.ts"],/import\("@example\/paper"\)/);
  assert.throws(()=>pluginFiles(packages,[manifest],plugins),/重复/);
  write(folder,"package.json",{name:"unexpected",version:"2.0.0"});
  assert.throws(()=>npmPlugins(root));
  write(root,"package.json",{dependencies:{"../outside":"2.0.0"}});
  assert.throws(()=>npmPlugins(root));
});
