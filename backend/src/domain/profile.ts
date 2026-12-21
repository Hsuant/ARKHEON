import { validHref, validImage } from "../contracts/links.ts";

import type { AboutContent } from "../contracts/profile.ts";
export { publicProfile, type AboutContent } from "../contracts/profile.ts";

const text = (v:unknown)=>typeof v==="string" && !!v.trim();
const optional = (v:unknown)=>v===undefined || typeof v==="string";

export function parseProfile(value:unknown):AboutContent {
  const data = value as AboutContent;
  if (!data || !optional(data.name) || !text(data.headline) || !text(data.intro)
    || !Array.isArray(data.sections)) throw new Error("请填写简介标题与个人介绍。");
  if (!optional(data.avatar) || (data.avatar && !validImage(data.avatar)))
    throw new Error("请选择有效头像，或输入站内路径、HTTP(S) 图片地址。");
  for (const section of data.sections) {
    if (!section || !text(section.title) || !optional(section.subtitle) || !optional(section.text)
      || (section.visible!==undefined && typeof section.visible!=="boolean")
      || (section.items!==undefined && !Array.isArray(section.items)))
      throw new Error("请检查板块标题和内容格式。");
    if (section.visible!==false && !text(section.text) && !section.items?.length)
      throw new Error("公开板块需要正文或条目。");
    for (const item of section.items ?? []) {
      if (!item || !text(item.title) || !optional(item.detail) || !optional(item.year)
        || !optional(item.href) || (item.href && !validHref(item.href)))
        throw new Error("请检查条目标题和链接。链接支持站内路径、HTTP(S) 与 mailto。");
    }
  }
  return data;
}
