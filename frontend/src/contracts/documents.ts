import type { ThemeConfig } from "./theme.ts";
import type { Plugins } from "./plugins.ts";
import type { AboutContent } from "./profile.ts";
import type { FooterContent } from "./footerConfig.ts";

export type ArticleIdMethod = "uuid"|"sequence"|"sha256";
export type Documents = {
  settings:{domain:string;idMethod?:ArticleIdMethod};
  plugins:Plugins; theme:ThemeConfig; about:AboutContent; footer:FooterContent & {enabled:boolean};
};
export type DocumentName = keyof Documents;
export type Edition<T> = {
  draft:T; published:T; revision:number; savedAt:number|null; publishedAt:number|null;
};
