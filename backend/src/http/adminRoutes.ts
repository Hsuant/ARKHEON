import { configured } from "../services/authService.ts";
import { changePackage, marketCatalog, npmError, pluginModule, runtimePackages } from "../services/npmPlugins.ts";
import { signedIn, external } from "./access.ts";
import { login, logout } from "./account.ts";
import { writePost } from "./posts.ts";
import { postHistory, historicalDraft, readDraft, externalArticles, postPage } from "../services/articlesService.ts";
import { RevisionConflict } from "../domain/conflict.ts";
import { commit, defaultSettings, edition, published, previousPlugins } from "../services/documentsService.ts";
import { initialProfile } from "../sources/about.ts";
import { loadAppearance } from "../sources/appearance.ts";
import { loadIssue, summary } from "../sources/source.ts";
import { palettes } from "../domain/palettes.ts";
import { initialPlugins, packages, releases, install } from "../domain/plugins.ts";
import { availableTheme, defaultTheme, pluginCatalog } from "../domain/theme.ts";
import { footerConfig } from "../domain/footerConfig.ts";
import { dashboard } from "../stats/dashboard.ts";
import { commentsEnabled, reviewComments, moderateComment } from "./comments.ts";

const json = (value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
const denied = ()=>json({error:"登录已过期，请在新标签页重新登录后重试。"},401);

export async function adminRead(request:Request,resource:string,params:URLSearchParams) {
  if (resource==="session") {
    const authenticated = signedIn(request);
    return json({configured:configured(),authenticated,commentsEnabled:authenticated && commentsEnabled()});
  }
  if (!signedIn(request)) return denied();
  const id = params.get("id");
  switch (resource) {
    case "module": return pluginModule(id,true);
    case "dashboard": return json(await dashboard(Number(params.get("days"))));
    case "comments": return reviewComments(params);
    case "settings": return json(edition("settings",defaultSettings()));
    case "profile": return json({about:edition("about",await initialProfile()),
      footer:edition("footer",{...footerConfig({})!,enabled:true}),
      remote:{about:external("about"),footer:external("footer")}});
    case "articles": return json(externalArticles() ? {initial:null} :
      {initial:postPage(params),opened:id ? readDraft(id) ?? undefined : undefined});
    case "post": return json(!externalArticles() && id ? readDraft(id) : null);
    case "history": {
      if (externalArticles() || !id) return json({error:"无法访问文章历史。"},404);
      if (!params.has("revision")) return json(postHistory(id));
      const revision = Number(params.get("revision"));
      if (!Number.isSafeInteger(revision) || revision<1) return json({error:"无效的版本号。"},400);
      const draft = historicalDraft(id,revision);
      return draft ? json(draft) : json({error:"此版本已过期，请刷新列表。"},404);
    }
    case "themes": {
      const plugins = published("plugins") ?? initialPlugins;
      const state = edition("theme",defaultTheme(plugins));
      return json({plugins,catalog:pluginCatalog(plugins),palettes,initial:{...state,draft:availableTheme(state.draft,plugins),
        published:availableTheme(state.published,plugins)},remote:external("theme")});
    }
    case "plugins": {
      const {policy,config} = await loadAppearance();
      const enabled = {...config.enabled};
      for (const key of ["theme","scene","motion"] as const) enabled[key] = policy.options[key].map(p=>p.id);
      const rollback = previousPlugins();
      const previous = rollback && Object.keys(rollback).every(id=>packages.some(p=>p.id===id)) ? rollback : undefined;
      const npm = runtimePackages();
      return json({packages,releases,npm,npmError,...marketCatalog(npm),previous,initial:edition("plugins",initialPlugins),theme:{...config,enabled,defaults:policy.defaults}});
    }
    case "preview": {
      const issue = await loadIssue();
      const catalog = pluginCatalog(Object.fromEntries(packages.map(p=>[p.id,install(p.versions[0])])));
      return json({catalog,issue:{...issue,articles:issue.articles.map(summary)}});
    }
    default: return json(null,404);
  }
}

export async function adminWrite(resource:string,request:Request) {
  if (resource==="login") return login(request);
  if (resource==="logout") return logout(request);
  if (!signedIn(request)) return denied();
  if (resource==="comments") return moderateComment(request);
  const body = await request.json().catch(()=>null);
  if (!body || typeof body!=="object" || !Number.isSafeInteger(body.revision) || body.revision<0)
    return json({error:"请求格式无效。"},400);
  const {name,revision,input,publish} = body;
  try {
    if (resource==="npm") {
      const response = json(await changePackage(body.action,body.spec,revision));
      response.headers.set("X-Arkheon-Changed","plugins");
      return response;
    }
    if (resource==="document") {
      if (!["about","footer","theme","plugins","settings"].includes(name) || typeof publish!=="boolean")
        return json({error:"无效的保存请求。"},400);
      if (external(name)) return json({error:"当前模块由外部接口管理。"},403);
      // Older editors serialized the document separately.
      const response = json(commit(name,revision,typeof input==="string" ? JSON.parse(input) : input,publish));
      if (publish) response.headers.set("X-Arkheon-Changed",name);
      return response;
    }
    if (resource==="post") {
      if (externalArticles()) return json({error:"文章由外部接口管理。"},403);
      const result = writePost(body.data,revision,body.action);
      const response = json(result);
      if (body.action!=="draft") response.headers.set("X-Arkheon-Changed","article:"+result.item.id+":"+result.item.articleId);
      return response;
    }
    return json({error:"资源不存在。"},404);
  } catch (err) {
    if (err instanceof RevisionConflict) return json({error:err.message},409);
    if (err instanceof SyntaxError) return json({error:"无效的内容格式。"},400);
    if (err instanceof Error && err.constructor===Error && !("code" in err)) return json({error:err.message},422);
    throw err;
  }
}
