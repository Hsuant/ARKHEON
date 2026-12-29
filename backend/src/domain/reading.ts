import { initialReading, type ReadingConfig, type ReadingLinks } from "../contracts/reading.ts";
import type { ArticleSummary } from "../contracts/article.ts";

export function parseReading(input:unknown):ReadingConfig;
export function parseReading(input:unknown,partial:true):Partial<ReadingConfig>;
export function parseReading(input:unknown,partial=false) {
  if (!input || typeof input!=="object" || Array.isArray(input) ||
      (!partial && Object.keys(input).length!==Object.keys(initialReading).length))
    throw new Error("文章页面设置不完整。");
  for (const [key,value] of Object.entries(input)) {
    if (!Object.hasOwn(initialReading,key) || (key==="template"
      ? value!=="immersive" && value!=="simple" : typeof value!=="boolean"))
      throw new Error("请检查阅读模板和文章显示选项。");
  }
  return input as Partial<ReadingConfig>;
}

export function readingLinks(catalog:ArticleSummary[],id:string,config:ReadingConfig):ReadingLinks {
  const rows = [...catalog].sort((a,b)=>b.date.localeCompare(a.date));
  const index = rows.findIndex(a=>a.id===id);
  const current = rows[index];
  if (!current) return {related:[]};
  const link = (a:ArticleSummary)=>({id:a.articleId ?? a.id,title:a.title});
  const related = config.related ? rows.filter(a=>a.id!==id && (a.topic===current.topic ||
    a.tags?.some(tag=>current.tags?.includes(tag)))).slice(0,3).map(link) : [];
  return {related,previous:config.adjacent && rows[index+1] ? link(rows[index+1]) : undefined,
    next:config.adjacent && rows[index-1] ? link(rows[index-1]) : undefined};
}
