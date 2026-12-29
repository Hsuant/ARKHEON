import { customPage, fixedPages, type PageConfig } from "../contracts/pages.ts";
import { blocks, text } from "../domain/blocks.ts";
import { published } from "../storage/documentStore.ts";
import { requireBlock } from "./blocks.ts";
import { transaction } from "../storage/database.ts";
import { logActivity } from "../storage/activity.ts";
import { pageEdition, writePage } from "../storage/pages.ts";

function parsePage(id:string,input:unknown,publish:boolean):PageConfig {
  const p=input as PageConfig;
  if (!p || !Number.isInteger(p.size) || p.size<1 || p.size>48 ||
      [p.filters,p.compact,p.navigation].some(v=>typeof v!=="boolean"))
    throw new Error("请检查分页数量和页面开关。");
  const title=text(p.title,60).trim();
  if (!title) throw new Error("请填写页面标题。");
  const plugins=published("plugins");
  const before=blocks(p.before,id,publish,plugins),after=blocks(p.after,id,publish,plugins);
  if (publish) for (const b of [...before,...after]) if (b.kind==="block" && b.visible!==false) requireBlock(b.plugin);
  if (customPage(id) && (after.length || (publish && !before.some(b=>b.visible!==false))))
    throw new Error("自定义页面需要至少一个公开模块。");
  return {title,before,after,size:p.size,filters:p.filters,compact:p.compact,
    priority:text(p.priority,600),placeholder:text(p.placeholder,100),navigation:p.navigation};
}

export function savePage(id:string,revision:number,input:unknown,action:string) {
  if (typeof id!=="string" || (!customPage(id) && !Object.hasOwn(fixedPages,id)) ||
      !["publish","draft","withdraw"].includes(action)) throw new Error("请检查页面地址或操作。");
  return transaction(()=>{
    const current=pageEdition(id);
    const withdraw=action==="withdraw",publish=action==="publish";
    if (withdraw && (!customPage(id) || !current.published)) throw new Error("只能撤回已发布的自定义页面。");
    const draft=withdraw ? current.draft : parsePage(id,input,publish);
    const published=withdraw ? null : publish ? draft : current.published;
    const snapshot={draft,published,revision:revision+1};
    writePage(id,revision,snapshot,action!=="draft");
    logActivity("pages",withdraw ? "撤回页面" : publish ? "发布页面" : "保存草稿",draft.title);
    const menu=(page:PageConfig|null)=>page?.navigation ? page.title : "";
    return {snapshot,menuChanged:customPage(id) && menu(published)!==menu(current.published)};
  });
}
