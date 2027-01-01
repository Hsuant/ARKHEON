import { apiOrigin } from "./origin";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import type { HomeIssue } from "../contracts/home";
import type { Article, ArticleSummary } from "../contracts/article";
import type { CatalogPage, CatalogView } from "../contracts/catalog";
import { responseData } from "./response.ts";
import type { SearchHit } from "../contracts/match";
import type { AboutContent } from "../contracts/profile";
import type { ThemeConfig } from "../models/theme";
import type { Plugins } from "../contracts/plugins";
import type { FooterContent } from "../contracts/footerConfig";
import type { Policy } from "../models/appearance";
import type { Documents } from "../contracts/documents";
import type { PageConfig, PageLink } from "../contracts/pages";

async function read<T>(path:string,tab?:string):Promise<T> {
  const admin = path.startsWith("/admin/");
  const cookie = admin && (await cookies()).get("arkheon-session");
  const res = await fetch(apiOrigin()+path,{cache:admin ? "no-store" : undefined,redirect:"error",signal:AbortSignal.timeout(15000),
    headers:cookie ? {cookie:"arkheon-session="+encodeURIComponent(cookie.value)} : {}});
  if (res.status===401 && tab) redirect("/admin?tab="+tab);
  return responseData<T>(res);
}

export const adminData = <T>(resource:string,tab?:string)=>read<T>("/admin/api/"+resource,tab);
export const adminSession = cache(()=>adminData<{configured:boolean;authenticated:boolean;commentsEnabled:boolean;mustReset:boolean;username?:string}>("session"));
export const mediaData = ()=>read<import("../models/media").MediaPage>("/admin/media/library","media");
export const loadIssue = ()=>read<HomeIssue>("/api/site/issue");
export const siteOrigin = cache(async()=>"https://"+(await read<Documents["settings"]>("/api/site/settings")).domain);
export const sitemapIds = ()=>read<string[]>("/api/site/sitemap");
export const rssArticles = ()=>read<ArticleSummary[]>("/api/site/rss");
export const pageIds = ()=>read<string[]>("/api/site/pages");
export const loadPage = cache((id:string)=>read<PageConfig|null>("/api/site/page?id="+encodeURIComponent(id)));
export type PageQuery = Record<string,string|string[]|undefined>;

export const loadCatalog = cache((view:CatalogView,page=1)=>
  read<CatalogPage<ArticleSummary> & {sizes:Record<string,number>;layout:PageConfig}>("/api/site/catalog?view="+view+"&page="+page));
export const loadAbout = cache(()=>read<AboutContent & {layout:PageConfig}>("/api/site/about"));
export const loadArticle = cache((id:string)=>read<Article|null>("/api/site/article?id="+encodeURIComponent(id)));
export const searchSite = cache(()=>
  read<Omit<CatalogPage<SearchHit>,"items"> & {hits:SearchHit[];incomplete:boolean;layout:PageConfig}>("/api/site/search"));
export const loadLayout = ()=>read<{policy:Policy;config:ThemeConfig;plugins:Plugins;
  footer:FooterContent|null;pages:PageLink[]}>("/api/site/layout");
