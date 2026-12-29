import { baseDesign, themeName } from "../contracts/theme.ts";
import { request } from "./source.ts";
import { availableTheme, pluginCatalog, defaultTheme } from "../domain/theme.ts";
import { activePlugins, initialPlugins } from "../domain/plugins.ts";
import { published } from "../services/documentsService.ts";
import { preferences, resolvePolicy } from "../domain/appearance.ts";

export interface AppearanceSource {
  read():Promise<unknown>;
}

export class HttpAppearanceSource implements AppearanceSource {
  private readonly url:string;
  constructor(url:string) { this.url=url; }
  async read() {
    const response = await request(this.url);
    if (!response.ok) throw new Error("Appearance API: "+response.status);
    return response.json();
  }
}

export async function loadAppearance(cookie?:string) {
  const url = process.env.ARKHEON_APPEARANCE_URL;
  const plugins = activePlugins(published("plugins") ?? initialPlugins);
  const catalog = pluginCatalog(plugins);
  const local = !url && published("theme");
  const design = local && "profiles" in local ? baseDesign(local) : "journal";
  const active = local && ("profiles" in local ? local.profiles[local.active] : local);
  const config = {...(active ? availableTheme(active,plugins) : defaultTheme(plugins)),design};
  let data:unknown = config;
  if (url) {
    try {
      data = await new HttpAppearanceSource(url).read();
    } catch (error) {
      console.warn("Appearance API unavailable, using built-in settings.",error);
    }
  }
  const policy = resolvePolicy(catalog,data);
  const saved = preferences(cookie,policy);
  return { policy, saved, config, plugins, name:local && "profiles" in local ? themeName(local) : "Journal" };
}
