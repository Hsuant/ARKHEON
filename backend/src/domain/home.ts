import type { Plugins } from "../contracts/plugins.ts";
import { checkBlock, parseItems } from "./blocks.ts";
import { blockDefaults, type HomeConfig } from "../contracts/home.ts";

export function parseHome(input:unknown,plugins?:Plugins):HomeConfig {
  const value = input as HomeConfig;
  if (value?.schemaVersion!==1 || !Array.isArray(value.blocks) || value.blocks.length>24)
    throw new Error("请使用有效的首页配置，最多添加 24 个模块。");
  const ids = new Set<string>();
  const blocks=value.blocks.map(block=>{
    if (!block || typeof block.type!=="string" || !Object.hasOwn(blockDefaults,block.type) ||
        typeof block.id!=="string" || !(block.id===block.type || /^block-[a-z0-9-]{1,48}$/.test(block.id)) ||
        ids.has(block.id) || typeof block.enabled!=="boolean")
      throw new Error("请检查模块类型、标识和显示状态。");
    ids.add(block.id);
    const fields = blockDefaults[block.type];
    if (Object.keys(block).length!==Object.keys(fields).length+3)
      throw new Error("请检查模块配置字段。");
    for (const key of Object.keys(fields)) {
      if (key==="items") continue;
      const field:unknown = Reflect.get(block,key);
      if (key==="limit") {
        if (block.type==="archive" && field==="all") continue;
        if (typeof field!=="number" || !Number.isInteger(field) || field<1 || field>(block.type==="topics" ? 3 : 6))
          throw new Error("请检查文章显示数量。");
      } else {
        const max = key==="subtitle" ? 120 : key==="text" ? 3000 : key==="intro" ? 400 : key==="label" ? 8 : key==="button" ? 24 : 100;
        if (typeof field!=="string" || field.length>max || (key==="label" && !field.trim()))
          throw new Error("请填写导航名称（1–8 字），并检查模块文字长度。");
      }
    }
    if (block.type!=="block") return block;
    checkBlock(block.plugin,plugins,!block.enabled);
    return {...block,items:parseItems(block.items,false)};
  });
  if (!blocks.some(b=>b.enabled)) throw new Error("首页至少需要一个可见模块。");
  return {schemaVersion:1,blocks};
}
