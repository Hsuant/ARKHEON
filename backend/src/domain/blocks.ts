import { customPage, moduleNames, type PageBlock } from "../contracts/pages.ts";
import { validHref } from "../contracts/links.ts";
import type { Plugins } from "../contracts/plugins.ts";
import { packages } from "./plugins.ts";

export function checkBlock(id:unknown,plugins?:Plugins,hidden=false) {
  const registered=packages.find(p=>p.id===id);
  if (registered?.kind==="block") return;
  if (!registered && typeof id==="string" && !Object.hasOwn(Object.prototype,id)) {
    if (plugins?.[id]?.remote) return;
    // Keep hidden instances editable after their repository package was removed.
    if (hidden && /^[a-z][a-z0-9-]{0,63}$/.test(id)) return;
  }
  throw new Error("页面模块尚未注册。");
}

export function text(value:unknown,max:number) {
  if (typeof value!=="string" || value.length>max) throw new Error("请检查页面内容的格式或长度。");
  return value;
}

export function parseItems(items:unknown,required:boolean) {
  if (!Array.isArray(items) || items.length>100) throw new Error("每个模块最多添加 100 个条目。");
  return items.map((item:Record<string,string>)=>{
    const title=text(item?.title,160);
    if (required && !title.trim()) throw new Error("请填写条目标题。");
    if (item.href && !validHref(item.href)) throw new Error("请使用站内路径、HTTP(S) 或 mailto 链接。");
    return {title,year:item.year===undefined ? undefined : text(item.year,60),
      detail:item.detail===undefined ? undefined : text(item.detail,2000),
      href:item.href===undefined ? undefined : text(item.href,2000)};
  });
}

export function blocks(value:unknown,id:string,publish:boolean,plugins?:Plugins):PageBlock[] {
  if (!Array.isArray(value) || value.length>24) throw new Error("每个区域最多添加 24 个模块。");
  return value.map(b=>{
    if (!b || typeof b.kind!=="string" || !Object.hasOwn(moduleNames,b.kind) ||
        (b.kind==="tags" && (customPage(id) || id==="about")) ||
        (b.visible!==undefined && typeof b.visible!=="boolean")) throw new Error("页面模块无效。");
    const block:PageBlock = {kind:b.kind,title:text(b.title,100)};
    if (b.kind==="block") {
      checkBlock(b.plugin,plugins,b.visible===false);
      block.plugin=b.plugin;
    }
    if (b.visible!==undefined) block.visible=b.visible;
    if (b.subtitle!==undefined) block.subtitle=text(b.subtitle,120);
    if (b.text!==undefined) block.text=text(b.text,12000);
    const required = publish && b.visible!==false;
    if (b.items!==undefined) block.items=parseItems(b.items,required);
    if (required && (!block.title.trim() || (b.kind!=="tags" && b.kind!=="block" && !block.text?.trim() && !block.items?.length)))
      throw new Error("请填写公开模块的标题及正文或条目。");
    return block;
  });
}
