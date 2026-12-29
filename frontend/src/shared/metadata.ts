import type { Metadata } from "next";
import { loadCatalog, siteOrigin } from "../api/read";
import type { ArticleSummary } from "../contracts/article";
import type { CatalogView } from "../contracts/catalog";

export async function catalogMetadata(view:CatalogView,page=1) {
  const {title}=(page===1 ? await loadCatalog(view) : await loadCatalog(view,page)).layout;
  const description = view==="archive"
    ? "按年份浏览 ARKHEON 的全部文章，可按时间、分类和标签筛选。"
    : "按专题阅读 ARKHEON 的研究笔记、项目记录与随笔，查找同一主题下的文章。";
  const suffix = page>1 ? " · 第 "+page+" 页" : "";
  return pageMetadata("/"+view+(page>1 ? "?page="+page : ""),title+suffix+" — ARKHEON",description);
}

export async function pageMetadata(path:string,title:string,description:string,article?:ArticleSummary):Promise<Metadata> {
  const origin = await siteOrigin();
  const url = origin+path;
  const common = {url,title,description,siteName:"ARKHEON",locale:"zh_CN"};
  return {
    title,description,alternates:{canonical:url,types:article ? {"application/ld+json":url+"/schema.jsonld"} : undefined},
    openGraph:article ? {
      ...common,type:"article",publishedTime:article.date,section:article.category ?? article.topic,
      tags:article.tags,images:article.cover ? [new URL(article.cover,origin).href] : undefined,
    } : {...common,type:"website"},
  };
}
