import { indexPost, indexedIds } from "./postIndex.ts";
import { database, hasDatabase, invalidatePublic, publicRead } from "./database.ts";
import { RevisionConflict } from "../domain/conflict.ts";
import type { Article, ArticleSummary } from "../contracts/article.ts";
import { pageInfo, pageSize } from "../contracts/catalog.ts";
import { tagList, type PostPage } from "../contracts/manuscript.ts";
import type { Draft, PostRow, Manuscript, PostVersion } from "../contracts/manuscript.ts";

export function publicationState(id:string) {
  const row = database().prepare("SELECT live IS NOT NULL AS active FROM posts WHERE id=?").get(id);
  return row && !!row.active;
}

export function storedSlug(articleId:string) {
  if (!hasDatabase()) return;
  return database().prepare("SELECT id FROM posts WHERE articleId=?").get(articleId)?.id as string|undefined;
}

export function storedArticle(id:string):Article|null|undefined {
  if (!hasDatabase()) return;
  return publicRead("article:"+id,()=>{
    const row = database().prepare("SELECT live,articleId FROM posts WHERE id=?").get(id);
    if (row) return row.live ? {...JSON.parse(String(row.live)),articleId:String(row.articleId)} as Article : null;
  });
}

export function storedCatalog() {
  const rows = hasDatabase() ? database().prepare(`SELECT i.id,p.articleId,i.summary AS meta
    FROM posts p JOIN post_index i ON p.id=i.id ORDER BY p.publishedAt DESC,p.id`).all() : [];
  return new Map<string,ArticleSummary|null>(rows.map(row=>[
    String(row.id),row.meta ? {...JSON.parse(String(row.meta)),articleId:row.articleId} : null,
  ]));
}

export function recentArticles(limit:number):Article[] {
  if (!hasDatabase()) return [];
  const rows = database().prepare(`SELECT live,articleId FROM posts WHERE publishedAt IS NOT NULL
    AND live IS NOT NULL ORDER BY publishedAt DESC LIMIT ?`).all(limit);
  return rows.map(row=>({...JSON.parse(String(row.live)),articleId:row.articleId}));
}

export function storedDraft(id:string):Draft|undefined {
  const row = database().prepare("SELECT draft,articleId,revision,live IS NOT NULL AS active,changed,savedAt FROM posts WHERE id=?").get(id);
  if (row) return {data:JSON.parse(String(row.draft)),articleId:String(row.articleId),revision:Number(row.revision),
    savedAt:Number(row.savedAt),live:!!row.active,changed:!!row.changed};
}

export function matchingIds(terms:string[]) {
  return hasDatabase() ? indexedIds(database(),terms) : new Set<string>();
}

function postRow(row:Record<string,unknown>):PostRow {
  return {...JSON.parse(String(row.meta)),articleId:row.articleId,revision:Number(row.revision),live:!!row.active,
    changed:!!row.changed,savedAt:Number(row.savedAt),cover:row.cover || undefined};
}

const columns = `p.articleId,p.revision,p.savedAt,p.changed,i.summary IS NOT NULL AS active,
  json_extract(i.summary,'$.cover') AS cover,i.editor AS meta`;
const tables = "posts p JOIN post_index i ON p.id=i.id";

export function savedRow(id:string) {
  return postRow(database().prepare(`SELECT ${columns} FROM ${tables} WHERE p.id=?`).get(id)!);
}

export function storedPage(params:URLSearchParams,seeds:PostRow[]):PostPage {
  const db = database();
  const status = "CASE WHEN i.summary IS NULL THEN 1 WHEN p.changed THEN 3 ELSE 2 END";
  const category = params.get("category") || "";
  const state = Number(params.get("state")) || 0;
  const query = params.get("q")?.trim().toLowerCase() || "";
  const counts = [0,0,0,0];
  const categories = new Set<string>(), topics = new Set<string>(), tags = new Set<string>();
  function collect(n:number,s:number,c:string,t:string,labels:string) {
    counts[0]+=n;
    counts[s]+=n;
    if (c) categories.add(c);
    if (t) topics.add(t);
    for (const tag of tagList(labels)) tags.add(tag);
  }
  for (const row of db.prepare(`SELECT count(*) AS n,${status} AS state,
    json_extract(i.editor,'$.category') AS category,json_extract(i.editor,'$.topic') AS topic,
    json_extract(i.editor,'$.tags') AS tags FROM ${tables}
    GROUP BY 2,3,4,5 ORDER BY max(p.savedAt) DESC`).iterate()) {
    collect(Number(row.n),Number(row.state),String(row.category),String(row.topic),String(row.tags));
  }
  // Untouched samples follow the saved rows and never shadow a stored revision.
  const exists = db.prepare("SELECT 1 FROM posts WHERE id=?");
  const extra = seeds.filter(row=>{
    if (exists.get(row.id)) return false;
    collect(1,2,row.category,row.topic,row.tags);
    return (!state || state===2) && (!category || category===row.category) &&
      [row.title,row.topic,row.id,row.tags,row.category,row.articleId].join(" ").toLowerCase().includes(query);
  });
  const where = `WHERE (?=0 OR ${status}=?) AND (?='' OR json_extract(i.editor,'$.category')=?)
    AND (?='' OR instr(i.searchable,?)>0 OR instr(p.articleId,?)>0)`;
  const args = [state,state,category,category,query,query,query];
  const n = Number(db.prepare(`SELECT count(*) AS n FROM ${tables} ${where}`).get(...args)!.n);
  const info = pageInfo(n+extra.length,params);
  const offset = (info.page-1)*pageSize;
  const items = db.prepare(`SELECT ${columns} FROM ${tables} ${where}
    ORDER BY p.savedAt DESC,p.id LIMIT ? OFFSET ?`).all(...args,pageSize,offset).map(postRow);
  items.push(...extra.slice(Math.max(0,offset-n),Math.max(0,offset+pageSize-n)));
  return {...info,items,counts,options:{category:[...categories],topic:[...topics],tags:[...tags]}};
}

