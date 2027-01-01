import type { DatabaseSync } from "node:sqlite";
import type { Article } from "../contracts/article.ts";
import type { Manuscript } from "../contracts/manuscript.ts";
import { searchText } from "../domain/match.ts";
import { hashedArticleId } from "../domain/articleId.ts";

// Stable integer keys for FTS even when posts is vacuumed. Only live text is indexed.
export function preparePostIndex(db:DatabaseSync) {
  db.exec(`
    CREATE INDEX IF NOT EXISTS posts_published ON posts(publishedAt DESC);
    CREATE TABLE IF NOT EXISTS post_index (
      seq INTEGER PRIMARY KEY, id TEXT UNIQUE NOT NULL REFERENCES posts(id),
      revision INTEGER NOT NULL, editor TEXT NOT NULL, summary TEXT, searchable TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS posts_saved ON posts(savedAt DESC,id);
    CREATE VIRTUAL TABLE IF NOT EXISTS post_search USING fts5(body, tokenize='trigram case_sensitive 1');
  `);
  db.exec("BEGIN IMMEDIATE");
  try {
    if (!db.prepare("SELECT 1 FROM pragma_table_info('posts') WHERE name='articleId'").get())
      db.exec("ALTER TABLE posts ADD COLUMN articleId TEXT");
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS posts_article_id ON posts(articleId)");
    const assign = db.prepare("UPDATE posts SET articleId=? WHERE id=?");
    for (const row of db.prepare("SELECT id FROM posts WHERE articleId IS NULL").all())
      assign.run(hashedArticleId(String(row.id)),row.id);
    if (db.prepare("PRAGMA user_version").get()!.user_version===0) {
      const update = db.prepare("UPDATE post_index SET searchable=? WHERE seq=?");
      for (const row of db.prepare("SELECT seq,editor FROM post_index").iterate())
        update.run(editorText(JSON.parse(String(row.editor))),row.seq);
      db.exec("PRAGMA user_version=1");
    }
    const missing = db.prepare(`SELECT p.id,p.draft,p.live,p.revision FROM posts p
      LEFT JOIN post_index i ON i.id=p.id WHERE i.revision IS NOT p.revision`);
    for (const row of missing.iterate()) {
      indexPost(db,JSON.parse(String(row.draft)),Number(row.revision),row.live ? JSON.parse(String(row.live)) : null);
    }
    db.exec("COMMIT");
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}

function editorText({title,topic,tags,category}:Manuscript) {
  return [title,topic,tags,category].join(" ").toLowerCase();
}

export function indexPost(db:DatabaseSync,draft:Manuscript,revision:number,live:Omit<Article,"articleId">|null|undefined) {
  const {id,title,topic,category,tags,date} = draft;
  const row = db.prepare(`INSERT INTO post_index(id,revision,editor,searchable) VALUES (?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET revision=excluded.revision,editor=excluded.editor,searchable=excluded.searchable RETURNING seq`)
    .get(id,revision,JSON.stringify({id,title,topic,category,tags,date}),editorText(draft))!;
  if (live===undefined) return; // Saving an existing draft leaves its publication untouched.
  db.prepare("DELETE FROM post_search WHERE rowid=?").run(row.seq);
  let summary = null;
  if (live) {
    const {chapters,presentation,...meta} = live;
    summary = JSON.stringify(meta);
    db.prepare("INSERT INTO post_search(rowid,body) VALUES (?,?)").run(row.seq,searchText(live));
  }
  db.prepare("UPDATE post_index SET summary=? WHERE seq=?").run(summary,row.seq);
}

export function indexedIds(db:DatabaseSync,terms:string[]) {
  const phrases:string[] = [], short:string[] = [];
  for (const term of terms) {
    ([...term].length>=3 ? phrases : short).push(term);
  }
  // Only existence matters here. Byte search avoids counting UTF-8 characters.
  const clauses = short.map(()=>"instr(CAST(body AS BLOB),CAST(? AS BLOB))>0");
  const values = [...short];
  if (phrases.length) {
    clauses.push("post_search MATCH ?");
    values.push(phrases.map(t=>'"'+t.replaceAll('"','""')+'"').join(" AND "));
  }
  const rows = db.prepare(`SELECT i.id FROM post_search JOIN post_index i ON i.seq=post_search.rowid
    WHERE ${clauses.join(" AND ")}`).all(...values);
  return new Set(rows.map(row=>String(row.id)));
}
