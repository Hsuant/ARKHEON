import { validHref } from "../contracts/links.ts";

import type { FooterContent, FooterGroup, FooterLink } from "../contracts/footerConfig.ts";
export type { FooterContent } from "../contracts/footerConfig.ts";

const defaults = {
  brand:"ARKHEON",
  tagline:"A Personal Journal",
  description:"个人研究笔记、项目记录与日常随笔。",
  groups:[
    { title:"阅读", links:[
      { label:"本期选读", href:"/#feature" },
      { label:"专题阅读", href:"/topics" },
    ] },
    { title:"检索", links:[
      { label:"文章归档", href:"/archive" },
      { label:"全站搜索", href:"/search" },
    ] },
    { title:"站点", links:[
      { label:"返回封面", href:"/#cover" },
      { label:"关于我", href:"/about" },
    ] },
  ] as FooterGroup[],
  copyright:`© ${new Date().getFullYear()} ARKHEON`,
  links:[] as FooterLink[],
  topLabel:"回到顶部",
};

function validLink(link:FooterLink) {
  if (!link || typeof link.label!=="string" || !link.label.trim()) return false;
  return validHref(link.href);
}

export function footerConfig(data:unknown):FooterContent|null {
  if (!data || typeof data!=="object" || Array.isArray(data)) throw new Error("Invalid footer");
  const input = data as Partial<FooterContent> & { enabled?:boolean };
  if (input.enabled===false) return null;
  const result = {...defaults,...input};
  const validLinks = (links:FooterLink[])=>Array.isArray(links) && links.every(validLink);
  if ((input.enabled!==undefined && input.enabled!==true)
    || ![result.brand,result.tagline,result.description,result.copyright,result.topLabel].every(s=>typeof s==="string")
    || !result.brand.trim() || !validLinks(result.links)
    || !Array.isArray(result.groups) || !result.groups.every(group=>group && typeof group.title==="string"
      && group.title.trim() && validLinks(group.links))) throw new Error("Invalid footer configuration");
  return result;
}
