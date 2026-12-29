import { loadArticle, loadCatalog, remoteIssue, request, summary } from "./source.ts";
import type { ArticleSummary } from "../contracts/article.ts";
import { matchArticle, type SearchHit } from "../domain/match.ts";
import { matchesFilters, optionsFor, paginate, readFilters } from "../contracts/catalog.ts";
import { externalArticles, matchingArticles, localArticle, localCatalog } from "../services/articlesService.ts";
import { keywords } from "../contracts/keywords.ts";

export interface SearchSource {
  search(query:string): Promise<SearchHit[]>;
}

export class HttpSearchSource implements SearchSource {
  private readonly url:string;
  constructor(url:string) { this.url=url; }

  async search(query:string): Promise<SearchHit[]> {
    const url = new URL(this.url);
    url.searchParams.set("q",query);
    const response = await request(url.toString());
    if (!response.ok) throw new Error(`Search API: ${response.status}`);
    const { articles } = await response.json();
    if (!Array.isArray(articles) || new Set(articles.map(a => a.id)).size!==articles.length)
      throw new Error("Invalid search results");
    return articles.map((item:SearchHit) => {
      const {excerpt,chapterId,chapterTitle} = item;
      if (typeof excerpt!=="string" || (chapterId!=null && typeof chapterId!=="string")
        || (chapterTitle!=null && typeof chapterTitle!=="string")) throw new Error("Invalid search hit");
      return {...summary(item),excerpt,chapterId,chapterTitle};
    });
  }
}

function ranked<T extends ArticleSummary>(rows:T[],terms:string[]) {
  const rank = (a:ArticleSummary) => terms.filter(t=>a.title.toLowerCase().includes(t)).length;
  return rows.sort((a,b)=>rank(b)-rank(a) || b.date.localeCompare(a.date));
}

function localResults(catalog:ArticleSummary[],terms:string[]) {
  const ids = matchingArticles(terms);
  return ranked(catalog.filter(a=>ids.has(a.id)),terms);
}

function localHits(rows:ArticleSummary[],terms:string[]) {
  const hits:SearchHit[] = [];
  for (const row of rows) {
    const article = localArticle(row.id);
    // A concurrent publisher may have changed or withdrawn an indexed result.
    const hit = article && matchArticle(article,terms);
    if (hit) hits.push(hit);
  }
  return hits;
}

export async function localSearch(query:string) {
  const catalog = localCatalog();
  if (!query) return catalog.map(a=>({...a,excerpt:a.summary}));
  const terms = keywords(query);
  return localHits(localResults(catalog,terms),terms);
}

async function searchContents(catalog:ArticleSummary[], query:string, read:(id:string)=>ReturnType<typeof loadArticle>) {
  const terms = keywords(query);
  const hits:SearchHit[] = [];
  let incomplete = false;
  // Limit concurrent requests when a separate article service supplies the text.
  for (let i=0;i<catalog.length;i+=4) {
    const batch = await Promise.all(catalog.slice(i,i+4).map(a=>read(a.id)));
    for (const article of batch) {
      if (!article) { incomplete=true; continue; }
      const hit = matchArticle(article,terms);
      if (hit) hits.push(hit);
    }
  }
  return { hits:ranked(hits,terms), incomplete };
}

export async function searchSite(query:string,params=new URLSearchParams(),size?:number) {
  let issue:ReturnType<typeof remoteIssue>|undefined;
  const readIssue = ()=>issue ??= remoteIssue();
  const catalog = await loadCatalog(readIssue);
  const local = !externalArticles();
  let hits:SearchHit[]|undefined;
  let incomplete = false;
  const url = process.env.ARKHEON_SEARCH_URL;
  if (query && url) {
    try {
      hits = await new HttpSearchSource(url).search(query);
      if (local) {
        const published = new Set(localCatalog().map(a=>a.id));
        hits = hits.filter(hit=>published.has(hit.id));
      }
    } catch (error) {
      console.warn("Search API unavailable, using content source.",error);
    }
  }
  if (query && !hits && !local) {
    ({hits,incomplete} = await searchContents(catalog,query,id=>loadArticle(id,readIssue)));
  }
  const options = optionsFor(hits ? [...catalog,...hits] : catalog);
  const filters = readFilters(params,options);
  const terms = keywords(query);
  if (hits) {
    const {items,...page} = paginate(hits.filter(row=>matchesFilters(row,filters)),params,size);
    const ids = new Map(catalog.map(a=>[a.id,a.articleId]));
    return {...page,options,filters,hits:items.map(hit=>({...hit,articleId:ids.get(hit.id) ?? hit.articleId})),incomplete};
  }
  const rows = query ? localResults(catalog,terms) : catalog;
  const {items,...page} = paginate(rows.filter(row=>matchesFilters(row,filters)),params,size);
  // Fetch full text only for the visible page, even for very common keywords.
  const results = query ? localHits(items,terms) : items.map(row=>({...row,excerpt:row.summary}));
  return {...page,options,filters,hits:results,incomplete:results.length!==items.length};
}
