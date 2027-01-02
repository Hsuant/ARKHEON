import { community, repositoryState } from "../services/community.ts";
import { accountStatus, activeSession } from "../services/authService.ts";
import { changePackage, marketCatalog, npmError, pluginModule, runtimePackages } from "../services/npmPlugins.ts";
import { signedIn, external, cookie, cookieName } from "./access.ts";
import { login, logout, updateAccount } from "./account.ts";
import { writePost } from "./posts.ts";
import { postHistory, historicalDraft, readDraft, externalArticles, postPage } from "../services/articlesService.ts";
import { RevisionConflict } from "../domain/conflict.ts";
import { commit, defaultSettings, readingSettings, edition, published, previousPlugins } from "../services/documentsService.ts";
import { initialProfile } from "../sources/about.ts";
import { loadAppearance } from "../sources/appearance.ts";
import { loadCatalog } from "../sources/source.ts";
import { homeIssue } from "../sources/home.ts";
import { initialReading } from "../contracts/reading.ts";
import { initialHome } from "../contracts/home.ts";
import { palettes } from "../domain/palettes.ts";
import { initialPlugins, packages, releases, install } from "../domain/plugins.ts";
import { parseThemePack, themeLibrary, defaultTheme, pluginCatalog } from "../domain/theme.ts";
import { footerConfig } from "../domain/footerConfig.ts";
import { dashboard } from "../stats/dashboard.ts";
import { commentsEnabled, reviewComments, moderateComment } from "./comments.ts";
import { customPage, fixedPages, pageDefaults } from "../contracts/pages.ts";
import { customPages, pageEdition, pageLinks } from "../storage/pages.ts";
import { activeBlocks } from "../services/blocks.ts";
import { savePage } from "../services/pages.ts";
import { site } from "./site.ts";
import { manageStorage, storageState } from "../services/mediaSettings.ts";
import { manageKey } from "../services/mediaKeys.ts";
import { MediaKeyError } from "../storage/mediaConfig.ts";

const json = (value:unknown,status=200)=>Response.json(value,{status,headers:{"Cache-Control":"private, no-store"}});
const denied = ()=>json({error:"登录已过期，请在新标签页重新登录后重试。"},401);

