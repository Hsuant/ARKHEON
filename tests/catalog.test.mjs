import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { packages } from "../backend/src/domain/plugins.ts";
import { themes, palettes } from "../backend/src/domain/palettes.ts";
import { scenes } from "../frontend/src/plugins/scene.ts";
import { motions } from "../frontend/src/plugins/motion/index.ts";

import { validateCatalog } from "../backend/src/domain/manifest.ts";
import { initialTheme, parseThemeDocument, parseThemePack, themeLibrary } from "../backend/src/domain/theme.ts";
import { selectedTheme, themePack } from "../backend/src/contracts/theme.ts";
import sample from "../frontend/src/themes/examples/arkheon-theme-minimal.json" with {type:"json"};

test("theme packages round-trip a single profile and reject executable or incompatible fields",()=>{
  const {info,profile}=parseThemePack(sample);
  const library=themeLibrary(initialTheme);
  library.imports={[info.id]:info};
  library.active=info.id;
  library.profiles[info.id]=profile;
  const saved=parseThemeDocument(library);
  assert.equal(selectedTheme(saved).design,"minimal");
  saved.profiles[info.id].logo="private";
  assert.deepEqual(themePack(saved),sample);
  for (const change of [
    p=>p.id="journal",p=>p.id="constructor",p=>p.api=2,p=>p.base="remote",p=>p.script="x",
    p=>p.config.css="x",p=>p.config.logo="x",p=>p.config.animated=true,p=>p.config.colors.sage.extra="x",
    p=>p.config.enabled.motion.push("missing"),
  ]) {
    const bad=structuredClone(sample);
    change(bad);
    assert.throws(()=>parseThemePack(bad));
  }
  library.imports[info.id]={...info,id:"mismatch"};
  assert.throws(()=>parseThemeDocument(library));
});

test("community manifests require supported capabilities, versions and acyclic dependencies",()=>{
  const candidate = {...packages[0],source:"community",optional:true,id:"demo"};
  assert.equal(validateCatalog([...packages,candidate]).at(-1).id,"demo");
  for (const patch of [{id:"flip"},{id:"constructor"},{api:2},{source:"untrusted"},{publisher:""},
    {script:"remote"},{optional:false},{versions:["99"]},{capabilities:["motion.transform"]},
    {capabilities:["scene.render","network"]},{requires:{id:"missing",version:"1.1.0"}}]) {
    assert.throws(()=>validateCatalog([...packages,{...candidate,...patch}]));
  }
  assert.throws(()=>validateCatalog([
    {...candidate,requires:{id:"other",version:"1.1.0"}},
    {...candidate,id:"other",requires:{id:"demo",version:"1.1.0"}},
  ]),/循环依赖/);
});

test("published plugin IDs and labels match the browser loaders",()=>{
  for (const [kind,registry] of [["scene",scenes],["motion",motions]]) {
    const expected = packages.filter(item=>item.kind===kind).map(({id,label})=>({id,label}));
    assert.deepEqual(registry.options(),expected);
  }
});

test("each theme has a palette and a stylesheet",()=>{
  const css = readFileSync(new URL("../frontend/src/themes/index.css",import.meta.url),"utf8");
  for (const {id} of themes) {
    assert.ok(palettes[id],id);
    assert.ok(css.includes('"./'+id+'.css"'),id);
  }
});

test("both applications lock the same Markdown parser",()=>{
  const version = side=>JSON.parse(readFileSync(new URL("../"+side+"/package-lock.json",import.meta.url),"utf8"))
    .packages["node_modules/marked"].version;
  assert.equal(version("frontend"),version("backend"));
});
