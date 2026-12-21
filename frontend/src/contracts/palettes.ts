export const colorNames = {
  paper:"纸张",ink:"墨色",muted:"次要文字",blue:"强调色",circuit:"模型线条",mist:"柔光",gold:"高光",
};
export type Palette = Record<keyof typeof colorNames,string>;
