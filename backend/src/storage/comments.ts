import { database, transaction } from "./database.ts";
import { pageSize, type Comment, type CommentFilter, type Discussion, type Queue, type Status } from "../contracts/comments.ts";
import { matchesFilter, spam } from "../domain/commentFilter.ts";

const fields = "id,name,text,createdAt,pinned,parent,ownerReplyTo";
const root = "article=? AND status='approved' AND parent IS NULL";
// Use the same visibility rule for counts, previews and subsequent pages.
const visibleReplies = `(SELECT r.*,t.name replyToName FROM comments r
  LEFT JOIN comments t ON t.id=r.ownerReplyTo
  WHERE r.status='approved' AND r.parent IS NOT NULL AND (r.ownerReplyTo IS NULL OR t.status='approved'))`;
const child = `SELECT ${fields},replyToName FROM ${visibleReplies} WHERE article=? AND parent=?`;

function visibleRoot(article:string,id:number) {
  return database().prepare("SELECT 1 FROM comments WHERE "+root+" AND id=?").get(article,id);
}

export function replies(article:string,parent:number,after:number) {
  if (!visibleRoot(article,parent)) return null;
  return database().prepare(child+" AND id>? ORDER BY id LIMIT ?")
    .all(article,parent,after,pageSize) as Comment[];
}

export function discussion(article:string,oldest:boolean,offset:number):Discussion {
  const db = database();
  const {threads,total} = db.prepare(`SELECT count(*) threads, count(*) + coalesce(sum(
    (SELECT count(*) FROM ${visibleReplies} WHERE parent=c.id)),0) total
    FROM comments c WHERE ${root}`).get(article) as {threads:number;total:number};
  const rows = db.prepare(`SELECT ${fields},NULL replyToName,(SELECT count(*) FROM ${visibleReplies}
    WHERE parent=c.id) replyCount FROM comments c
    WHERE ${root} ORDER BY pinned DESC,id ${oldest ? "ASC" : "DESC"} LIMIT ? OFFSET ?`)
    .all(article,pageSize,offset) as (Comment & {replyCount:number})[];
  const preview = db.prepare(child+" ORDER BY id LIMIT 2");
  return {threads,total,items:rows.map(row=>({...row,
    replies:row.replyCount ? preview.all(article,row.id) as Comment[] : [],
  }))};
}

function commentFilter():CommentFilter {
  return database().prepare("SELECT revision,words FROM comment_filter WHERE id=1").get() as CommentFilter|undefined
    ?? {revision:0,words:""};
}

export function saveFilter(revision:number,words:string) {
  const db = database();
  const result = revision===0
    ? db.prepare("INSERT INTO comment_filter(id,revision,words) VALUES(1,1,?) ON CONFLICT(id) DO NOTHING").run(words)
    : db.prepare("UPDATE comment_filter SET words=?,revision=revision+1 WHERE id=1 AND revision=?").run(words,revision);
  if (result.changes) return {revision:revision+1,words};
}

const duplicateKey = (value:string)=>value.normalize("NFKC").toLowerCase().replace(/\s+/gu," ");

export function submitComment(article:string,title:string,name:string,text:string,parent:number|null) {
  return transaction(()=>{
    const db = database();
    const now = Date.now();
    if (parent && !visibleRoot(article,parent)) return "missing";
    const {words} = commentFilter();
    if (matchesFilter(words,name) || matchesFilter(words,text) || spam(text,name)) return "filtered";
    const author = duplicateKey(name), message = duplicateKey(text);
    const long = Array.from(message).length>=32;
    let total=0, perArticle=0, perName=0, copies=0;
    // The recent index and the global minute limit bound this window to 300 reader posts.
    const recent = db.prepare("SELECT name,text,article,parent,createdAt FROM comments WHERE createdAt>? AND ownerReplyTo IS NULL");
    for (const row of recent.iterate(now-300000)) {
      const sameName = duplicateKey(String(row.name))===author;
      if ((sameName || long) && duplicateKey(String(row.text))===message) {
        if (sameName && row.article===article && row.parent===parent) return "duplicate";
        if (long && ++copies>=2) return "duplicate";
      }
      if (Number(row.createdAt)>now-60000) {
        total++;
        if (row.article===article) perArticle++;
        if (sameName) perName++;
      }
    }
    if (total>=60 || perArticle>=20 || perName>=5) return "limited";
    return Number(db.prepare("INSERT INTO comments(article,title,parent,name,text,createdAt,status) VALUES(?,?,?,?,?,?,'approved')")
      .run(article,title,parent,name,text,now).lastInsertRowid);
  });
}

export function reviewQueue(status:Status,offset:number):Omit<Queue,"enabled"> {
  const db = database();
  const counts = {pending:0,approved:0,hidden:0};
  for (const row of db.prepare("SELECT status,count(*) n FROM comments GROUP BY status").all())
    counts[row.status as Status] = Number(row.n);
  const items = db.prepare(`SELECT c.*,p.name parentName,p.status parentStatus,t.name replyToName,t.status targetStatus
    FROM comments c LEFT JOIN comments p ON p.id=c.parent LEFT JOIN comments t ON t.id=c.ownerReplyTo
    WHERE c.status=? ORDER BY c.id DESC LIMIT ? OFFSET ?`)
    .all(status,pageSize,offset) as Queue["items"];
  return {counts,items,filter:commentFilter()};
}

export function replyArticle(id:number) {
  return database().prepare("SELECT article FROM comments WHERE id=? AND ownerReplyTo IS NULL")
    .get(id)?.article as string|undefined;
}

export function ownerReply(id:number,revision:number,article:string,text:string) {
  return transaction(()=>{
    const db = database();
    const target = db.prepare(`SELECT coalesce(parent,id) root FROM comments WHERE id=? AND revision=?
      AND article=? AND status='approved' AND ownerReplyTo IS NULL`).get(id,revision,article);
    if (!target || (target.root!==id && !visibleRoot(article,Number(target.root)))) return false;
    if (matchesFilter(commentFilter().words,text)) return "filtered";
    db.prepare("UPDATE comments SET revision=revision+1 WHERE id=?").run(id);
    db.prepare(`INSERT INTO comments(article,title,parent,name,text,createdAt,status,ownerReplyTo)
      SELECT article,title,coalesce(parent,id),'ARKHEON',?,?,'approved',id FROM comments WHERE id=?`)
      .run(text,Date.now(),id);
    return true;
  });
}

export function moderate(id:number,revision:number,action:string) {
  const db = database();
  const where = " WHERE id=? AND revision=?";
  if (action==="delete") return db.prepare("DELETE FROM comments"+where).run(id,revision).changes;
  const pin = action==="pin" || action==="unpin";
  if (pin) return db.prepare("UPDATE comments SET pinned=?, revision=revision+1"+where+
    " AND status='approved' AND parent IS NULL").run(Number(action==="pin"),id,revision).changes;
  return db.prepare("UPDATE comments SET status=?, pinned=0, revision=revision+1"+where)
    .run(action==="approve" ? "approved" : "hidden",id,revision).changes;
}
