import { optionsForPlugins, packages } from "../domain/plugins.ts";
import { published } from "../storage/documentStore.ts";

export function activeBlocks() {
  return optionsForPlugins("block",published("plugins") ?? {});
}

export function enabledBlock(id?:string) {
  const item=id && published("plugins")?.[id];
  return !!item && item.enabled && (!!item.remote || packages.some(p=>p.kind==="block" && p.id===id));
}

export function requireBlock(id?:string) {
  if (!enabledBlock(id)) throw new Error("请先在插件管理中启用并发布该模块，或隐藏此模块。");
}
