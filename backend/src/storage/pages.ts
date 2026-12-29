import { database, hasDatabase, publicRead, invalidatePublic } from "./database.ts";
import { pageDefaults, customPage, type PageSnapshot, type PageConfig, type PageLink } from "../contracts/pages.ts";
import { RevisionConflict } from "../domain/conflict.ts";

export function pageEdition(id:string):PageSnapshot {
  const row = database().prepare("SELECT draft,published,revision FROM pages WHERE id=?").get(id);
  const published = row?.published ? JSON.parse(String(row.published)) : customPage(id) ? null : pageDefaults(id);
  return {draft:row ? JSON.parse(String(row.draft)) : pageDefaults(id),published,revision:Number(row?.revision ?? 0)};
}

export function customPages() {
  return database().prepare(`SELECT id,json_extract(draft,'$.title') AS title,published IS NOT NULL AS live
    FROM pages WHERE id LIKE 'p/%' ORDER BY savedAt DESC`).all();
}

export function pageLinks():PageLink[] {
  if (!hasDatabase()) return [];
  return publicRead("pageLinks",()=>database().prepare(`SELECT id,json_extract(published,'$.title') AS title,
    json_extract(published,'$.navigation') AS navigation FROM pages
    WHERE id LIKE 'p/%' AND published IS NOT NULL ORDER BY rowid`).all()
    .map(row=>({id:String(row.id),title:String(row.title),navigation:!!row.navigation})));
}

export function livePage(id:string):PageConfig|null {
  const fallback = customPage(id) ? null : pageDefaults(id);
  if (!hasDatabase()) return fallback;
  return publicRead("page:"+id,()=>{
    const row = database().prepare("SELECT published FROM pages WHERE id=?").get(id);
    if (!row?.published) return fallback;
    const config:PageConfig = JSON.parse(String(row.published));
    config.before=config.before.filter(b=>b.visible!==false);
    config.after=config.after.filter(b=>b.visible!==false);
    return config;
  });
}

export function writePage(id:string,revision:number,snapshot:PageSnapshot,publish:boolean) {
  const db = database(), now=Date.now();
  const draft = JSON.stringify(snapshot.draft), live = snapshot.published && JSON.stringify(snapshot.published);
  const result = revision===0 ? db.prepare(`INSERT OR IGNORE INTO pages(id,draft,published,revision,savedAt,publishedAt)
    VALUES(?,?,?,1,?,?)`).run(id,draft,publish ? live : null,now,publish ? now : null) :
    db.prepare(`UPDATE pages SET draft=?,revision=revision+1,savedAt=?,
      published=CASE WHEN ? THEN ? ELSE published END,publishedAt=CASE WHEN ? THEN ? ELSE publishedAt END
      WHERE id=? AND revision=?`).run(draft,now,+publish,live,+publish,live ? now : null,id,revision);
  if (!result.changes) throw new RevisionConflict("页面已在其他窗口更新或地址已被使用，请刷新后重试。");
  if (publish) {
    invalidatePublic("page:"+id);
    if (customPage(id)) invalidatePublic("pageLinks");
  }
}
