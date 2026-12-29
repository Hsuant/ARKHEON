import type { ArticleSummary } from "./article.ts";

export type CatalogView = "archive" | "topics";
export type Filters = { date:string; category:string; tags:string[] };

const distinct = (values:string[]) => Array.from(new Set(values));

export function optionsFor(articles: ArticleSummary[]) {
  return {
    dates:distinct(articles.flatMap(a => [a.date.slice(0,4),a.date.slice(0,7)])).sort().reverse(),
    categories:distinct(articles.map(a => a.category ?? a.topic)),
    tags:distinct(articles.flatMap(a => a.tags ?? [])),
  };
}

export function readFilters(params: URLSearchParams, options: ReturnType<typeof optionsFor>): Filters {
  const date = params.get("date") ?? "";
  const category = params.get("category") ?? "";
  return {
    date:options.dates.includes(date) ? date : "",
    category:options.categories.includes(category) ? category : "",
    tags:distinct(params.getAll("tag")).filter(tag => options.tags.includes(tag)),
  };
}

export function filterQuery(filters: Filters) {
  const params = new URLSearchParams();
  if (filters.date) params.set("date",filters.date);
  if (filters.category) params.set("category",filters.category);
  filters.tags.forEach(tag => params.append("tag",tag));
  return params.toString();
}

export function matchesFilters(a:ArticleSummary, filters:Filters) {
  return a.date.startsWith(filters.date)
    && (!filters.category || (a.category ?? a.topic) === filters.category)
    && filters.tags.every(tag => a.tags?.includes(tag));
}

export function groupedArticles(articles:ArticleSummary[], filters:Filters, view:CatalogView) {
  const groups = new Map<string,ArticleSummary[]>();
  const rows = articles.filter(a => matchesFilters(a,filters))
    .sort((a,b) => b.date.localeCompare(a.date));
  for (const a of rows) {
    const key = view === "archive" ? a.date.slice(0,4) : a.topic;
    if (!groups.has(key)) groups.set(key,[]);
    groups.get(key)!.push(a);
  }
  return { groups, count:rows.length };
}

export type PageInfo = {page:number; pages:number; total:number};
export type CatalogPage<T> = PageInfo & {
  items:T[]; options:ReturnType<typeof optionsFor>; filters:Filters;
};

export const pageSize = 24;
export function pageInfo(total:number,params:URLSearchParams,size=pageSize) {
  const pages = Math.max(1,Math.ceil(total/size));
  const page = Math.min(pages,Math.max(1,Math.floor(Number(params.get("page"))) || 1));
  return {page,pages,total};
}

export function paginate<T>(rows:T[],params:URLSearchParams,size=pageSize) {
  const info = pageInfo(rows.length,params,size);
  return {...info,items:rows.slice((info.page-1)*size,info.page*size)};
}
