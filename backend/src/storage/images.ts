import { pageSize, type MediaItem, type MediaPage } from "../contracts/media.ts";
import { database, hasDatabase } from "./database.ts";

export function imageByDigest(digest:string) {
  return database().prepare("SELECT id FROM media WHERE digest=?").get(digest);
}

export function addCategory(name:string) {
  return database().prepare("INSERT OR IGNORE INTO media_categories(name) VALUES(?)").run(name).changes;
}

export function removeCategory(name:string) {
  return database().prepare(`DELETE FROM media_categories WHERE name=? AND name<>'未分类'
    AND NOT EXISTS (SELECT 1 FROM media WHERE category=?)`).run(name,name).changes;
}

export function insertImage(id:string,digest:string,name:string,group:string,originalSize:number,
  info:{width:number;height:number;size:number},storage:string) {
  const inserted = database().prepare(`INSERT INTO media(id,digest,name,category,alt,createdAt,width,height,originalSize,size,image,thumb,storage)
    VALUES(?,?,?,?,'',?,?,?,?,?,X'',X'',?) ON CONFLICT(digest) DO NOTHING`).run(id,digest,name,group,Date.now(),
      info.width,info.height,originalSize,info.size,storage).changes;
  if (inserted) addCategory(group);
  return inserted;
}

export function queryMedia(params:URLSearchParams):MediaPage {
  const db = database();
  const category = params.get("category"), usage = params.get("usage");
  const filters:string[] = [], args:string[] = [];
  if (category) { filters.push("category=?"); args.push(category); }
  const q = params.get("q")?.trim();
  if (q) {
    filters.push("instr(lower(name||' '||alt||' '||category),lower(?))>0");
    args.push(q);
  }
  const any = "EXISTS (SELECT 1 FROM media_refs r WHERE r.mediaId=m.id)";
  const published = "EXISTS (SELECT 1 FROM media_refs r WHERE r.mediaId=m.id AND r.version='published')";
  if (usage==="unused") filters.push("NOT "+any);
  if (usage==="public") filters.push(published);
  if (usage==="draft") filters.push(any+" AND NOT "+published);
  const where = filters.length ? " WHERE "+filters.join(" AND ") : "";
  const count = Number(db.prepare("SELECT count(*) AS n FROM media m"+where).get(...args)!.n);
  const page = Math.max(1,Math.min(Math.floor(Number(params.get("page"))) || 1,Math.ceil(count/pageSize)));
  const rows = db.prepare(`SELECT id,name,category,alt,width,height,originalSize,size,createdAt,
    (SELECT json_group_array(json_object('title',title,'owner',owner,'ownerId',
      CASE WHEN owner='article' AND version='published' THEN (SELECT p.articleId FROM posts p WHERE p.id=r.ownerId)
      ELSE ownerId END,'slot',slot,'version',version))
     FROM media_refs r WHERE r.mediaId=m.id) AS refs
    FROM media m ${where} ORDER BY createdAt DESC,id LIMIT ? OFFSET ?`).all(...args,pageSize,(page-1)*pageSize);
  const items = rows.map(row=>({...row,refs:JSON.parse(String(row.refs))})) as MediaItem[];
  const categories = db.prepare("SELECT name FROM media_categories ORDER BY name").all().map(r=>String(r.name));
  const stats = db.prepare("SELECT count(*) AS total,coalesce(sum(size),0) AS bytes FROM media").get()!;
  return {items,categories,total:Number(stats.total),bytes:Number(stats.bytes),count,page};
}

export function removeImage(id:string) {
  const db = database();
  if (db.prepare("SELECT 1 FROM media_refs WHERE mediaId=?").get(id))
    throw new Error("所选图片仍有引用，请先解除草稿和线上引用。本次未删除任何图片。");
  db.prepare("INSERT INTO media_cleanup SELECT id,storage FROM media WHERE id=? AND storage<>'sqlite'").run(id);
  return db.prepare("DELETE FROM media WHERE id=?").run(id).changes;
}

export function pendingCleanup() {
  return database().prepare("SELECT id,storage FROM media_cleanup").all();
}

export function deferCleanup(id:string,storage:string) {
  database().prepare("INSERT OR IGNORE INTO media_cleanup VALUES(?,?)").run(id,storage);
}

export function finishCleanup(id:string) {
  database().prepare("DELETE FROM media_cleanup WHERE id=?").run(id);
}

export function updateImage(id:string,category:string,metadata?:{name:string;alt:string}) {
  if (metadata) return database().prepare("UPDATE media SET name=?,category=?,alt=? WHERE id=?")
    .run(metadata.name,category,metadata.alt,id).changes;
  return database().prepare("UPDATE media SET category=? WHERE id=?").run(category,id).changes;
}

export function imageData(id:string,thumb:boolean,admin:boolean) {
  const row = hasDatabase() && database().prepare(`SELECT storage,${thumb ? "thumb" : "image"} AS data FROM media
    WHERE id=? AND (? OR EXISTS(SELECT 1 FROM media_refs WHERE mediaId=? AND version='published'))`)
    .get(id,+admin,id);
  return row ? {storage:String(row.storage),data:row.data as Uint8Array} : null;
}

export function imagesToMigrate(target:string) {
  return database().prepare("SELECT id,storage FROM media WHERE storage<>?").all(target);
}

export function storageCounts() {
  const counts = {local:0,s3:0,sqlite:0};
  for (const row of database().prepare("SELECT storage,count(*) AS n FROM media GROUP BY storage").all())
    counts[row.storage as keyof typeof counts] = Number(row.n);
  return counts;
}

export function storageInUse(storage:string) {
  return !!database().prepare(`SELECT 1 FROM media WHERE storage=? UNION ALL
    SELECT 1 FROM media_cleanup WHERE storage=? LIMIT 1`).get(storage,storage);
}

export function switchStorage(id:string,source:string,target:string) {
  return database().prepare("UPDATE media SET storage=?,image=X'',thumb=X'' WHERE id=? AND storage=?")
    .run(target,id,source).changes;
}
