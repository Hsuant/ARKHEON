import catalog from "../content/plugins.json" with {type:"json"};
import community from "../content/community.json" with {type:"json"};
import { releases, validateCatalog } from "./manifest.ts";
export { releases };
import { mediaId, mediaUrl } from "../contracts/media.ts";

import { dependencyError as checkDependencies, type Kind, type Installation, type Plugins } from "../contracts/plugins.ts";
export type { Manifest, Kind, Installation, Plugins } from "../contracts/plugins.ts";

export const bundled = validateCatalog([...catalog,...community]);
export let packages = bundled;
export function usePackages(next:typeof bundled) {
  packages = next;
}
export function install(version=releases[0]):Installation {
  return {version,enabled:true,amount:100,image:""};
}
export const initialPlugins:Plugins = Object.fromEntries(packages.filter(p=>!p.optional).map(p=>[p.id,install(p.versions[0])]));

export function optionsForPlugins(kind:Kind,plugins:Plugins) {
  return packages.filter(p=>p.kind===kind && plugins[p.id]?.enabled).map(({id,label})=>({id,label}));
}

export function dependencyError(plugins:Plugins) {
  return checkDependencies(plugins,packages);
}

export function parsePlugins(input:unknown,registry=packages):Plugins {
  if (!input || typeof input!=="object" || Array.isArray(input)) throw new Error("插件清单格式无效。");
  const next:Plugins = {};
  for (const [id,item] of Object.entries(input)) {
    const pkg = registry.find(p=>p.id===id);
    if (!pkg || !item || !pkg.versions.includes(item.version)) throw new Error("插件或版本未在本站注册。");
    const {version,enabled,amount,image} = item;
    if (typeof enabled!=="boolean" || !Number.isInteger(amount) || amount<60 || amount>120 ||
        typeof image!=="string" || (image && !pkg.capabilities.includes("scene.poster")) ||
        ((version==="1.0.0" || pkg.kind==="discussion") && (amount!==100 || image))) throw new Error("请检查 "+pkg.label+" 的版本与参数。");
    const asset = mediaId(image);
    if (image && (!asset || mediaUrl(asset)!==image)) throw new Error("请从媒体库选择插件图版。");
    next[id] = {version,enabled,amount,image};
  }
  const issue = checkDependencies(next,registry);
  if (issue) throw new Error(issue);
  return next;
}

export function activePlugins(plugins:Plugins) {
  const active = Object.fromEntries(Object.entries(plugins).filter(([id,item])=>item.enabled && packages.some(p=>p.id===id)));
  // A missing npm directory after a restore must not take the public site offline.
  for (const kind of ["scene","motion"] as const) {
    if (!optionsForPlugins(kind,active).length) {
      const fallback = bundled.find(p=>p.kind===kind && initialPlugins[p.id])!;
      active[fallback.id] = initialPlugins[fallback.id];
    }
  }
  return active;
}
