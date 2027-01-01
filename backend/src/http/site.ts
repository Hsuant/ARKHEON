import { groupedArticles, optionsFor, readFilters, paginate } from "../contracts/catalog.ts";
import { queryError } from "../contracts/keywords.ts";
import { cookie } from "./access.ts";
import { preferenceKey } from "../domain/appearance.ts";
import { loadAppearance } from "../sources/appearance.ts";
import { loadFooter } from "../sources/footer.ts";
import { loadAbout } from "../sources/about.ts";
import { publicProfile } from "../domain/profile.ts";
import { loadIssue, summary, loadPublicArticle, loadCatalog } from "../sources/source.ts";
import { homeIssue } from "../sources/home.ts";
import { searchSite } from "../sources/search.ts";
import { readingLinks } from "../domain/reading.ts";
import { enabledBlock } from "../services/blocks.ts";
import { livePage as storedPage, pageLinks } from "../storage/pages.ts";
import { customPage } from "../contracts/pages.ts";
import { defaultSettings, published, readingSettings } from "../services/documentsService.ts";

function livePage(id:string) {
  const page=storedPage(id);
  if (!page) return null;
  const visible=(b:typeof page.before[number])=>b.kind!=="block" || enabledBlock(b.plugin);
  return {...page,before:page.before.filter(visible),after:page.after.filter(visible)};
}

export async function site(request:Request,resource:string,preview?:{size:number;priority:string}) {
  const query = new URL(request.url).searchParams;
  const json = (data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
  switch (resource) {
    case "settings": return json(published("settings") ?? defaultSettings());
    case "sitemap": return json((await loadCatalog()).map(article=>article.articleId));
    case "rss": return json((await loadCatalog()).toSorted((a,b)=>b.date.localeCompare(a.date)).slice(0,20));
    case "pages": return json(pageLinks().map(page=>page.id));
    case "page": {
      const id=query.get("id") ?? "";
      return json(customPage(id) ? livePage(id) : null);
    }
    case "layout": {
      const [appearance,footer] = await Promise.all([loadAppearance(cookie(request,preferenceKey)),loadFooter()]);
      return json({...appearance,footer,pages:pageLinks().filter(page=>page.navigation)});
    }
    case "blockarticles": return json((await loadIssue()).articles.slice(0,6).map(summary));
    case "issue": return json(await homeIssue());
    case "catalog": {
      const articles = await loadCatalog();
      const options = optionsFor(articles);
      const filters = readFilters(query,options);
      const view = query.get("view")==="topics" ? "topics" : "archive";
      const {groups} = groupedArticles(articles,filters,view);
      const layout = livePage(view)!;
      const priority = (preview ?? layout).priority.split("\n").map(name=>name.trim()).filter(Boolean);
      const keys = [...groups.keys()];
      if (view==="topics" && priority.length) {
        const rank = (key:string)=>priority.includes(key) ? priority.indexOf(key) : priority.length;
        keys.sort((a,b)=>rank(a)-rank(b));
      }
      const rows = keys.flatMap(key=>groups.get(key)!);
      const page = paginate(rows,query,preview?.size ?? layout.size);
      const sizes = Object.fromEntries(page.items.map(item=>{
        const key = view==="archive" ? item.date.slice(0,4) : item.topic;
        return [key,groups.get(key)!.length];
      }));
      return json({...page,options,filters,sizes,layout});
    }
    case "readinglinks":
    case "article": {
      const id = query.get("id");
      if (!id || id==="." || id===".." || /[/\\]/.test(id)) return json(null);
      const article = await loadPublicArticle(id);
      if (!article) return json(null);
      const presentation = readingSettings(article);
      if (resource==="readinglinks") return json(presentation.related || presentation.adjacent
        ? readingLinks(await loadCatalog(),article.id,presentation) : {related:[]});
      return json({...article,presentation});
    }
    case "about": {
      return json({...publicProfile(await loadAbout()),layout:livePage("about")});
    }
    case "search": {
      const q = query.get("q")?.trim() ?? "";
      const error = queryError(q);
      if (error) return json({error},400);
      const layout=livePage("search")!;
      return json({...await searchSite(q,query,preview?.size ?? layout.size),layout});
    }
    default: return new Response(null,{status:404});
  }
}
