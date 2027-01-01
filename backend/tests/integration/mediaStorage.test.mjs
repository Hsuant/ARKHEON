import test, { after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { once } from "node:events";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { database, databasePath } from "../../src/storage/database.ts";
import { cleanupMedia, manageMedia, migrateMedia, queryMedia, readImage, storeImage } from "../../src/services/mediaService.ts";
import { manageStorage, storageState } from "../../src/services/mediaSettings.ts";
import { setTimeout as delay } from "node:timers/promises";

const dir = mkdtempSync(join(tmpdir(),"arkheon-storage-"));
process.env.ARKHEON_DATA_DIR = dir;
process.env.ARKHEON_MEDIA_KEY_FILE = join(dir,"private-keys","media.key");
process.env.ARKHEON_MEDIA_DIR = join(dir,"private");
process.env.ARKHEON_MEDIA_STORAGE = "local";
after(()=>{
  database().close();
  rmSync(dir,{recursive:true});
});

test("legacy blobs and categories survive upgrade, failed migration and verified retry",async()=>{
  const old = new DatabaseSync(databasePath()), id = randomUUID();
  old.exec(`CREATE TABLE media(id TEXT PRIMARY KEY,digest TEXT UNIQUE,name TEXT,category TEXT,alt TEXT,
    createdAt INTEGER,width INTEGER,height INTEGER,originalSize INTEGER,size INTEGER,image BLOB NOT NULL,thumb BLOB NOT NULL)`);
  old.prepare("INSERT INTO media VALUES(?, 'digest','test','旧图库','',0,1,1,5,5,?,?)")
    .run(id,Buffer.from("image"),Buffer.from("thumb"));
  old.close();
  assert.ok(queryMedia(new URLSearchParams()).categories.includes("旧图库"));
  const check = async()=>{
    assert.equal((await readImage(id,false)).status,404);
    assert.equal(await (await readImage(id,false,true)).text(),"image");
    assert.equal(await (await readImage(id,true,true)).text(),"thumb");
  };
  await check();
  const folder = process.env.ARKHEON_MEDIA_DIR;
  process.env.ARKHEON_MEDIA_DIR = databasePath();
  await assert.rejects(migrateMedia());
  await check();
  process.env.ARKHEON_MEDIA_DIR = folder;
  assert.equal(await migrateMedia(),1);
  assert.equal(await migrateMedia(),0);
  await check();
  assert.equal(database().prepare("SELECT length(image)+length(thumb) AS bytes FROM media").get().bytes,0);
  await manageMedia({ids:[id]},true);
});

test("S3 uploads stay private, partial writes roll back and failed deletes can be retried",async t=>{
  const objects = new Map();
  let rejectThumb = true, rejectDelete = false, corruptThumb = false, reads = 0;
  const server = createServer(async(req,res)=>{
    const key = req.url.split("?")[0];
    if (!req.headers.authorization || !key.startsWith("/test-bucket/media/")) return res.writeHead(403).end();
    if (req.method==="PUT") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      if (rejectThumb && key.endsWith(".thumb.webp")) return res.writeHead(403).end();
      objects.set(key,Buffer.concat(chunks));
    } else if (req.method==="DELETE") {
      if (rejectDelete) return res.writeHead(403).end();
      objects.delete(key);
    } else {
      reads++;
      return res.end(corruptThumb && key.endsWith(".thumb.webp") ? "broken" : objects.get(key));
    }
    res.end();
  });
  server.listen(0,"127.0.0.1");
  await once(server,"listening");
  t.after(()=>server.close());
  Object.assign(process.env,{ARKHEON_MEDIA_STORAGE:"s3",ARKHEON_S3_BUCKET:"test-bucket",
    ARKHEON_S3_ENDPOINT:"http://127.0.0.1:"+server.address().port,AWS_REGION:"us-east-1",
    AWS_ACCESS_KEY_ID:"example",AWS_SECRET_ACCESS_KEY:"example"});
  const bytes = await sharp({create:{width:10,height:10,channels:3,background:"pink"}}).png().toBuffer();
  await assert.rejects(storeImage(bytes,"test.png",""));
  assert.equal(objects.size,0);
  assert.equal(queryMedia(new URLSearchParams()).total,0);
  rejectThumb = false;
  const {id} = await storeImage(bytes,"test.png","");
  assert.equal(objects.size,2);
  process.env.ARKHEON_MEDIA_STORAGE = "local";
  assert.equal((await readImage(id,false)).status,404);
  assert.equal(reads,0);
  const res = await readImage(id,false,true);
  assert.equal((await sharp(await res.arrayBuffer()).metadata()).format,"webp");
  assert.equal(await migrateMedia(),1);
  process.env.ARKHEON_MEDIA_STORAGE = "s3";
  corruptThumb = true;
  await assert.rejects(migrateMedia(),/校验失败/);
  const thumb = await readImage(id,true,true);
  assert.equal((await sharp(await thumb.arrayBuffer()).metadata()).format,"webp");
  corruptThumb = false;
  assert.equal(await migrateMedia(),1);
  rejectDelete = true;
  await manageMedia({ids:[id]},true);
  assert.equal((await readImage(id,false,true)).status,404);
  assert.equal(objects.size,2);
  rejectDelete = false;
  assert.equal(await cleanupMedia(),0);
  assert.equal(objects.size,0);

  await t.test("admin storage probes are isolated, settings persist and background transfers resume",async()=>{
    process.env.ARKHEON_MEDIA_STORAGE="local";
    delete process.env.ARKHEON_S3_ENDPOINT;
    const {id} = await storeImage(bytes,"local.png","");
    const input = {target:"s3",bucket:"test-bucket",region:"us-east-1",accessKey:"admin-access",secretKey:"admin-secret",
      endpoint:"http://127.0.0.1:"+server.address().port};
    const probe = await manageStorage("test",0,input);
    assert.equal(probe.target,"local");
    assert.equal(probe.revision,0);
    assert.equal(objects.size,0);
    rejectThumb = true;
    await assert.rejects(manageStorage("save",0,input),/测试失败/);
    assert.equal(storageState().target,"local");
    rejectThumb = false;
    const saved = await manageStorage("save",0,input);
    assert.equal(saved.target,"s3");
    assert.equal(saved.hasCredentials,true);
    assert.doesNotMatch(JSON.stringify(saved),/admin-access|admin-secret/);
    assert.doesNotMatch(readFileSync(join(dir,"media-storage.json"),"utf8"),/admin-access|admin-secret/);
    await manageStorage("test",1,{...input,accessKey:"",secretKey:""});
    await assert.rejects(manageStorage("save",0,input),/刷新/);
    await assert.rejects(manageStorage("save",1,{target:"local",directory:join(dir,"other")}),/原目录/);
    await assert.rejects(manageStorage("test",1,{...input,endpoint:"https://other.example",accessKey:"",secretKey:""}),/密钥/);
    const waitForMigration = async()=>{
      for (let i=0;i<200 && storageState().migration.running;i++) await delay(10);
      assert.equal(storageState().migration.running,false);
    };
    corruptThumb = true;
    const started = await manageStorage("migrate",1);
    assert.equal(started.migration.total,1);
    await assert.rejects(manageStorage("migrate",1),/迁移/);
    await waitForMigration();
    assert.match(storageState().migration.error,/中断/);
    assert.equal(storageState().counts.local,1);
    corruptThumb = false;
    await manageStorage("migrate",1);
    await waitForMigration();
    assert.equal(storageState().counts.s3,1);
    assert.equal(storageState().migration.done,1);
    const local = await manageStorage("save",1,{target:"local",directory:join(dir,"other")});
    assert.equal(local.target,"local");
    assert.equal((await readImage(id,false,true)).status,200);
    await manageStorage("migrate",2);
    await waitForMigration();
    assert.equal(storageState().counts.local,1);
    assert.equal((await readImage(id,true,true)).status,200);
  });
});
