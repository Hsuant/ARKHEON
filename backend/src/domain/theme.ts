import { isDeepStrictEqual } from "node:util";
import { designs, fontIds, type ThemeInfo, type Design, type ThemeConfig, type ThemeLibrary } from "../contracts/theme.ts";
export type { ThemeConfig } from "../contracts/theme.ts";
import { themes, palettes, colorNames, type Palette } from "./palettes.ts";
import { initialPlugins, optionsForPlugins, type Plugins } from "./plugins.ts";
import { fields, resolvePolicy, type Options } from "./appearance.ts";
import { mediaId, mediaUrl } from "../contracts/media.ts";

export function pluginCatalog(plugins:Plugins):Options {
  return {theme:themes,scene:optionsForPlugins("scene",plugins),motion:optionsForPlugins("motion",plugins)};
}
export const catalog = pluginCatalog(initialPlugins);

export const initialTheme:ThemeConfig = {
  defaults:{theme:themes[0].id,scene:catalog.scene[0].id,motion:catalog.motion[0].id},
  enabled:{theme:themes.map(t=>t.id),scene:catalog.scene.map(t=>t.id),motion:catalog.motion.map(t=>t.id)},
  colors:palettes,heading:"song",body:"hei",size:100,margin:5,mirror:false,animated:true,logo:"",
};

export function defaultTheme(plugins:Plugins) {
  const options = pluginCatalog(plugins);
  return availableTheme({...initialTheme,enabled:{theme:initialTheme.enabled.theme,
    scene:options.scene.map(p=>p.id),motion:options.motion.map(p=>p.id)}},plugins);
}

export function themeLibrary(saved:ThemeLibrary|ThemeConfig,plugins=initialPlugins):ThemeLibrary {
  if ("profiles" in saved) return {...saved,profiles:Object.fromEntries(
    Object.entries(saved.profiles).map(([id,profile])=>[id,availableTheme(profile,plugins)]))};
  const minimal = structuredClone(defaultTheme(plugins));
  minimal.animated=false;
  minimal.logo=saved.logo;
  return {active:"journal",profiles:{journal:availableTheme(saved,plugins),minimal}};
}

function validateInfo(info:ThemeInfo) {
  if (!info || Object.keys(info).length!==6 || info.kind!=="theme" || info.api!==1 ||
      typeof info.id!=="string" || !/^[a-z][a-z0-9-]{0,63}$/.test(info.id) ||
      Object.hasOwn(designs,info.id) || Object.hasOwn(Object.prototype,info.id) ||
      typeof info.base!=="string" || !Object.hasOwn(designs,info.base) ||
      typeof info.version!=="string" || !/^\d{1,4}\.\d{1,4}\.\d{1,4}$/.test(info.version) ||
      typeof info.name!=="string" || !info.name.trim() || info.name.length>40)
    throw new Error("主题包标识、名称、版本或基础布局无效。");
}

function parseProfile(config:unknown,base:Design,plugins:Plugins) {
  const profile=parseTheme(config,plugins);
  if (base==="minimal" && (profile.animated || profile.mirror)) throw new Error("Minimal 仅支持静态单栏布局。");
  return profile;
}

export function parseThemePack(input:unknown,plugins=initialPlugins) {
  if (!input || typeof input!=="object") throw new Error("请选择 JSON 主题包。");
  const {config,...info}=input as ThemeInfo & {config:ThemeConfig};
  validateInfo(info);
  const profile=parseProfile({...config,logo:""},info.base,plugins);
  const {logo,...supported}=profile;
  if (!isDeepStrictEqual(config,supported)) throw new Error("主题包只能包含支持的外观设置，请移除脚本、媒体和额外字段。");
  return {info,profile};
}

export function parseThemeDocument(input:unknown,plugins=initialPlugins) {
  if (!input || typeof input!=="object" || !("profiles" in input || "active" in input))
    return parseTheme(input,plugins);
  const {active,profiles,imports={}} = input as ThemeLibrary;
  if (!imports || typeof imports!=="object" || Array.isArray(imports) || Object.keys(imports).length>16)
    throw new Error("最多安装 16 个导入主题。");
  const ids=[...Object.keys(designs),...Object.keys(imports)];
  if (!ids.includes(active) || !profiles || Object.keys(profiles).length!==ids.length)
    throw new Error("请选择已安装的主题并保留全部主题设置。");
  const result:ThemeLibrary={active,profiles:{}};
  for (const [id,info] of Object.entries(imports)) {
    validateInfo(info);
    if (id!==info.id) throw new Error("主题标识不匹配。");
    (result.imports??={})[id]=info;
  }
  for (const id of ids) result.profiles[id]=parseProfile(profiles[id],imports[id]?.base ?? id as Design,plugins);
  return result;
}

// Reconcile saved choices after installing or removing themes and plugins.
export function availableTheme(config:ThemeConfig,plugins=initialPlugins) {
  const {defaults,options} = resolvePolicy(pluginCatalog(plugins),config);
  const enabled = {...config.enabled};
  for (const field of fields) enabled[field] = options[field].map(item=>item.id);
  return {...config,defaults,enabled,colors:{...palettes,...config.colors}};
}

export function parseTheme(input:unknown,plugins=initialPlugins):ThemeConfig {
  const catalog = pluginCatalog(plugins);
  const value = input as ThemeConfig;
  const result = structuredClone(initialTheme);
  for (const field of fields) {
    const ids = value?.enabled?.[field];
    const id = value?.defaults?.[field];
    if (!Array.isArray(ids) || !ids.includes(id) || ids.some(key=>!catalog[field].some(item=>item.id===key)))
      throw new Error("默认选项必须属于已启用的主题或插件。");
    result.enabled[field] = [...new Set(ids)];
    result.defaults[field] = id;
  }
  for (const {id} of themes) {
    for (const key of Object.keys(colorNames) as (keyof Palette)[]) {
      const color = value.colors?.[id]?.[key];
      if (typeof color!=="string" || !/^#[a-f0-9]{6}$/i.test(color)) throw new Error("请使用六位十六进制颜色。");
      result.colors[id][key] = color;
    }
  }
  const {heading,body,size,margin,mirror,animated,logo} = value;
  if (![heading,body].every(key=>typeof key==="string" && fontIds.includes(key)) ||
    !Number.isInteger(size) || size<85 || size>125 || !Number.isInteger(margin) || margin<3 || margin>9 ||
    typeof mirror!=="boolean" || typeof animated!=="boolean") throw new Error("请检查字体、版式和动效设置。");
  const id = typeof logo==="string" && mediaId(logo);
  if (logo!=="" && (!id || mediaUrl(id)!==logo))
    throw new Error("请从媒体库选择首页标志。");
  return {...result,heading,body,size,margin,mirror,animated,logo};
}
