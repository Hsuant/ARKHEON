import { createHash } from "node:crypto";
import { newer, type Extension, type RepositoryState } from "../contracts/community.ts";
import { designs } from "../contracts/theme.ts";
import { parseBlockPack, parseIndex } from "../domain/community.ts";
import { RevisionConflict } from "../domain/conflict.ts";
import { initialPlugins, install, packages } from "../domain/plugins.ts";
import { defaultTheme, parseThemePack, themeLibrary } from "../domain/theme.ts";
import { commit, edition, published } from "./documentsService.ts";

function repository() {
  const address=process.env.ARKHEON_COMMUNITY_URL;
  if (!address || !URL.canParse(address)) return;
  const url=new URL(address);
  const local=url.protocol==="http:" && ["127.0.0.1","[::1]","localhost"].includes(url.hostname);
  if ((!local && url.protocol!=="https:") || url.username || url.password || url.search || url.hash) return;
  return url;
}

async function download(url:URL,limit:number,digest?:string) {
  let bytes:Buffer;
  try {
    const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(8000),cache:"no-store"});
    if (!response.ok || !response.body || Number(response.headers.get("content-length"))>limit) {
      await response.body?.cancel();
      throw Error();
    }
    const chunks:Uint8Array[]=[];
    let total=0;
    for await (const chunk of response.body) {
      total+=chunk.length;
      if (total>limit) throw Error();
      chunks.push(chunk);
    }
    bytes=Buffer.concat(chunks);
  } catch {
    throw Error("无法读取社区仓库，请检查网络、仓库地址和文件大小。");
  }
  if (digest && createHash("sha256").update(bytes).digest("hex")!==digest)
    throw Error("扩展包 SHA-256 校验失败，请联系仓库维护者。");
  try { return JSON.parse(new TextDecoder("utf-8",{fatal:true}).decode(bytes)); }
  catch { throw Error("仓库文件必须为 UTF-8 JSON。"); }
}

export function repositoryState():RepositoryState {
  const plugins=edition("plugins",initialPlugins);
  const themes=edition("theme",defaultTheme(published("plugins") ?? initialPlugins));
  const installed:Extension[]=[];
  const imports="profiles" in themes.draft ? themes.draft.imports : undefined;
  for (const {kind,id,name,version} of Object.values(imports ?? {})) installed.push({kind,id,name,version});
  for (const {remote} of Object.values(plugins.draft)) {
    if (remote) installed.push({kind:remote.kind,id:remote.id,name:remote.name,version:remote.version});
  }
  return {host:repository()?.host ?? "",installed,reserved:packages.map(p=>p.id),
    themeRevision:themes.revision,pluginRevision:plugins.revision,externalTheme:!!process.env.ARKHEON_APPEARANCE_URL};
}

type Change = {
  action:"list"|"install"|"update"|"remove";kind:Extension["kind"];id:string;revision:number;sha256:string;
};

export async function community({action,kind,id,revision,sha256}:Change) {
  const root=repository();
  if (action==="list") {
    if (!root) throw Error("请在后端配置有效的 ARKHEON_COMMUNITY_URL。");
    return {offers:parseIndex(await download(root,512*1024)),state:repositoryState()};
  }
  if (!["install","update","remove"].includes(action) || !["theme","block"].includes(kind) ||
      typeof id!=="string" || !/^[a-z][a-z0-9-]{0,63}$/.test(id) || Object.hasOwn(Object.prototype,id))
    throw Error("扩展标识或操作无效。");
  if (kind==="theme" && (process.env.ARKHEON_APPEARANCE_URL || Object.hasOwn(designs,id)))
    throw Error("外部托管主题或内置主题无法通过仓库更改。");
  let offer;
  let input:unknown;
  if (action!=="remove") {
    if (!root) throw Error("请在后端配置有效的 ARKHEON_COMMUNITY_URL。");
    const index=parseIndex(await download(root,512*1024));
    offer=index.find(p=>p.kind===kind && p.id===id);
    if (!offer || sha256!==offer.sha256) throw Error("仓库内容已变化，请刷新列表后重试。");
    const url=new URL(kind+"/"+id+"/"+offer.version+".json",root);
    input=await download(url,65536,offer.sha256);
    const pack=input as Extension;
    if (pack?.id!==id || pack.kind!==kind || pack.name!==offer.name || pack.version!==offer.version)
      throw Error("扩展包与仓库索引不匹配。");
  }

  // Re-read after network I/O. The document write also compares the revision in SQLite.
  const state=repositoryState();
  if (revision!==(kind==="theme" ? state.themeRevision : state.pluginRevision))
    throw new RevisionConflict("配置已在其他窗口修改，请刷新后重试。");
  const current=state.installed.find(p=>p.kind===kind && p.id===id);
  if (action==="install" ? !!current : !current) throw Error("安装状态已变化，请刷新后重试。");
  if (current && offer && !newer(offer.version,current.version)) throw Error("只允许更新至更高版本。");

  if (kind==="theme") {
    const plugins=published("plugins") ?? initialPlugins;
    const draft=themeLibrary(edition("theme",defaultTheme(plugins)).draft,plugins);
    if (action==="remove") {
      if (draft.active===id) draft.active=draft.imports![id].base;
      delete draft.imports![id];
      delete draft.profiles[id];
    } else {
      const {info,profile}=parseThemePack(input,plugins);
      (draft.imports??={})[id]=info;
      draft.profiles[id]={...profile,logo:draft.profiles[id]?.logo ?? ""};
      if (action==="install") draft.active=id;
    }
    commit("theme",revision,draft,false);
  } else {
    if (state.reserved.includes(id)) throw Error("模块标识已被本地插件占用。");
    const draft={...edition("plugins",initialPlugins).draft};
    if (action==="remove") delete draft[id];
    else {
      const remote=parseBlockPack(input);
      if (remote.publisher!==offer?.publisher || remote.description!==offer.description ||
          (draft[id]?.remote && remote.publisher!==draft[id].remote.publisher))
        throw Error("模块发布者或说明与记录不一致。");
      draft[id]={...install(),enabled:draft[id]?.enabled ?? true,remote};
    }
    commit("plugins",revision,draft,false);
  }
  return repositoryState();
}
