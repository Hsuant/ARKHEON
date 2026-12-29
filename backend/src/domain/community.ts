import type { BlockPack, Offer } from "../contracts/community.ts";

function label(value:unknown,max:number) {
  return typeof value==="string" && !!value.trim() && value.length<=max;
}

function metadata(item:Offer|BlockPack) {
  return item && (item.kind==="theme" || item.kind==="block") &&
    typeof item.id==="string" && /^[a-z][a-z0-9-]{0,63}$/.test(item.id) && !Object.hasOwn(Object.prototype,item.id) &&
    typeof item.version==="string" && /^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(item.version) &&
    label(item.name,40) && label(item.publisher,80) && label(item.description,500);
}

export function parseIndex(input:unknown):Offer[] {
  const index=input as {api:number;packages:Offer[]};
  if (index?.api!==1 || !Array.isArray(index.packages) || index.packages.length>200)
    throw Error("仓库索引格式错误或 API 版本不兼容。");
  const keys=new Set<string>();
  for (const entry of index.packages) {
    if (!metadata(entry) || Object.keys(entry).length!==7 || typeof entry.sha256!=="string" ||
        !/^[a-f0-9]{64}$/.test(entry.sha256)) throw Error("仓库条目或校验值无效。");
    const key=entry.kind+"/"+entry.id;
    if (keys.has(key)) throw Error("仓库中存在重复的扩展标识。");
    keys.add(key);
  }
  return index.packages;
}

export function parseBlockPack(input:unknown):BlockPack {
  const pack=input as BlockPack;
  if (!metadata(pack) || pack.kind!=="block" || pack.api!==1 || Object.keys(pack).length!==11 ||
      !["list","cards","timeline"].includes(pack.layout) || !["items","articles"].includes(pack.source) ||
      !Number.isInteger(pack.limit) || pack.limit<1 || pack.limit>(pack.source==="articles" ? 6 : 100) ||
      !Array.isArray(pack.fields) || !pack.fields.includes("title") ||
      new Set(pack.fields).size!==pack.fields.length || pack.fields.some(f=>!["title","year","detail"].includes(f)))
    throw Error("页面模块的版本、布局、数据来源或字段无效。");
  return pack;
}
