import { requireBlock } from "./blocks.ts";
import { initialReading } from "../contracts/reading.ts";
import { baseDesign, themeName, themedReading } from "../contracts/theme.ts";
import type { Article } from "../contracts/article.ts";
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
export function readingSettings(article?:Article) {
  const theme = !process.env.ARKHEON_APPEARANCE_URL && published("theme");
  return themedReading({...initialReading,...published("reading"),...article?.presentation},
    theme && "profiles" in theme ? baseDesign(theme) : "journal");
}

export function defaultSettings() {
  return parseDocument("settings",siteContent("settings",{domain:"blog.example"})) as Documents["settings"];
}

export function commit(name:DocumentName,revision:number,value:unknown,publish:boolean) {
  const now = Date.now();
  return transaction(()=>{
    const parsed = parseDocument(name,value,name==="theme" || name==="home" ? published("plugins") : undefined);
    if (name==="home" && publish) for (const b of (parsed as Documents["home"]).blocks) {
      if (b.type!=="block" || !b.enabled) continue;
      requireBlock(b.plugin);
      if (!b.title.trim() || b.items.some(item=>!item.title.trim())) throw new Error("请填写模块和条目标题。");
    }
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
    if (name==="theme") {
      const theme = parsed as Documents["theme"];
      const owner = {owner:"theme" as const,ownerId:name,title:"站点主题"};
      const logos = (value:Documents["theme"])=>"profiles" in value ? Object.keys(value.profiles).map(id=>
        ({slot:themeName(value,id)+" 首页标志",url:value.profiles[id].logo,active:id===value.active})) :
        [{slot:"首页标志",url:value.logo,active:true}];
      const images = logos(theme);
      // Restore needs the inactive live logo too, without making its URL public.
      const live = !publish && published("theme");
      if (live) images.push(...logos(live).filter(image=>!image.active));
      replaceMediaRefs({...owner,version:"draft"},images);
      if (publish) replaceMediaRefs({...owner,version:"published"},images.filter(image=>image.active));
    }
    if (name==="about") {
      const profile = parsed as Documents["about"];
      const owner = {owner:"profile" as const,ownerId:name,title:profile.name || "个人资料"};
      const images = [{slot:"头像",url:profile.avatar ?? ""}];
      replaceMediaRefs({...owner,version:"draft"},images);
      if (publish) replaceMediaRefs({...owner,version:"published"},images);
    }
    const labels = {reading:"文章模板",home:"首页模块",theme:"站点主题",plugins:"插件配置",about:"个人资料",footer:"页脚配置",settings:"站点设置"};
    logActivity(name,publish ? "发布配置" : "保存草稿",labels[name]);
    return {revision:revision+1,savedAt:now};
  });
}
