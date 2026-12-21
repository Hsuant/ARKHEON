import type { Palette } from "../contracts/palettes.ts";
export { colorNames, type Palette } from "../contracts/palettes.ts";
export const themes = [
  {id:"academia",label:"象牙白"},
  {id:"midnight",label:"午夜蓝"},
  {id:"sage",label:"鼠尾草"},
];

export const palettes:Record<string,Palette> = {
  academia:{paper:"#f8f6ef",ink:"#191b20",muted:"#61605b",blue:"#294e89",circuit:"#244577",mist:"#94c1fb",gold:"#f7bd86"},
  midnight:{paper:"#101824",ink:"#eef2fb",muted:"#afbcd1",blue:"#a0cdff",circuit:"#7dbfff",mist:"#597dc4",gold:"#f2bc82"},
  sage:{paper:"#edf1e7",ink:"#132f28",muted:"#485e53",blue:"#16634c",circuit:"#175941",mist:"#81cbb3",gold:"#daa45a"},
};
