import type { Installation } from "../../contracts/plugins";
import { previewUrl } from "../../models/media";
import type { CSSProperties } from "react";
import { fonts, type ThemeConfig } from "../../models/theme";
import type { Palette } from "../../contracts/palettes";

export function colorStyle(palette:Palette) {
  return Object.fromEntries(Object.entries(palette).map(([key,color])=>["--"+key,color]));
}

export function sceneStyle(scene:Installation,preview=false) {
  return {
    "--scene-image":scene.image ? "url("+(preview ? previewUrl(scene.image) : scene.image)+")" : "",
    "--scene-size":String(scene.amount/100),
  };
}

export function layoutStyle(config:ThemeConfig) {
  return {
    "--song":fonts[config.heading].family,
    "--sans":fonts[config.body].family,
    "--text-scale":String(config.size/100),
    "--page-margin":config.margin+"vw",
    "--intro-side":config.mirror ? "auto" : "0px",
    "--figure-center":config.mirror ? "29%" : "71%",
  };
}

export function themeStyle(config:ThemeConfig,id:string,scene:Installation,preview=false):CSSProperties {
  return {...colorStyle(config.colors[id]),...sceneStyle(scene,preview),...layoutStyle(config)} as CSSProperties;
}
