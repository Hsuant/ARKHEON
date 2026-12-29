import type { BlockPack } from "./community.ts";
import type { ArticleSummary } from "./article.ts";
import type { ProfileItem } from "./profile.ts";

export type BlockProps = {
  title:string;subtitle?:string;text?:string;items:ProfileItem[];
  articles:ArticleSummary[];placement:"home"|"page";preview:boolean;
};
export type Kind = "scene"|"motion"|"discussion"|"block";
export type Manifest = {
  id:string; label:string; kind:Kind; description:string; optional?:boolean;
  publisher:string; source:"builtin"|"community"; api:1; versions:string[];
  capabilities:("scene.render"|"scene.poster"|"motion.transform"|"article.comments"|"block.render"|"block.articles")[];
  requires?:{id:string;version:string};
};
export type Registry = {packages:Manifest[];releases:string[]};
export type Installation = {version:string;enabled:boolean;amount:number;image:string;remote?:BlockPack};
export type Plugins = Record<string,Installation>;

export function blockManifests(plugins:Plugins) {
  const all:Manifest[]=[];
  for (const [id,{remote}] of Object.entries(plugins)) {
    if (!remote) continue;
    all.push({id,label:remote.name,kind:"block",description:remote.description,publisher:remote.publisher,
      source:"community",optional:true,api:1,versions:[plugins[id].version],
      capabilities:remote.source==="articles" ? ["block.render","block.articles"] : ["block.render"]});
  }
  return all;
}

export function dependencyError(plugins:Plugins,packages:Manifest[]) {
  for (const {id,label,requires} of packages) {
    const item = plugins[id];
    if (!item || !requires) continue;
    const dep = plugins[requires.id];
    if (dep?.version===requires.version && (!item.enabled || dep.enabled)) continue;
    const name = packages.find(p=>p.id===requires.id)?.label ?? requires.id;
    return label+" 需要"+(item.enabled ? "启用" : "安装")+" "+name+" "+requires.version+"，请先调整依赖。";
  }
  for (const kind of ["scene","motion"]) {
    if (!packages.some(pkg=>pkg.kind===kind && plugins[pkg.id]?.enabled))
      return "请至少保留一个启用的场景和一个启用的转场。";
  }
}
