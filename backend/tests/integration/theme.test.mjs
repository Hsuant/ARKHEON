import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp from "sharp";
import { availableTheme, catalog, initialTheme, parseTheme } from "../../src/domain/theme.ts";
import { mediaUrl } from "../../src/contracts/media.ts";
import { preferences, resolvePolicy } from "../../src/domain/appearance.ts";
import { commit, edition, published } from "../../src/services/documentsService.ts";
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
  assert.equal(readImage(id,true).status,404);
  assert.equal(refs()[0].owner,"theme");
  assert.throws(()=>commit("theme",0,initialTheme,true),/其他窗口/);
  assert.throws(()=>manageMedia({ids:[id]},true),/引用/);
  commit("theme",1,draft,true);
  assert.deepEqual(published("theme"),draft);
  assert.equal(refs().length,2);
  assert.equal(readImage(id,true).status,200);
  const policy = resolvePolicy(catalog,published("theme"));
  assert.deepEqual(policy.defaults,draft.defaults);
  assert.deepEqual(preferences(JSON.stringify({theme:"sage",scene:"transformer"}),policy),{scene:"transformer"});
  commit("theme",2,initialTheme,false);
  assert.deepEqual(state().published,draft);
  assert.equal(refs()[0].version,"published");
  assert.equal(readImage(id,true).status,200);
  commit("theme",3,initialTheme,true);
  assert.equal(readImage(id,true).status,404);
  manageMedia({ids:[id]},true);
  assert.throws(()=>commit("theme",4,draft,true),/已删除/);
  assert.equal(state().revision,4);
  assert.deepEqual(published("theme"),initialTheme);
});
