import { mediaId, type MediaUse } from "../contracts/media.ts";
import { database } from "./database.ts";

export type ImageRef = {slot:string;url:string};

// Call within the same transaction as the owning document's revision update.
export function replaceMediaRefs(source:Omit<MediaUse,"slot">,images:ImageRef[]) {
  const {owner,ownerId,version,title} = source;
  const db = database();
  db.prepare("DELETE FROM media_refs WHERE owner=? AND ownerId=? AND version=?").run(owner,ownerId,version);
  const insert = db.prepare(`INSERT OR IGNORE INTO media_refs(owner,ownerId,version,title,slot,mediaId)
    SELECT ?,?,?,?,?,id FROM media WHERE id=?`);
  const seen = new Set<string>();
  for (const {slot,url} of images) {
    const id = mediaId(url);
    if (!id && !url.startsWith("/api/media/")) continue;
    if (seen.has(slot+":"+id)) continue;
    if (!id || !insert.run(owner,ownerId,version,title,slot,id).changes)
      throw new Error("引用的媒体已删除或地址无效，请重新选择图片。");
    seen.add(slot+":"+id);
  }
}