export function publishedCover(id:string) {
  if (!hasDatabase()) return;
  return database().prepare("SELECT cover FROM posts WHERE id=? AND live IS NOT NULL").get(id)?.cover as Uint8Array|undefined;
}

export function postHistory(id:string):PostVersion[] {
  return database().prepare(`SELECT revision,savedAt,title,published FROM post_history
    WHERE id=? ORDER BY revision DESC`).all(id).map(row=>({
    revision:Number(row.revision),savedAt:Number(row.savedAt),title:String(row.title),published:!!row.published,
  }));
}

export function historicalDraft(id:string,revision:number):Manuscript|null {
  const row = database().prepare("SELECT draft FROM post_history WHERE id=? AND revision=?").get(id,revision);
  return row ? JSON.parse(String(row.draft)) : null;
}

type Revision = {
  articleId?:string;
  id:string; revision:number; initial:number; seed?:Manuscript; now:number; draft:string; data:Manuscript;
  live:Article|null; publish:boolean; keep:boolean; image:Buffer|null;
};

export function writeRevision(change:Revision) {
  const {id,revision,initial,now,draft,publish,keep,image} = change;
  const db = database();
  const next = revision+1;
  const live = change.live ? JSON.stringify(change.live) : null;
  let articleId = change.articleId;
  if (revision===initial) {
    // A numeric legacy slug must not be taken over by a later sequential ID.
    if (!articleId) {
      let candidate = Number(db.prepare("SELECT coalesce(max(seq),0)+1 AS n FROM post_index").get()!.n);
      const taken = db.prepare("SELECT 1 FROM posts WHERE id=? OR articleId=?");
      while (taken.get(String(candidate),String(candidate))) candidate++;
      articleId=String(candidate);
    } else if (db.prepare("SELECT 1 FROM posts WHERE id=?").get(articleId)) {
      throw new RevisionConflict("文章 ID 已用于旧版网址，请更改网址标识。");
    }
  }
  // Archive the outgoing snapshot inside the same optimistic write transaction.
  if (revision>initial) {
    db.prepare(`INSERT INTO post_history SELECT id,revision,savedAt,json_extract(draft,'$.title'),1-changed,draft
      FROM posts WHERE id=? AND revision=?`).run(id,revision);
  }
  const result = revision===initial
    ? db.prepare(`INSERT OR IGNORE INTO posts(id,revision,savedAt,draft,live,publishedAt,changed,cover,articleId)
        VALUES(?,?,?,?,?,?,?,?,?)`)
        .run(id,next,now,draft,live,publish ? now : null,+!publish,publish ? image : null,articleId!)
    : db.prepare(`UPDATE posts SET revision=?,savedAt=?,draft=?,changed=?,
      live=CASE WHEN ? THEN live ELSE ? END, publishedAt=CASE WHEN ? THEN publishedAt ELSE ? END,
      cover=CASE WHEN ? THEN cover ELSE ? END WHERE id=? AND revision=?`)
      .run(next,now,draft,+!publish,+keep,live,+keep,publish ? now : null,+keep,image,id,revision);
  if (!result.changes) throw new RevisionConflict("网址已使用或版本已更新，请检查标识或刷新后重试。");
  if (revision===initial && change.seed) {
    db.prepare("INSERT INTO post_history VALUES(?,?,0,?,1,?)").run(id,revision,change.seed.title,JSON.stringify(change.seed));
  }
  if (revision>20) db.prepare("DELETE FROM post_history WHERE id=? AND revision<=?").run(id,revision-20);
  indexPost(db,change.data,next,keep && revision!==initial ? undefined : change.live);
  if (!keep) {
    invalidatePublic("article:"+id);
    invalidatePublic("issue");
    invalidatePublic("catalog");
  }
}
