import { createHash } from "node:crypto";
import { countVisit, trafficRows } from "../storage/metrics.ts";
import { pageLinks } from "../storage/pages.ts";

export const dayMs = 86400000;
export const dayOf = (time:number)=>new Date(time+8*3600000).toISOString().slice(0,10);
const paths = ["/","/archive","/topics","/search","/about","/guestbook","/links","/rss"];
const sources = ["direct","internal","search","social","external"];

export function recordView(input:unknown,articleExists:(id:string)=>boolean,now=Date.now()) {
  const {path,source,session} = (input ?? {}) as Record<string,string>;
  if (typeof session!=="string" || !/^[\da-f]{32}$/.test(session) || !sources.includes(source) ||
      typeof path!=="string") return false;
  const id = path.match(/^\/articles\/([a-zA-Z0-9_-]{1,100})$/)?.[1];
  const custom = path.startsWith("/p/") && pageLinks().some(page=>page.id===path.slice(1));
  if (id ? !articleExists(id) : !paths.includes(path) && !custom) return false;
  const day = dayOf(now);
  const digest = createHash("sha256").update(day+session).digest("hex");
  return countVisit(digest,path,source,day,now,now-dayMs,dayOf(now-179*dayMs));
}

export function trafficReport(days:number,titles:Map<string,string>,now=Date.now()) {
  const start = dayOf(now-(days-1)*dayMs);
  const before = dayOf(now-(2*days-1)*dayMs);
  const end = dayOf(now);
  const {rows,sources,ranking} = trafficRows(start,before,end);
  const byDay = new Map(rows.map(r=>[r.day,r]));
  const series = Array.from({length:days},(_,i)=>{
    const day = dayOf(now-(days-i-1)*dayMs);
    const row = byDay.get(day);
    return {day,views:Number(row?.views ?? 0),sessions:Number(row?.sessions ?? 0),reads:Number(row?.reads ?? 0)};
  });
  const previous = rows.reduce((n,r)=>String(r.day)<start ? n+Number(r.views) : n,0);
  const top = ranking.filter(row=>titles.has(String(row.id))).slice(0,10)
    .map(row=>({id:row.id,title:titles.get(row.id)!,views:row.views}));
  return {series,previous,sources,ranking:top};
}
