import type { Manifest } from "../contracts/plugins.ts";

export const releases = ["1.1.0","1.0.0"];
const fields = new Set(["id","label","description","kind","api","publisher","source","versions","capabilities","optional","requires"]);
const text = (s:unknown,limit:number)=>typeof s==="string" && !!s.trim() && s.length<=limit;
const unique = (value:unknown):value is string[]=>Array.isArray(value) && value.length>0 &&
  value.every(v=>typeof v==="string") && new Set(value).size===value.length;

// Metadata is never a module specifier. Executable loaders remain in the browser registry.
export function validateCatalog(input:unknown):Manifest[] {
  if (!Array.isArray(input) || !input.length) throw Error("插件目录为空或格式错误。");
  const byId = new Map<string,Manifest>();
  for (const pkg of input) {
    if (!pkg || typeof pkg.id!=="string" || !/^[a-z][a-z0-9-]{0,63}$/.test(pkg.id) ||
        Object.hasOwn(Object.prototype,pkg.id) || byId.has(pkg.id)) throw Error("插件标识无效或重复。");
    const {id,kind,versions,capabilities,requires} = pkg;
    if (Object.keys(pkg).some(k=>!fields.has(k)) || !text(pkg.publisher,80) || !text(pkg.label,80) ||
        !text(pkg.description,500) || !["builtin","community"].includes(pkg.source) ||
        (pkg.optional!==undefined && typeof pkg.optional!=="boolean") ||
        (pkg.source==="community" && !pkg.optional)) throw Error(id+" 清单格式无效，社区插件需按需安装。");
    if (pkg.api!==1 || !unique(versions) || versions.some(v=>!releases.includes(v)))
      throw Error(id+" 的宿主 API 或版本不兼容。");
    if (!unique(capabilities) || !(kind==="scene" ? capabilities.includes("scene.render") &&
        capabilities.every(c=>c==="scene.render" || c==="scene.poster") :
        kind==="block" ? pkg.source==="community" && capabilities.includes("block.render") &&
        capabilities.every(c=>c==="block.render" || c==="block.articles") :
        capabilities.length===1 && (kind==="motion" && capabilities[0]==="motion.transform" ||
          kind==="discussion" && id==="comments" && pkg.source==="builtin" && capabilities[0]==="article.comments")))
      throw Error(id+" 声明了不受支持的能力。");
    if (requires!==undefined && (!requires || typeof requires.id!=="string" || typeof requires.version!=="string" ||
        Object.keys(requires).length!==2)) throw Error(id+" 依赖声明无效。");
    byId.set(id,pkg);
  }
  const checked = new Set<string>();
  for (const pkg of byId.values()) {
    let current = pkg;
    const path = new Set<string>();
    while (!checked.has(current.id) && current.requires) {
      if (path.has(current.id)) throw Error(current.id+" 存在循环依赖。");
      path.add(current.id);
      const dep = byId.get(current.requires.id);
      if (!dep?.versions.includes(current.requires.version)) throw Error(current.id+" 缺少兼容的前置插件。");
      current = dep;
    }
    for (const id of path) checked.add(id);
  }
  return [...byId.values()];
}
