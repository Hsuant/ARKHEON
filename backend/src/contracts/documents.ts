import type { ReadingConfig } from "./reading.ts";
import type { HomeConfig } from "./home.ts";
import type { ThemeConfig, ThemeLibrary } from "./theme.ts";
import type { Plugins } from "./plugins.ts";
import type { AboutContent } from "./profile.ts";
import type { FooterContent } from "./footerConfig.ts";

export type ArticleIdMethod = "uuid"|"sequence"|"sha256";
export type Documents = {
  home:HomeConfig; reading:ReadingConfig;
  settings:{domain:string;idMethod?:ArticleIdMethod};
  plugins:Plugins; theme:ThemeLibrary|ThemeConfig; about:AboutContent; footer:FooterContent & {enabled:boolean};
};
export type DocumentName = keyof Documents;
export type Edition<T> = {
  draft:T; published:T; revision:number; savedAt:number|null; publishedAt:number|null;
};
