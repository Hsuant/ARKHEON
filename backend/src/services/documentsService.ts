import { logActivity } from "../storage/activity.ts";
import { siteContent } from "../storage/content.ts";
import { parseDocument } from "../domain/parseDocument.ts";
import { transaction } from "../storage/database.ts";
import { published, rememberPlugins, writeDocument } from "../storage/documentStore.ts";
import { replaceMediaRefs } from "../storage/mediaRefs.ts";
import type { Documents, DocumentName } from "../contracts/documents.ts";
import { initialPlugins, packages, type Plugins } from "../domain/plugins.ts";
export { published, edition, previousPlugins } from "../storage/documentStore.ts";
export type { DocumentName };
export function defaultSettings() {
  return parseDocument("settings",siteContent("settings",{domain:"blog.example"})) as Documents["settings"];
}

export function commit(name:DocumentName,revision:number,value:unknown,publish:boolean) {
  const now = Date.now();
  return transaction(()=>{
    const parsed = parseDocument(name,value,name==="theme" ? published("plugins") : undefined);
    if (name==="plugins" && publish) rememberPlugins(initialPlugins);
    writeDocument(name,revision,parsed,publish,now);
    if (name==="plugins") {
      const plugins = parsed as Plugins;
      for (const {id,label} of packages) {
        const item = plugins[id];
        const owner = {owner:"plugin" as const,ownerId:id,title:label};
        const images = item?.image ? [{slot:"静态图版",url:item.image}] : [];
        replaceMediaRefs({...owner,version:"draft"},images);
        if (publish) replaceMediaRefs({...owner,version:"published"},item?.enabled ? images : []);
      }
    }
    if (name==="about" || name==="theme") {
      const profile = parsed as Documents["about"];
      const owner = name==="theme" ? {owner:"theme" as const,ownerId:name,title:"站点主题"} :
        {owner:"profile" as const,ownerId:name,title:profile.name || "个人资料"};
      const images = name==="theme" ? [{slot:"首页标志",url:(parsed as Documents["theme"]).logo}] :
        [{slot:"头像",url:profile.avatar ?? ""}];
      replaceMediaRefs({...owner,version:"draft"},images);
      if (publish) replaceMediaRefs({...owner,version:"published"},images);
    }
    const labels = {theme:"站点主题",plugins:"插件配置",about:"个人资料",footer:"页脚配置",settings:"站点设置"};
    logActivity(name,publish ? "发布配置" : "保存草稿",labels[name]);
    return {revision:revision+1,savedAt:now};
  });
}
