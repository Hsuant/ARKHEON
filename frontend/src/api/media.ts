import { uploadLimit, type MediaPage } from "../models/media";
import { request } from "./response.ts";

const path = "/admin/media/library";

export function listMedia(filters:URLSearchParams,signal:AbortSignal):Promise<MediaPage> {
  return request(path+"?"+filters,{signal});
}

export async function uploadImage(file:File,category:string):Promise<{id:string;duplicate:boolean}> {
  if (file.size>uploadLimit) throw new Error("单张图片不得超过 12 MB。");
  const body = new FormData();
  body.set("image",file);
  body.set("category",category);
  return request(path,{method:"POST",body});
}

export async function updateImages(ids:string[],fields?:{category:string;name?:string;alt?:string}) {
  await request(path,{method:fields ? "PATCH" : "DELETE",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({ids,...fields})});
}

export async function updateCategory(category:string,remove:boolean) {
  await request(path,{method:remove ? "DELETE" : "PATCH",headers:{"Content-Type":"application/json"},
    body:JSON.stringify({type:"category",category})});
}
