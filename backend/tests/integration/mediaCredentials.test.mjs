import test, { after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { mediaConfig, writeMediaConfig } from "../../src/storage/mediaConfig.ts";

const dir = mkdtempSync(join(tmpdir(),"arkheon-credentials-"));
after(()=>rmSync(dir,{recursive:true}));
process.env.ARKHEON_DATA_DIR = dir;
const file = join(dir,"media-storage.json");
const keyFile = join(dir,"keys","media.key");
process.env.ARKHEON_MEDIA_KEY_FILE = keyFile;
const config = {revision:3,target:"local",directory:"",bucket:"demo",region:"us-east-1",endpoint:"",
  accessKey:"example-access",secretKey:"example-secret"};
const raw = ()=>readFileSync(file,"utf8");

test("server credentials and local-only settings require no on-disk key",()=>{
  const empty = {...config,accessKey:"",secretKey:""};
  writeMediaConfig(empty);
  assert.deepEqual(mediaConfig(),empty);
  assert.ok(!existsSync(keyFile));
});

test("legacy credentials are upgraded in place and survive restart with fresh nonces on save",()=>{
  writeFileSync(file,JSON.stringify(config));
  process.env.ARKHEON_MEDIA_KEY_FILE = join(file,"unwritable.key");
  assert.throws(mediaConfig,/保存失败/);
  assert.equal(raw(),JSON.stringify(config));
  assert.deepEqual(readdirSync(dir),["media-storage.json"]);
  process.env.ARKHEON_MEDIA_KEY_FILE = keyFile;
  assert.deepEqual(mediaConfig(),config);
  const first = raw();
  assert.doesNotMatch(first,/example-access|example-secret|accessKey|secretKey/);
  assert.equal(readFileSync(keyFile).length,32);
  assert.equal(raw(),first);
  const child = spawnSync(process.execPath,["--input-type=module","-e",`
    import {mediaConfig} from "${new URL("../../src/storage/mediaConfig.ts",import.meta.url)}";
    const config=mediaConfig();
    if (config.accessKey!=="example-access" || config.secretKey!=="example-secret") process.exit(1);
  `],{encoding:"utf8"});
  assert.equal(child.status,0,child.stderr);
  writeMediaConfig(config);
  assert.notEqual(raw(),first);
  assert.deepEqual(mediaConfig(),config);
});

test("missing keys, wrong keys and tampering never overwrite encrypted credentials or expose secrets",()=>{
  writeMediaConfig(config);
  const original = raw(), key = readFileSync(keyFile);
  function rejected() {
    const before = raw();
    assert.throws(mediaConfig,err=>/解密/.test(err.message) && !/example-access|example-secret/.test(err.message));
    assert.equal(raw(),before);
  }
  rmSync(keyFile);
  rejected();
  assert.throws(()=>writeMediaConfig(config),/保存失败/);
  assert.equal(raw(),original);
  assert.ok(!existsSync(keyFile));
  writeFileSync(keyFile,randomBytes(32));
  rejected();
  writeFileSync(keyFile,key);
  const saved = JSON.parse(original);
  writeFileSync(file,JSON.stringify({...saved,endpoint:"https://other.example"}));
  rejected();
  const bytes = Buffer.from(saved.credentials,"base64");
  bytes[bytes.length-1]^=1;
  writeFileSync(file,JSON.stringify({...saved,credentials:bytes.toString("base64")}));
  rejected();
  writeFileSync(file,original);
  assert.deepEqual(mediaConfig(),config);
});
