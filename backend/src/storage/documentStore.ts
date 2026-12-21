import { database, hasDatabase, publicRead, invalidatePublic } from "./database.ts";
import { RevisionConflict } from "../domain/conflict.ts";
import type { Documents, DocumentName, Edition } from "../contracts/documents.ts";

export function published<K extends DocumentName>(name:K):Documents[K]|undefined {
  if (!hasDatabase()) return;
  return publicRead("document:"+name,()=>{
    const row = database().prepare("SELECT published FROM documents WHERE name=?").get(name);
    if (row?.published) return JSON.parse(String(row.published));
  });
}

export function edition<K extends DocumentName>(name:K,initial:Documents[K]):Edition<Documents[K]> {
  const row = database().prepare("SELECT * FROM documents WHERE name=?").get(name);
  return {
    draft:row ? JSON.parse(String(row.draft)) : initial,
    published:row?.published ? JSON.parse(String(row.published)) : initial,
    revision:Number(row?.revision ?? 0),
    savedAt:row ? Number(row.savedAt) : null,
    publishedAt:row?.publishedAt ? Number(row.publishedAt) : null,
  };
}

export function rememberPlugins(initial:Documents["plugins"]) {
  database().prepare(`INSERT OR REPLACE INTO plugin_rollback(singleton,snapshot)
    VALUES(1,COALESCE((SELECT published FROM documents WHERE name='plugins'),?))`).run(JSON.stringify(initial));
}

export function previousPlugins():Documents["plugins"]|undefined {
  const row = database().prepare("SELECT snapshot FROM plugin_rollback WHERE singleton=1").get();
  if (row) return JSON.parse(String(row.snapshot));
}

export function writeDocument(name:DocumentName,revision:number,parsed:Documents[DocumentName],publish:boolean,now:number) {
  const db = database();
  const json = JSON.stringify(parsed);
  const result = revision===0
    ? db.prepare(`INSERT OR IGNORE INTO documents (name,revision,draft,published,savedAt,publishedAt)
        VALUES (?,1,?,?,?,?)`).run(name,json,publish ? json : null,now,publish ? now : null)
    : db.prepare(`UPDATE documents SET draft=?,revision=revision+1,savedAt=?,
        published=COALESCE(?,published),publishedAt=COALESCE(?,publishedAt)
        WHERE name=? AND revision=?`).run(json,now,publish ? json : null,publish ? now : null,name,revision);
  if (publish) invalidatePublic("document:"+name);
  if (!result.changes) throw new RevisionConflict("内容已在其他窗口更新，请先复制当前修改，再刷新页面。");
}
