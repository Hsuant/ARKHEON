import { fontIds, type ThemeConfig } from "../contracts/theme.ts";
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
