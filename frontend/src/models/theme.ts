import type { ThemeConfig } from "../contracts/theme";
export type { ThemeConfig } from "../contracts/theme";
import type { Plugins, Manifest } from "../contracts/plugins";

export const fonts = {
  song:{label:"宋体",family:'"Source Han Serif SC","Noto Serif SC","Songti SC",STSong,SimSun,serif'},
  hei:{label:"黑体",family:'"Source Han Sans SC","PingFang SC","Microsoft YaHei",sans-serif'},
  kai:{label:"楷体",family:'KaiTi,"Kaiti SC",STKaiti,serif'},
} satisfies Record<ThemeConfig["heading"],{label:string;family:string}>;

export function previewTheme(theme:ThemeConfig,plugins:Plugins,packages:Manifest[]) {
  const {defaults,enabled} = structuredClone(theme);
  for (const kind of ["scene","motion"] as const) {
    const active = packages.filter(pkg=>pkg.kind===kind && plugins[pkg.id]?.enabled).map(pkg=>pkg.id);
    const selected = active.filter(id=>enabled[kind].includes(id));
    enabled[kind] = selected.length ? selected : active;
    if (!enabled[kind].includes(defaults[kind])) defaults[kind] = enabled[kind][0];
  }
  return {...theme,defaults,enabled};
}
