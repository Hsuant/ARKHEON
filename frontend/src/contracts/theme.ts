import type { Palette } from "./palettes.ts";
import type { Settings } from "./appearance.ts";

export const fontIds = ["song","hei","kai"] as const;
export type ThemeConfig = {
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
