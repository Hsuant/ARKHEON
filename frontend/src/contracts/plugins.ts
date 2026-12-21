export type Kind = "scene"|"motion"|"discussion";
export type Manifest = {
  id:string; label:string; kind:Kind; description:string; optional?:boolean;
  publisher:string; source:"builtin"|"community"; api:1; versions:string[];
  capabilities:("scene.render"|"scene.poster"|"motion.transform"|"article.comments")[];
  requires?:{id:string;version:string};
};
export type Registry = {packages:Manifest[];releases:string[]};
export type Installation = {version:string;enabled:boolean;amount:number;image:string};
export type Plugins = Record<string,Installation>;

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
