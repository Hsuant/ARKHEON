import { parseReading } from "./reading.ts";
import { parseHome } from "./home.ts";
import type { DocumentName } from "../contracts/documents.ts";
import { parseThemeDocument } from "./theme.ts";
import { parseProfile } from "./profile.ts";
import { footerConfig } from "./footerConfig.ts";
import { parsePlugins, type Plugins } from "./plugins.ts";

export function parseDocument(name:DocumentName,input:unknown,plugins?:Plugins) {
  if (name==="reading") return parseReading(input);
  if (name==="home") return parseHome(input,plugins);
  if (name==="settings") {
    const {domain,idMethod} = (input ?? {}) as {domain?:unknown;idMethod?:unknown};
    if (typeof domain!=="string" || domain.length>253 || !/\.[a-z]{2,63}$/.test(domain)
      || !domain.split(".").every(label=>/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))
      throw new Error("请填写完整的小写域名，不含协议、端口和路径。");
    if (idMethod===undefined) return {domain};
    if (idMethod!=="uuid" && idMethod!=="sequence" && idMethod!=="sha256") throw new Error("请选择有效的文章 ID 生成方式。");
    return {domain,idMethod} as const;
  }
  if (name==="plugins") return parsePlugins(input);
  if (name==="theme") return parseThemeDocument(input,plugins);
  if (name==="about") return parseProfile(input);
  const value = input as {enabled:boolean};
  if (!value || typeof value.enabled!=="boolean") throw new Error("请设置页脚显示状态。");
  try {
    // Validate hidden content as well so re-enabling the footer is always safe.
    return {...footerConfig({...value,enabled:true})!,enabled:value.enabled};
  } catch {
    throw new Error("请检查品牌、分组名称与链接。链接需填写名称及站内路径、HTTP(S) 或 mailto 地址。");
  }
}
