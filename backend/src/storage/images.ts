import { pageSize, type MediaItem, type MediaPage } from "../contracts/media.ts";
import { database, hasDatabase } from "./database.ts";

export function imageByDigest(digest:string) {
  return database().prepare("SELECT id FROM media WHERE digest=?").get(digest);
}

export function insertImage(id:string,digest:string,name:string,group:string,originalSize:number,
  optimized:{info:{width:number;height:number};data:Buffer},thumb:Buffer) {
  return database().prepare(`INSERT INTO media(id,digest,name,category,alt,createdAt,width,height,originalSize,size,image,thumb)
    VALUES(?,?,?,?,'',?,?,?,?,?,?,?) ON CONFLICT(digest) DO NOTHING`).run(id,digest,name,group,Date.now(),
      optimized.info.width,optimized.info.height,originalSize,optimized.data.length,optimized.data,thumb).changes;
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
  const categories = db.prepare("SELECT DISTINCT category FROM media ORDER BY category").all().map(r=>String(r.category));
  const stats = db.prepare("SELECT count(*) AS total,coalesce(sum(size),0) AS bytes FROM media").get()!;
  return {items,categories,total:Number(stats.total),bytes:Number(stats.bytes),count,page};
}

export function removeImage(id:string) {
  const db = database();
  if (db.prepare("SELECT 1 FROM media_refs WHERE mediaId=?").get(id))
    throw new Error("所选图片仍有引用，请先解除草稿和线上引用。本次未删除任何图片。");
  return db.prepare("DELETE FROM media WHERE id=?").run(id).changes;
}

export function updateImage(id:string,category:string,metadata?:{name:string;alt:string}) {
  if (metadata) return database().prepare("UPDATE media SET name=?,category=?,alt=? WHERE id=?")
    .run(metadata.name,category,metadata.alt,id).changes;
  return database().prepare("UPDATE media SET category=? WHERE id=?").run(category,id).changes;
}

export function imageData(id:string,thumb:boolean,admin:boolean) {
  const row = hasDatabase() && database().prepare(`SELECT ${thumb ? "thumb" : "image"} AS data FROM media
    WHERE id=? AND (? OR EXISTS(SELECT 1 FROM media_refs WHERE mediaId=? AND version='published'))`)
    .get(id,+admin,id);
  return row ? row.data as Uint8Array : null;
}
