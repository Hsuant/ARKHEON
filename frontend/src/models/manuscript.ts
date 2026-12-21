export { validImage } from "../contracts/links";

import type { Draft } from "../contracts/manuscript.ts";
export * from "../contracts/manuscript.ts";

export function createDraft():Draft {
  return {revision:0,live:false,changed:false,savedAt:0,data:{
    id:"post-"+crypto.randomUUID().slice(0,8),date:new Date().toLocaleDateString("sv-SE",{timeZone:"Asia/Shanghai"}),
    title:"",topic:"",category:"",summary:"",author:"",tags:"",cover:"",markdown:"",
  }};
}

