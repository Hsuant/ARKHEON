import test from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { databasePath } from "../../src/storage/database.ts";

test("new and existing installations use a site-local path unless explicitly configured",context=>{
  const cwd = process.cwd();
  const configured = process.env.ARKHEON_DATA_DIR;
  const temp = mkdtempSync(join(tmpdir(),"arkheon-path-"));
  context.after(()=>{
    process.chdir(cwd);
    if (configured===undefined) delete process.env.ARKHEON_DATA_DIR;
    else process.env.ARKHEON_DATA_DIR = configured;
    rmSync(temp,{recursive:true,force:true});
  });
  process.chdir(temp);
  delete process.env.ARKHEON_DATA_DIR;
  assert.equal(databasePath(),resolve(".arkheon","site.sqlite"));
  mkdirSync(".arkheon");
  const legacy = resolve(".arkheon","site.sqlite");
  writeFileSync(legacy,"");
  assert.equal(databasePath(),legacy);
  process.env.ARKHEON_DATA_DIR = "custom";
  assert.equal(databasePath(),resolve("custom","site.sqlite"));
});
