import { database, transaction } from "./database.ts";
import type { Report } from "../contracts/dashboard.ts";

export function countVisit(digest:string,path:string,source:string,day:string,now:number,expire:number,oldest:string) {
  const db = database();
  return transaction(()=>{
    const prev = db.prepare("SELECT target,last,hits FROM visit_keys WHERE digest=?").get(digest);
    if (prev && (Number(prev.hits)>=1000 || (prev.target===path && now-Number(prev.last)<2000))) return false;
    db.prepare(`INSERT INTO visit_keys VALUES(?,?,?,1) ON CONFLICT(digest)
      DO UPDATE SET target=excluded.target,last=excluded.last,hits=hits+1`).run(digest,path,now);
    db.prepare(`INSERT INTO traffic VALUES(?,?,?,1,?) ON CONFLICT(day,target,source)
      DO UPDATE SET views=views+1,sessions=sessions+excluded.sessions`).run(day,path,source,prev ? 0 : 1);
    if (!prev) {
      db.prepare("DELETE FROM visit_keys WHERE last<?").run(expire);
      db.prepare("DELETE FROM traffic WHERE day<?").run(oldest);
    }
    return true;
  });
}

export function trafficRows(start:string,before:string,end:string) {
  const db = database();
  const rows = db.prepare(`SELECT day,sum(views) AS views,sum(sessions) AS sessions,
    sum(CASE WHEN target LIKE '/articles/%' THEN views ELSE 0 END) AS reads
    FROM traffic WHERE day BETWEEN ? AND ? GROUP BY day`).all(before,end);
  const sources = db.prepare(`SELECT source,sum(views) AS views FROM traffic WHERE day BETWEEN ? AND ?
    GROUP BY source ORDER BY views DESC,source`).all(start,end) as Report["sources"];
  const ranking = db.prepare(`SELECT substr(target,11) AS id,sum(views) AS views FROM traffic
    WHERE day BETWEEN ? AND ? AND target LIKE '/articles/%' GROUP BY target ORDER BY views DESC,id`)
    .all(start,end) as {id:string;views:number}[];
  return {rows,sources,ranking};
}

export function dashboardStats() {
  const db = database();
  const posts = db.prepare("SELECT count(*) AS drafts FROM posts WHERE live IS NULL OR changed=1").get()!;
  const media = db.prepare("SELECT count(*) AS count,coalesce(sum(size),0) AS bytes FROM media").get()!;
  const activity = db.prepare("SELECT at,area,action,detail FROM activity ORDER BY id DESC LIMIT 8").all() as Report["activity"];
  const storage = db.prepare("SELECT page_count*page_size AS bytes FROM pragma_page_count(),pragma_page_size()").get()!;
  return {drafts:Number(posts.drafts),media:{count:Number(media.count),bytes:Number(media.bytes)},
    activity,bytes:Number(storage.bytes)};
}