export async function adminRead(request:Request,resource:string,params:URLSearchParams) {
  if (resource==="session") {
    const account = accountStatus();
    const authenticated = activeSession(cookie(request,cookieName),!!account?.mustReset);
    return json({configured:!!account,mustReset:!!account?.mustReset,username:authenticated ? account?.username : undefined,
      authenticated,commentsEnabled:authenticated && commentsEnabled()});
  }
  if (!signedIn(request)) return denied();
  const id = params.get("id");
  switch (resource) {
    case "community": return json(repositoryState());
    case "pages": {
      const key = id && (customPage(id) || Object.hasOwn(fixedPages,id) || id==="new") ? id : "topics";
      const {config,plugins,policy}=await loadAppearance();
      const initial=key==="new" ? {draft:pageDefaults(key),published:null,revision:0} : pageEdition(key);
      return json({id:key,initial,pages:customPages(),blocks:activeBlocks(),theme:{...config,defaults:policy.defaults},plugins});
    }
    case "pagepreview": {
      const size=Number(params.get("size"));
      if (!id || !Object.hasOwn(fixedPages,id) || !Number.isInteger(size) || size<1 || size>48) return json(null,400);
      return site(request,id==="topics" || id==="archive" ? "catalog" : id,
        {size,priority:(params.get("priority") ?? "").slice(0,600)});
    }
    case "module": return pluginModule(id,true);
    case "dashboard": return json(await dashboard(Number(params.get("days"))));
    case "comments": return reviewComments(params);
    case "settings": return json(edition("settings",defaultSettings()));
    case "storage":
      try { return json(storageState()); }
      catch (err) {
        if (err instanceof MediaKeyError) return json({needsKey:true});
        throw err;
      }
    case "profile": return json({about:edition("about",await initialProfile()),
      footer:edition("footer",{...footerConfig({})!,enabled:true}),
      remote:{about:external("about"),footer:external("footer")}});
    case "articles": return json(externalArticles() ? {initial:null} :
      {initial:postPage(params),reading:readingSettings(),opened:id ? readDraft(id) ?? undefined : undefined});
    case "post": return json(!externalArticles() && id ? readDraft(id) : null);
    case "history": {
      if (externalArticles() || !id) return json({error:"无法访问文章历史。"},404);
      if (!params.has("revision")) return json(postHistory(id));
      const revision = Number(params.get("revision"));
      if (!Number.isSafeInteger(revision) || revision<1) return json({error:"无效的版本号。"},400);
      const draft = historicalDraft(id,revision);
      return draft ? json(draft) : json({error:"此版本已过期，请刷新列表。"},404);
    }
    case "reading": {
      const {config,plugins,policy} = await loadAppearance();
      return json({initial:edition("reading",initialReading),theme:{...config,defaults:policy.defaults},plugins});
    }
    case "home": {
      const [{policy,config,plugins},articles] = await Promise.all([loadAppearance(),loadCatalog()]);
      return json({initial:edition("home",initialHome),blocks:activeBlocks(),theme:{...config,defaults:policy.defaults},plugins,articles});
    }
    case "themes": {
      const plugins = published("plugins") ?? initialPlugins;
      const state = edition("theme",defaultTheme(plugins));
      return json({plugins,catalog:pluginCatalog(plugins),palettes,reading:published("reading") ?? initialReading,
        initial:{...state,draft:themeLibrary(state.draft,plugins),published:themeLibrary(state.published,plugins)},remote:external("theme")});
    }
    case "plugins": {
      const {policy,config} = await loadAppearance();
      const enabled = {...config.enabled};
      for (const key of ["theme","scene","motion"] as const) enabled[key] = policy.options[key].map(p=>p.id);
      const rollback = previousPlugins();
      const initial=edition("plugins",initialPlugins);
      const previous = rollback && Object.keys(rollback).every(id=>rollback[id].remote || packages.some(p=>p.id===id)) ? rollback : undefined;
      const npm = runtimePackages();
      return json({packages,releases,npm,npmError,...marketCatalog(npm),previous,initial,theme:{...config,enabled,defaults:policy.defaults}});
    }
    case "preview": {
      const issue = await homeIssue();
      const catalog = pluginCatalog(Object.fromEntries(packages.map(p=>[p.id,install(p.versions[0])])));
      return json({catalog,issue,pages:pageLinks().filter(p=>p.navigation)});
    }
    default: return json(null,404);
  }
}

export async function adminWrite(resource:string,request:Request) {
  if (resource==="login") return login(request);
  if (resource==="logout") return logout(request);
  if (resource==="account" && activeSession(cookie(request,cookieName),true)) return updateAccount(request);
  if (!signedIn(request)) return denied();
  if (resource==="account") return updateAccount(request);
  if (resource==="comments") return moderateComment(request);
  const body = await request.json().catch(()=>null);
  if (!body || typeof body!=="object" || !Number.isSafeInteger(body.revision) || body.revision<0)
    return json({error:"请求格式无效。"},400);
  const {name,revision,input,publish} = body;
  try {
    if (resource==="storage" && (body.action==="backupKey" || body.action==="restoreKey"))
      return json(await manageKey(body.action,input,cookie(request,cookieName)!));
    if (resource==="storage") return json(await manageStorage(body.action,revision,input));
    if (resource==="community") return json(await community(body));
    if (resource==="themepack") return json(parseThemePack(input,published("plugins")));
    if (resource==="page") {
      const {snapshot,menuChanged}=savePage(body.id,revision,input,body.action);
      const response=json(snapshot);
      if (body.action!=="draft") response.headers.set("X-Arkheon-Changed",(menuChanged ? "menu:" : "page:")+body.id);
      return response;
    }
    if (resource==="npm") {
      const response = json(await changePackage(body.action,body.spec,revision));
      response.headers.set("X-Arkheon-Changed","plugins");
      return response;
    }
    if (resource==="document") {
      if (!["reading","home","about","footer","theme","plugins","settings"].includes(name) || typeof publish!=="boolean")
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
      if (body.action!=="draft") response.headers.set("X-Arkheon-Changed","article:"+result.item.articleId);
      return response;
    }
    return json({error:"资源不存在。"},404);
  } catch (err) {
    if (err instanceof MediaKeyError) return json({error:err.message},422);
    if (err instanceof RevisionConflict) return json({error:err.message},409);
    if (err instanceof SyntaxError) return json({error:"无效的内容格式。"},400);
    if (err instanceof Error && err.constructor===Error && !("code" in err)) return json({error:err.message},422);
    throw err;
  }
}
