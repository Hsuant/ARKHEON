import { logActivity } from "../storage/activity.ts";
import { randomUUID } from "node:crypto";
import { hashedArticleId } from "../domain/articleId.ts";
import { published } from "../storage/documentStore.ts";
import { compileArticle, fromArticle, validateDraft } from "../domain/manuscript.ts";
import { articleImages } from "../domain/markdown.ts";
import { transaction, publicRead } from "../storage/database.ts";
import { replaceMediaRefs } from "../storage/mediaRefs.ts";
import { matchingIds, publicationState, storedArticle, storedPostKey, storedCatalog, recentArticles, storedDraft, storedPage, savedRow, writeRevision } from "../storage/posts.ts";
import { matchArticle } from "../domain/match.ts";
import { siteContent } from "../storage/content.ts";
import type { Article, ArticleSummary, Issue } from "../contracts/article.ts";
import type { Draft, Manuscript, PostAction, PostRow } from "../contracts/manuscript.ts";
export { publishedCover, postHistory, historicalDraft } from "../storage/posts.ts";
export type { PostAction };

const seedState = {revision:1,live:true,changed:false,savedAt:0};

function readContent() {
  const sample = siteContent<Issue>("issue",{volume:"01",year:"",title:"个人博客",intro:"记录与分享。",articles:[]});
  const backlist = siteContent<Article[]>("backlist",[]);
  const seeds = new Map<string,Article>([...sample.articles,...backlist].map(a=>[a.id,{...a,articleId:hashedArticleId(a.id)}]));
  const rows:PostRow[] = Array.from(seeds,([id,a])=>({
    ...seedState,id,articleId:a.articleId,title:a.title,category:a.category ?? a.topic,
    topic:a.topic,date:a.date,tags:a.tags?.join(", ") ?? "",
  }));
  return {sample,seeds,rows};
}

let content:ReturnType<typeof readContent>|undefined;
const localContent = ()=>content ??= readContent();

export function externalArticles() {
  return !!(process.env.ARKHEON_ARTICLE_URL || process.env.ARKHEON_ISSUE_URL ||
    process.env.ARKHEON_CATALOG_URL);
}

export function isPublished(id:string) {
  return publicationState(id) ?? localContent().seeds.has(id);
}

export function postKey(articleId:string) {
  return storedPostKey(articleId) ?? [...localContent().seeds.values()].find(article=>article.articleId===articleId)?.id;
}

export function publicArticle(articleId:string) {
  const key = postKey(articleId);
  return key ? localArticle(key) : null;
}

export function localArticle(id:string):Article|null {
  const stored = storedArticle(id);
  return stored===undefined ? localContent().seeds.get(id) ?? null : stored;
}

export function localCatalog():ArticleSummary[] {
  return publicRead("catalog",buildCatalog);
}

function buildCatalog():ArticleSummary[] {
  const stored = storedCatalog();
  const items = Array.from(stored.values()).filter(item=>item!==null);
  for (const [id,{chapters,...meta}] of localContent().seeds) {
    if (!stored.has(id)) items.push(meta);
  }
  return items;
}

export function matchingArticles(terms:string[]) {
  const ids = matchingIds(terms);
  for (const [id,seed] of localContent().seeds) {
    if (localArticle(id)===seed && matchArticle(seed,terms)) ids.add(id);
  }
  return ids;
}

export function localIssue():Issue {
  return publicRead("issue",buildIssue);
}

function buildIssue():Issue {
  const {sample} = localContent();
  const limit = 6;
  const articles = recentArticles(limit);
  for (const seed of sample.articles) {
    if (articles.length===limit) break;
    if (articles.some(a=>a.id===seed.id)) continue;
    const live = localArticle(seed.id);
    if (live) articles.push(live);
  }
  if (!articles.length) {
    const first = localCatalog()[0];
    if (first) articles.push(localArticle(first.id)!);
  }
  return {...sample,year:sample.year || String(new Date().getFullYear()),articles};
}

export function readDraft(id:string):Draft|null {
  const stored = storedDraft(id);
  if (stored) return stored;
  const seed = localContent().seeds.get(id);
  return seed ? {...seedState,articleId:seed.articleId,data:fromArticle(seed)} : null;
}

export function postPage(params:URLSearchParams) {
  return storedPage(params,localContent().rows);
}

export function savePost(input:Manuscript,revision:number,action:PostAction) {
  const data = validateDraft(input);
  const {id} = data;
  if (!Number.isSafeInteger(revision) || !["publish","draft","withdraw"].includes(action))
    throw new Error("无效的文章操作。");
  const now = Date.now();
  const next = revision+1;
  const draft = JSON.stringify(data);
  if (Buffer.byteLength(draft)>900000) throw new Error("稿件和封面合计不能超过 900 KB。");
  let image:Buffer|null = null;
  let url = data.cover;
  if (url.startsWith("data:")) {
    image = Buffer.from(url.split(",")[1],"base64");
    if (image.length>450000 || image.toString("ascii",8,12)!=="WEBP") throw new Error("封面格式或大小有误。");
    url = "/api/covers/"+id+"?v="+next;
  }
  const publish = action==="publish", keep = action==="draft";
  const publishedArticle = publish ? compileArticle(data,url) : null;
  const seed = localContent().seeds.get(id);
  const live = publishedArticle ?? (keep ? seed ?? null : null);
  return transaction(()=>{
    const method = revision===0 ? published("settings")?.idMethod ?? "uuid" : undefined;
    const articleId = seed?.articleId ?? (method==="uuid" ? randomUUID() : method==="sha256" ? hashedArticleId(randomUUID()) : undefined);
    writeRevision({id,articleId,revision,initial:seed ? 1 : 0,seed:seed && revision===1 ? fromArticle(seed) : undefined,now,draft,data,live,publish,keep,image});
    const owner = {owner:"article" as const,ownerId:id,title:data.title.trim() || "未命名文章"};
    replaceMediaRefs({...owner,version:"draft"},articleImages(data.cover,[data.markdown]));
    if (!keep) replaceMediaRefs({...owner,version:"published"},publishedArticle ?
      articleImages(url,publishedArticle.chapters.map(c=>c.markdown ?? "")) : []);
    logActivity("articles",publish ? "发布文章" : keep ? "保存稿件" : "撤回文章",owner.title);
    const item = savedRow(id);
    return {revision:next,savedAt:now,changed:!publish,articleId:item.articleId,item};
  });
}
