import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { availableTheme, catalog, initialTheme, parseTheme, themeLibrary } from "../../src/domain/theme.ts";
import { loadAppearance } from "../../src/sources/appearance.ts";
import { mediaUrl } from "../../src/contracts/media.ts";
import { preferences, resolvePolicy } from "../../src/domain/appearance.ts";
import { commit, edition, published, readingSettings } from "../../src/services/documentsService.ts";
import { database } from "../../src/storage/database.ts";
import { manageMedia, queryMedia, readImage, storeImage } from "../../src/services/mediaService.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-theme-"));
process.env.ARKHEON_DATA_DIR = dir;
after(()=>{
  database().close();
  rmSync(dir,{recursive:true});
});

test("theme fields accept only installed options, safe colors and bounded typography",()=>{
  assert.deepEqual(parseTheme(initialTheme),initialTheme);
  for (const change of [
    d=>d.defaults.theme="night",d=>d.enabled.theme=["sage"],d=>d.enabled.scene.push("unknown"),
    d=>d.enabled.motion=[],d=>d.colors.midnight.ink="url(/file)",d=>d.colors.sage.paper="#fff",
    d=>d.heading="__proto__",d=>d.body="unknown",d=>d.size=126,d=>d.margin=-1,
    d=>d.animated="false",d=>d.mirror=1,d=>d.logo="https://example.org/logo.png",
  ]) {
    const draft = structuredClone(initialTheme);
    change(draft);
    assert.throws(()=>parseTheme(draft));
  }
});

test("catalog changes replace removed options and supply new palettes",()=>{
  const previous = structuredClone(initialTheme);
  previous.enabled.scene = ["old","embedding"];
  previous.defaults.scene = "old";
  delete previous.colors.sage;
  const next = availableTheme(previous);
  assert.equal(next.defaults.scene,"embedding");
  assert.deepEqual(next.enabled.scene,["embedding"]);
  assert.deepEqual(next.colors.sage,initialTheme.colors.sage);
  assert.deepEqual(parseTheme(next),next);
});

test("publishing a theme enforces reader options, revision checks and independent draft and logo references",async()=>{
  const image = await sharp({create:{width:4,height:4,channels:3,background:"blue"}}).png().toBuffer();
  const {id} = await storeImage(image,"mark.png","标志");
  const draft = structuredClone(initialTheme);
  draft.defaults = {theme:"midnight",scene:"embedding",motion:"glide"};
  draft.enabled.theme = ["academia","midnight"];
  draft.colors.midnight.paper = "#211e32";
  draft.logo = mediaUrl(id);
  draft.mirror = true;
  draft.size = 115;
  draft.animated = false;
  const state = ()=>edition("theme",initialTheme);
  const refs = ()=>queryMedia(new URLSearchParams()).items[0].refs;
  commit("theme",0,draft,false);
  assert.deepEqual(state().draft,draft);
  assert.equal(published("theme"),undefined);
  assert.equal((await readImage(id,true)).status,404);
  assert.equal(refs()[0].owner,"theme");
  assert.throws(()=>commit("theme",0,initialTheme,true),/其他窗口/);
  await assert.rejects(manageMedia({ids:[id]},true),/引用/);
  commit("theme",1,draft,true);
  assert.deepEqual(published("theme"),draft);
  assert.equal(refs().length,2);
  assert.equal((await readImage(id,true)).status,200);
  const policy = resolvePolicy(catalog,published("theme"));
  assert.deepEqual(policy.defaults,draft.defaults);
  assert.deepEqual(preferences(JSON.stringify({theme:"sage",scene:"transformer"}),policy),{scene:"transformer"});
  commit("theme",2,initialTheme,false);
  assert.deepEqual(state().published,draft);
  assert.equal(refs()[0].version,"published");
  assert.equal((await readImage(id,true)).status,200);
  commit("theme",3,initialTheme,true);
  assert.equal((await readImage(id,true)).status,404);
  await manageMedia({ids:[id]},true);
  assert.throws(()=>commit("theme",4,draft,true),/已删除/);
  assert.equal(state().revision,4);
  assert.deepEqual(published("theme"),initialTheme);
});

test("legacy Journal, isolated theme drafts, capabilities and reversible publication",async()=>{
  const legacy = {...initialTheme,size:110,mirror:true};
  const revision = edition("theme",initialTheme).revision;
  commit("theme",revision,legacy,true);
  const library = themeLibrary(published("theme"));
  assert.equal(library.active,"journal");
  assert.deepEqual(library.profiles.journal,legacy);
  library.active="minimal";
  library.profiles.minimal.colors.sage.paper="#fafafa";
  library.profiles.minimal.defaults.theme="sage";
  assert.notEqual(library.profiles.journal.colors.sage.paper,"#fafafa");
  for (const change of [
    d=>d.active="constructor",d=>delete d.profiles.journal,d=>d.profiles.extra={},
    d=>d.profiles.journal.margin=99,d=>d.profiles.minimal.animated=true,
  ]) {
    const bad = structuredClone(library);
    change(bad);
    assert.throws(()=>commit("theme",revision+1,bad,true));
  }
  commit("theme",revision+1,library,false);
  assert.equal((await loadAppearance()).config.design,"journal");
  commit("theme",revision+2,library,true);
  const {config,policy} = await loadAppearance();
  assert.equal(config.design,"minimal");
  assert.equal(config.animated,false);
  assert.equal(policy.defaults.theme,"sage");
  assert.equal(config.colors.sage.paper,"#fafafa");
  assert.ok(!("profiles" in config));
  const article = {presentation:{template:"immersive",animated:true,toc:false}};
  assert.deepEqual(readingSettings(article),{...readingSettings(),template:"simple",animated:false,toc:false});
  const restored = themeLibrary(published("theme"));
  restored.active="journal";
  commit("theme",revision+3,restored,true);
  assert.deepEqual((await loadAppearance()).config,{...legacy,design:"journal"});
  assert.equal(readingSettings(article).template,"immersive");
  assert.equal(readingSettings(article).animated,true);
});

test("inactive theme logos stay private and restorable across draft changes",async()=>{
  const png = await sharp({create:{width:6,height:6,channels:3,background:"green"}}).png().toBuffer();
  const {id} = await storeImage(png,"minimal.png","单栏标志");
  const revision = edition("theme",initialTheme).revision;
  const library = themeLibrary(initialTheme);
  library.profiles.minimal.logo=mediaUrl(id);
  commit("theme",revision,library,true);
  assert.equal((await readImage(id,true)).status,404);
  commit("theme",revision+1,themeLibrary(initialTheme),false);
  await assert.rejects(manageMedia({ids:[id]},true),/引用/);
  const restored = themeLibrary(published("theme"));
  restored.active="minimal";
  commit("theme",revision+2,restored,true);
  assert.equal((await readImage(id,true)).status,200);
  commit("theme",revision+3,themeLibrary(initialTheme),true);
  await manageMedia({ids:[id]},true);
});
