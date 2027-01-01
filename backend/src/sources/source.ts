import { publicArticle, externalArticles, localIssue, localArticle, localCatalog } from "../services/articlesService.ts";
import type { Article, ArticleSummary, Issue } from "../contracts/article.ts";
import { validImage } from "../domain/manuscript.ts";
import { parseReading } from "../domain/reading.ts";
import { hashedArticleId } from "../domain/articleId.ts";

export interface IssueSource {
  read(): Promise<Issue>;
}

export interface ArticleSource {
  read(id: string): Promise<Article | null>;
}

const valid = (v: unknown) => typeof v === "string" && v.trim().length > 0;

export function summary(a: ArticleSummary): ArticleSummary {
  const { id, title, summary, topic, date, author, category, tags } = a;
  if (![id,title,date,topic,summary].every(valid)
    || (author != null && !valid(author)) || (category != null && !valid(category))
    || (tags != null && (!Array.isArray(tags) || !tags.every(valid)))) {
    throw new Error("Invalid article summary");
  }
  const articleId = typeof a.articleId==="string" && /^[a-zA-Z0-9_-]{1,100}$/.test(a.articleId) ? a.articleId : hashedArticleId(id);
  return { id, articleId, title, summary, topic, date, author, cover:validImage(a.cover) ? a.cover : undefined, category:category ?? topic, tags:Array.from(new Set(tags)) };
}

// Preserve the original flat paragraphs contract for existing issue feeds.
function normalize(data: Article & { paragraphs?: string[] }): Article {
  const chapters = data.chapters ?? [{ id:"body", title:"正文", paragraphs:data.paragraphs }];
  if (!Array.isArray(chapters) || !chapters.length
    || !chapters.every(c => valid(c.title) && valid(c.id) && !/\s/.test(c.id)
      && Array.isArray(c.paragraphs) && c.paragraphs.length && c.paragraphs.every(valid)
      && (c.note == null || valid(c.note)) && (c.markdown==null || valid(c.markdown)))
    || new Set(chapters.map(c => c.id)).size !== chapters.length) {
    throw new Error("Invalid article data");
  }
  return { ...summary(data), chapters, ...(data.presentation!==undefined && {presentation:parseReading(data.presentation,true)}) };
}

export async function request(url: string) {
  return fetch(url, { signal: AbortSignal.timeout(4000), cache: "no-store" });
}

export class HttpIssueSource implements IssueSource {
  private readonly url:string;
  constructor(url:string) { this.url=url; }

  async read() {
    const response = await request(this.url);
    if (!response.ok) throw new Error(`Home API: ${response.status}`);
    const data: Issue = await response.json();
    if (![data.volume, data.year, data.title, data.intro].every(valid)
      || !Array.isArray(data.articles) || !data.articles.length) {
      throw new Error("Invalid issue data");
    }
    return { ...data, articles:data.articles.map(normalize) };
  }
}

export class HttpArticleSource implements ArticleSource {
  private readonly base:string;
  constructor(base:string) { this.base=base; }

  async read(id: string) {
    const response = await request(this.base.replace(/\/$/,"") + "/" + encodeURIComponent(id));
    if (response.status === 404) return null;
    if (!response.ok) throw new Error(`Article API: ${response.status}`);
    const article = normalize(await response.json());
    if (article.id !== id) throw new Error("Unexpected article id");
    return article;
  }
}

export async function loadIssue(): Promise<Issue> {
  return await remoteIssue() ?? localIssue();
}

export interface CatalogSource {
  read(): Promise<ArticleSummary[]>;
}

export class HttpCatalogSource implements CatalogSource {
  private readonly url:string;
  constructor(url:string) { this.url=url; }

  async read() {
    const response = await request(this.url);
    if (!response.ok) throw new Error(`Catalog API: ${response.status}`);
    const { articles } = await response.json();
    if (!Array.isArray(articles) || new Set(articles.map(a => a.id)).size !== articles.length)
      throw new Error("Invalid catalog");
    return articles.map(article => {
      if (!/^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(article.date))
        throw new Error("Invalid publication date");
      return summary(article);
    });
  }
}

export async function remoteIssue() {
  if (!process.env.ARKHEON_ISSUE_URL) return null;
  try {
    return await new HttpIssueSource(process.env.ARKHEON_ISSUE_URL).read();
  } catch (error) {
    console.warn("Home API unavailable, using local articles.",error);
    return null;
  }
}

export async function loadCatalog(issue=remoteIssue): Promise<ArticleSummary[]> {
  const url = process.env.ARKHEON_CATALOG_URL;
  if (url) {
    try {
      return await new HttpCatalogSource(url).read();
    } catch (error) {
      console.warn("Catalog API unavailable, using issue content.",error);
    }
  }
  const remote = await issue();
  return remote ? remote.articles.map(summary) : localCatalog();
}

export async function loadPublicArticle(key:string) {
  if (!externalArticles()) return publicArticle(key);
  let issue:ReturnType<typeof remoteIssue>|undefined;
  const readIssue = ()=>issue ??= remoteIssue();
  const catalog = await loadCatalog(readIssue);
  const entry = catalog.find(a=>a.articleId===key);
  const article = await loadArticle(entry?.id ?? key,readIssue);
  if (!article || (!entry && article.articleId!==key)) return null;
  return {...article,articleId:key};
}

export async function loadArticle(id: string,readIssue=remoteIssue): Promise<Article | null> {
  const base = process.env.ARKHEON_ARTICLE_URL;
  if (base) {
    try {
      return await new HttpArticleSource(base).read(id);
    } catch (error) {
      console.warn("Article API unavailable, using issue content.", error);
    }
  }
  const issue = await readIssue();
  return issue ? issue.articles.find(a=>a.id===id) ?? null : localArticle(id);
}
