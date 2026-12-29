import type { Palette } from "./palettes.ts";
import type { Settings } from "./appearance.ts";
import type { ReadingConfig } from "./reading.ts";

export const designs = {
  journal:{name:"Journal",version:"1.0.0",home:"journal",scene:true,article:["immersive","simple"]},
  minimal:{name:"Minimal",version:"1.0.0",home:"stack",scene:false,article:["simple"]},
} as const;
export type Design = keyof typeof designs;
export type ThemeInfo = {kind:"theme";api:1;id:string;name:string;version:string;base:Design};
export type ThemeLibrary = {active:string;profiles:Record<string,ThemeConfig>;imports?:Record<string,ThemeInfo>};

export function baseDesign(library:ThemeLibrary,id=library.active):Design {
  return library.imports?.[id]?.base ?? id as Design;
}

export function themeName(library:ThemeLibrary,id=library.active) {
  return library.imports?.[id]?.name ?? designs[id as Design].name;
}

export function selectedTheme(library:ThemeLibrary):ThemeConfig {
  return {...library.profiles[library.active],design:baseDesign(library)};
}

export function themePack(library:ThemeLibrary) {
  const {active,profiles,imports}=library;
  const {logo,design,...config}=profiles[active];
  const info=imports?.[active] ?? {kind:"theme",api:1,id:active+"-copy",name:themeName(library)+" 副本",
    version:"1.0.0",base:baseDesign(library)};
  return {...info,config};
}

export function themedReading(settings:ReadingConfig,design:Design="journal"):ReadingConfig {
  const {article,scene} = designs[design];
  return {...settings,template:article.find(id=>id===settings.template) ?? article[0],animated:scene && settings.animated};
}

export const fontIds = ["song","hei","kai"] as const;
export type ThemeConfig = {
  design?:Design;
  defaults:Settings;
  enabled:Record<keyof Settings,string[]>;
  colors:Record<string,Palette>;
  heading:typeof fontIds[number];
  body:typeof fontIds[number];
  size:number;
  margin:number;
  mirror:boolean;
  animated:boolean;
  logo:string;
};
