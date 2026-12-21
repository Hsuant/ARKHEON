import test from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import ts from "typescript";

test("source and tests only use local files and declared dependencies",()=>{
  const pkg = JSON.parse(readFileSync("package.json","utf8"));
  const deps = {...pkg.dependencies,...pkg.devDependencies};
  for (const version of Object.values(deps)) assert.doesNotMatch(version,/^(file|workspace|link):/);
  for (const root of ["src","tests"]) {
    for (const name of readdirSync(root,{recursive:true})) {
      if (!/\.(?:[jt]sx?|mjs|css)$/.test(name)) continue;
      const file = join(root,name);
      const source = readFileSync(file,"utf8");
      const imports = name.endsWith(".css")
        ? [...source.matchAll(/@import\s+["']([^"']+)/g)].map(m=>m[1])
        : ts.preProcessFile(source,true,true).importedFiles.map(m=>m.fileName);
      for (const path of imports) {
        if (path.startsWith("node:")) continue;
        if (!path.startsWith(".")) {
          const dep = path.split("/").slice(0,path.startsWith("@") ? 2 : 1).join("/");
          assert.ok(Object.hasOwn(deps,dep),file+" imports undeclared "+path);
          continue;
        }
        const dir = relative(".",resolve(dirname(file),path)).split(sep)[0];
        assert.ok(dir==="src" || dir===root,file+" imports "+path);
      }
    }
  }
});

test("only storage executes SQL and domain rules stay independent",()=>{
  for (const name of readdirSync("src",{recursive:true})) {
    if (!name.endsWith(".ts")) continue;
    const source = readFileSync(join("src",name),"utf8");
    if (name.split(sep)[0]==="storage") {
      assert.doesNotMatch(source,/from "(marked|sharp|\.\.\/(content|services|http)\/[^"]+)"/,name);
      continue;
    }
    assert.doesNotMatch(source,/node:sqlite|\.prepare\s*\(/,name);
    if (["domain","contracts"].includes(name.split(sep)[0]))
      assert.doesNotMatch(source,/\.\.\/(storage|services|http|stats|sources)\//,name);
  }
});
