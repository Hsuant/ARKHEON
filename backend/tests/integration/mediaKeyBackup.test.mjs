import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { randomBytes, randomUUID } from "node:crypto";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { database } from "../../src/storage/database.ts";
import { mediaConfig, writeMediaConfig } from "../../src/storage/mediaConfig.ts";
import { authenticate, setPassword } from "../../src/services/authService.ts";
import { cookieName } from "../../src/http/access.ts";
import { route } from "../../src/http/router.ts";

test("key backups require reauthentication, verify the encrypted site, and preserve destination keys",async t=>{
  const dir = mkdtempSync(join(tmpdir(),"arkheon-backup-"));
  const file = join(dir,"key");
  process.env.ARKHEON_DATA_DIR = join(dir,"data");
  process.env.ARKHEON_MEDIA_KEY_FILE = file;
  t.after(()=>{ database().close(); rmSync(dir,{recursive:true}); });
  const initial = randomUUID(), password = randomUUID(), passphrase = randomUUID();
  await setPassword(initial);
  const {token} = await authenticate("admin",initial,{username:"writer",password,confirm:password});
  const config = {revision:2,target:"s3",directory:"",endpoint:"",bucket:"demo",region:"us-east-1",
    accessKey:randomUUID(),secretKey:randomUUID()};
  writeMediaConfig(config);
  const original = readFileSync(file);
  const url = "http://api.local/admin/api/storage";
  const headers = {cookie:cookieName+"="+token};
  const post = (input,auth=headers)=>route(new Request(url,{method:"POST",headers:auth,
    body:JSON.stringify({revision:0,action:input.backup ? "restoreKey" : "backupKey",input:{password,passphrase,...input}})}));
  assert.equal((await post({},{})).status,401);
  assert.equal((await post({password:initial})).status,422);
  assert.equal((await post({passphrase:password})).status,422);
  assert.equal((await post({passphrase:"a".repeat(20)})).status,422);
  const response = await post({});
  assert.equal(response.status,200);
  assert.match(response.headers.get("cache-control"),/no-store/);
  const {backup} = await response.json();
  for (const value of [config.accessKey,config.secretKey,original.toString("base64"),passphrase,password])
    assert.ok(!backup.includes(value));
  assert.notEqual((await (await post({})).json()).backup,backup);
  rmSync(file);
  assert.deepEqual(await (await route(new Request(url,{headers}))).json(),{needsKey:true});
  const tampered = backup.slice(0,60)+(backup[60]==="A" ? "B" : "A")+backup.slice(61);
  for (const input of [{backup,passphrase:randomUUID()},{backup:tampered},{backup:"invalid"}]) {
    assert.equal((await post(input)).status,422);
    assert.equal(existsSync(file),false);
  }
  assert.equal((await post({backup})).status,200);
  assert.deepEqual(readFileSync(file),original);
  assert.deepEqual(mediaConfig(),config);
  const local = randomBytes(32);
  writeFileSync(file,local);
  assert.equal((await post({backup})).status,200);
  assert.deepEqual(readFileSync(file),local);
  assert.deepEqual(mediaConfig(),{...config,revision:3});
  assert.equal((await post({backup})).status,422);
  assert.deepEqual(readFileSync(file),local);
  assert.deepEqual(mediaConfig(),{...config,revision:3});
});
