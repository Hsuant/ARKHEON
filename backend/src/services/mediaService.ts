import { createHash, randomUUID } from "node:crypto";
import { logActivity } from "../storage/activity.ts";
import sharp from "sharp";
import { pageSize, uploadLimit } from "../contracts/media.ts";
import { imageByDigest, imageData, insertImage, removeImage, updateImage } from "../storage/images.ts";
export { queryMedia } from "../storage/images.ts";
import { transaction } from "../storage/database.ts";

function field(value:unknown,max:number) {
  if (typeof value!=="string" || value.length>max || /[\x00-\x1f]/.test(value))
    throw new Error("请检查图片信息的格式和长度。");
  return value.trim();
}

export async function storeImage(bytes:Buffer,filename:string,category:string) {
  if (!bytes.length || bytes.length>uploadLimit) throw new Error("单张图片不能超过 12 MB。");
  const group = field(category,40) || "未分类";
  const name = field(filename.replace(/\.[^.]+$/,"").slice(0,100),100) || "未命名图片";
  const digest = createHash("sha256").update(bytes).digest("hex");
  const existing = imageByDigest(digest);
  if (existing) return {id:String(existing.id),duplicate:true};
  const source = sharp(bytes,{limitInputPixels:40000000,failOn:"warning"});
  let optimized,thumb;
  try {
    const meta = await source.metadata();
    if (!["png","jpeg","webp"].includes(meta.format) || (meta.pages ?? 1)>1) throw new Error();
    optimized = await source.rotate().resize(2400,2400,{fit:"inside",withoutEnlargement:true})
      .webp({quality:84}).toBuffer({resolveWithObject:true});
    thumb = await sharp(optimized.data).resize(480,480,{fit:"inside",withoutEnlargement:true}).webp({quality:74}).toBuffer();
  } catch {
    throw new Error("请使用有效的 JPG、PNG 或静态 WebP 图片，像素总数不超过 4000 万。");
  }
  const id = randomUUID();
  return transaction(()=>{
    const inserted = insertImage(id,digest,name,group,bytes.length,optimized,thumb);
    if (inserted) logActivity("media","上传图片",name);
    return inserted ? {id,duplicate:false} : {id:String(imageByDigest(digest)!.id),duplicate:true};
  });
}

export type MediaEdit = {ids:string[];category:string;name?:string;alt?:string};

export function manageMedia(input:MediaEdit,remove:boolean) {
  if (!Array.isArray(input?.ids) || !input.ids.length || input.ids.length>pageSize ||
    input.ids.some(id=>typeof id!=="string")) throw new Error("请选择当前页中的图片。");
  const ids = new Set(input.ids);
  transaction(()=>{
    const category = remove ? "" : field(input.category,40) || "未分类";
    let metadata;
    if (!remove && ids.size===1 && input.name!==undefined) {
      const name = field(input.name,100);
      if (!name) throw new Error("请填写图片名称。");
      metadata = {name,alt:field(input.alt,200)};
    }
    for (const id of ids) {
      const changed = remove ? removeImage(id) : updateImage(id,category,metadata);
      if (!changed) throw new Error("图片不存在，请刷新后重试。");
    }
    logActivity("media",remove ? "删除图片" : "更新媒体",ids.size+" 张图片");
  });
}

export function readImage(id:string,thumb:boolean,admin=false) {
  const data = imageData(id,thumb,admin);
  if (!data) return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  return new Response(new Uint8Array(data),{headers:{
    "Content-Type":"image/webp","X-Content-Type-Options":"nosniff","Cache-Control":admin ? "private, no-store" : "no-cache",
  }});
}
