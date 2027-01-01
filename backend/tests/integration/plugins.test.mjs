import test,{ after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { initialPlugins, install, packages, parsePlugins, activePlugins } from "../../src/domain/plugins.ts";
import { availableTheme, defaultTheme, parseTheme, pluginCatalog } from "../../src/domain/theme.ts";
import { preferences, resolvePolicy } from "../../src/domain/appearance.ts";
import { mediaUrl } from "../../src/contracts/media.ts";
import { commit, edition, published, previousPlugins } from "../../src/services/documentsService.ts";
import { manageMedia, queryMedia, readImage, storeImage } from "../../src/services/mediaService.ts";
import { database } from "../../src/storage/database.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-plugins-"));
process.env.ARKHEON_DATA_DIR = dir;
after(()=>{
  database().close();
  rmSync(dir,{recursive:true});
});

test("catalog includes all registered packages in each category",()=>{
  const all = Object.fromEntries(packages.map(p=>[p.id,install(p.versions[0])]));
  const catalog = pluginCatalog(parsePlugins(all));
  for (const kind of ["scene","motion"]) assert.deepEqual(catalog[kind],
    packages.filter(p=>p.kind===kind).map(({id,label})=>({id,label})));
});

test("reject unknown packages, incompatible versions, invalid options and broken dependencies",()=>{
  const plugin = install();
  const off = {...plugin,enabled:false};
  for (const patch of [
    {external:plugin},{constructor:plugin},{orbit:install("0.0.1")},{orbit:{...plugin,amount:300}},
    {orbit:{...plugin,enabled:1}},{orbit:{...plugin,image:"https://site/image.png"}},
    {flip:{...plugin,image:mediaUrl("a".repeat(36))}},{embedding:{...install("1.0.0"),amount:80}},
    {embedding:install("1.0.0"),orbit:plugin},{embedding:off,orbit:plugin},
    {transformer:off,embedding:off},{flip:off,glide:off},
  ]) assert.throws(()=>parsePlugins({...initialPlugins,...patch}));
  const {embedding,...rest} = initialPlugins;
  assert.throws(()=>parsePlugins({...rest,orbit:plugin}),/Embedding/);
  assert.deepEqual(parsePlugins({...initialPlugins,embedding:{...embedding,script:"untrusted"}}),initialPlugins);
});

test("publication synchronizes media, defaults and cookies with rollback on conflict or missing images",async()=>{
  const pixels = await sharp({create:{width:12,height:10,channels:3,background:"red"}}).png().toBuffer();
  const {id} = await storeImage(pixels,"orbit.png","场景");
  const draft = {...initialPlugins,orbit:{...install(),image:mediaUrl(id)}};
  const theme = defaultTheme(draft);
  theme.defaults.scene="orbit";
  const refs = ()=>queryMedia(new URLSearchParams()).items[0].refs;
  commit("plugins",0,draft,false);
  assert.equal(published("plugins"),undefined);
  assert.equal((await readImage(id,false)).status,404);
  assert.equal(refs()[0].ownerId,"orbit");
  assert.throws(()=>commit("theme",0,theme,true));
  commit("plugins",1,draft,true);
  assert.deepEqual(previousPlugins(),initialPlugins);
  assert.equal((await readImage(id,false)).status,200);
  assert.equal(refs().length,2);
  commit("theme",0,theme,true);
  assert.throws(()=>commit("plugins",1,initialPlugins,true),/其他窗口/);
  assert.throws(()=>commit("plugins",2,{...draft,embedding:install("1.0.0")},true),/Embedding/);
  assert.deepEqual(published("plugins"),draft);
  const disabled = {...draft,orbit:{...draft.orbit,enabled:false}};
  commit("plugins",2,disabled,false);
  assert.equal((await readImage(id,false)).status,200);
  commit("plugins",3,disabled,true);
  assert.deepEqual(previousPlugins(),draft);
  assert.equal((await readImage(id,false)).status,404);
  assert.equal(refs().length,1);
  await assert.rejects(manageMedia({ids:[id]},true),/引用/);
  const active = activePlugins(published("plugins"));
  assert.equal(active.orbit,undefined);
  const config = availableTheme(published("theme"),active);
  assert.equal(config.defaults.scene,"transformer");
  assert.deepEqual(parseTheme(config,active),config);
  assert.deepEqual(preferences('{"scene":"orbit"}',resolvePolicy(pluginCatalog(active),config)),{});
  commit("plugins",4,initialPlugins,true);
  assert.equal(refs().length,0);
  await manageMedia({ids:[id]},true);
  assert.throws(()=>commit("plugins",5,draft,true),/已删除/);
  assert.equal(edition("plugins",initialPlugins).revision,5);
  assert.deepEqual(previousPlugins(),disabled);
  assert.deepEqual(published("plugins"),initialPlugins);
});
