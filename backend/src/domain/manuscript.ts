import type { Article } from "../contracts/article.ts";
import { parseReading } from "./reading.ts";
import { parseMarkdown } from "./markdown.ts";
import { validImage } from "../contracts/links.ts";
export { validImage };

import { tagList, type Manuscript } from "../contracts/manuscript.ts";
export * from "../contracts/manuscript.ts";

export function fromArticle(a:Article):Manuscript {
  const markdown = a.chapters.map(c=>"## "+c.title+" {#"+c.id+"}\n\n"+c.paragraphs.join("\n\n")
    +(c.note ? "\n\n> [!note] "+c.note : "")).join("\n\n");
  return {id:a.id,title:a.title,author:a.author ?? "",summary:a.summary,date:a.date,topic:a.topic,
    category:a.category ?? a.topic,tags:a.tags?.join(", ") ?? "",cover:a.cover ?? "",markdown,...(a.presentation && {presentation:a.presentation})};
}

export function validateDraft(input:Manuscript) {
  const fields = ["id","title","summary","date","author","topic","category","tags","markdown","cover"] as const;
  if (!input || fields.some(k=>typeof input[k]!=="string")) throw new Error("文章格式有误。");
  if (!/^[a-z0-9][a-z0-9_-]{0,79}$/.test(input.id)) throw new Error("网址标识限 1–80 位小写字母、数字、短横线和下划线，首位需为字母或数字。");
  if (input.cover && !validImage(input.cover) && !/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+=*$/.test(input.cover))
    throw new Error("请上传图片或填写站内路径、HTTP(S) 图片地址。");
  const data:Manuscript = Object.fromEntries(fields.map(k=>[k,input[k]])) as Omit<Manuscript,"presentation">;
  if (input.presentation!==undefined) {
    const settings = parseReading(input.presentation,true);
    if (Object.keys(settings).length) data.presentation=settings;
  }
  return data;
}

export function compileArticle(data:Manuscript,cover:string):Article {
  const {id,date} = data;
  const title = data.title.trim(), topic = data.topic.trim() || data.category.trim();
  if (!title || !topic) throw new Error("发布前请填写标题和专题或分类。");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0,10)!==date) throw new Error("请选择有效的文章日期。");
  const chapters = parseMarkdown(data.markdown).map(({id,title,paragraphs,markdown,note})=>
    ({id,title,paragraphs,markdown:markdown.trim(),note}));
  if (!chapters.length || chapters.some(c=>!c.title || !c.paragraphs.length))
    throw new Error("请填写正文，并确保每章都有标题和内容。");
  return {id,title,topic,date,category:data.category.trim() || topic,author:data.author.trim() || undefined,
    tags:tagList(data.tags),summary:data.summary.trim() || chapters[0].paragraphs[0].slice(0,120),
    cover:cover || undefined,chapters,...(data.presentation && {presentation:data.presentation})};
}
