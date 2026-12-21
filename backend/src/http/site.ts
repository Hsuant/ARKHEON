import { groupedArticles, optionsFor, readFilters, paginate } from "../contracts/catalog.ts";
import { queryError } from "../contracts/keywords.ts";
import { cookie } from "./access.ts";
import { preferenceKey } from "../domain/appearance.ts";
import { loadAppearance } from "../sources/appearance.ts";
import { loadFooter } from "../sources/footer.ts";
import { loadAbout } from "../sources/about.ts";
import { publicProfile } from "../domain/profile.ts";
import { loadIssue, loadPublicArticle, loadCatalog, summary } from "../sources/source.ts";
import { searchSite } from "../sources/search.ts";
import { defaultSettings, published } from "../services/documentsService.ts";

// Resolve author-entered links on the public copy only. Markdown code stays literal.
async function articleLinks(texts:string[]) {
  const paths = new Set<string>();
  for (const text of texts) {
    for (const [path] of text.matchAll(/\/articles\/[a-zA-Z0-9_-]+/g)) paths.add(path);
  }
  if (!paths.size) return {};
  const links:Record<string,string> = {};
  for (const {id,articleId} of await loadCatalog()) {
    if (articleId && paths.has("/articles/"+id)) links["/articles/"+id]="/articles/"+articleId;
  }
  return links;
}

async function resolveLinks(items:{href?:string}[]) {
  const links = await articleLinks(items.map(item=>item.href ?? ""));
  for (const item of items) {
    if (item.href) item.href=item.href.replace(/^\/articles\/[\w-]+(?=[?#]|$)/,path=>links[path] ?? path);
  }
}

export async function site(request:Request,resource:string) {
  const query = new URL(request.url).searchParams;
  const json = (data:unknown,status=200)=>Response.json(data,{status,headers:{"Cache-Control":"private, no-store"}});
  switch (resource) {
    case "settings": return json(published("settings") ?? defaultSettings());
    case "sitemap": return json((await loadCatalog()).map(article=>article.articleId));
    case "layout": {
      const [appearance,footer] = await Promise.all([loadAppearance(cookie(request,preferenceKey)),loadFooter()]);
      const copy = structuredClone(footer);
      if (copy) await resolveLinks([...copy.links,...copy.groups.flatMap(group=>group.links)]);
      return json({...appearance,footer:copy});
    }
    case "issue": {
      const issue = await loadIssue();
      return json({...issue,articles:issue.articles.map(summary)});
    }
    case "catalog": {
      const articles = await loadCatalog();
      const options = optionsFor(articles);
      const filters = readFilters(query,options);
      const view = query.get("view")==="topics" ? "topics" : "archive";
      const {groups} = groupedArticles(articles,filters,view);
      const rows = Array.from(groups.values()).flat();
      const page = paginate(rows,query);
      const sizes = Object.fromEntries(page.items.map(item=>{
        const key = view==="archive" ? item.date.slice(0,4) : item.topic;
        return [key,groups.get(key)!.length];
      }));
      return json({...page,options,filters,sizes});
    }
    case "article": {
      const id = query.get("id");
      if (!id || id==="." || id===".." || /[/\\]/.test(id)) return json(null);
      const article = await loadPublicArticle(id);
      if (!article) return json(null);
      const links = await articleLinks(article.chapters.map(c=>c.markdown ?? ""));
      return json(Object.keys(links).length ? {...article,links} : article);
    }
    case "about": {
      const profile = structuredClone(publicProfile(await loadAbout()));
      await resolveLinks(profile.sections.flatMap(section=>section.items ?? []));
      return json(profile);
    }
    case "search": {
      const q = query.get("q")?.trim() ?? "";
      const error = queryError(q);
      if (error) return json({error},400);
      return json(await searchSite(q,query));
    }
    default: return new Response(null,{status:404});
  }
}
