import { createHash, randomUUID } from "node:crypto";
import { logActivity } from "../storage/activity.ts";
import sharp from "sharp";
import { pageSize, uploadLimit } from "../contracts/media.ts";
import { addCategory, removeCategory, imageByDigest, imageData, insertImage, removeImage, updateImage,
  pendingCleanup, deferCleanup, finishCleanup, imagesToMigrate, switchStorage } from "../storage/images.ts";
import { readFileData, writeFiles, deleteFiles } from "../storage/mediaFiles.ts";
import { mediaConfig } from "../storage/mediaConfig.ts";
import type { StorageState } from "../contracts/mediaStorage.ts";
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
  const id = randomUUID(), config = mediaConfig(), storage = config.target;
  let inserted = false;
  try {
    await writeFiles(storage,id,optimized.data,thumb,config);
    inserted = transaction(()=>{
      if (mediaConfig().revision!==config.revision) throw new Error("存储配置已更改。");
      const saved = insertImage(id,digest,name,group,bytes.length,optimized.info,storage);
      if (saved) logActivity("media","上传图片",name);
      return !!saved;
    });
    return inserted ? {id,duplicate:false} : {id:String(imageByDigest(digest)!.id),duplicate:true};
  } catch {
    throw new Error("图片保存失败，请检查媒体存储配置和写入权限。");
  } finally {
    if (!inserted) {
      try { await deleteFiles(storage,id,config); }
      catch { deferCleanup(id,storage); }
    }
  }
}

export function manageCategory(value:unknown,remove:boolean) {
  const name = field(value,40);
  if (!name || name==="未分类") throw new Error("请填写有效的自定义分类名称。");
  transaction(()=>{
    if (remove) {
      if (!removeCategory(name)) throw new Error("只能删除已有的空分类，请先移走分类中的图片。");
    } else if (!addCategory(name)) throw new Error("该分类已存在。");
    logActivity("media",remove ? "删除分类" : "新建分类",name);
  });
}

export type MediaEdit = {ids:string[];category:string;name?:string;alt?:string};

export async function manageMedia(input:MediaEdit,remove:boolean) {
  if (remove && migration?.running) throw new Error("图片正在迁移，请稍后再删除。");
  if (!Array.isArray(input?.ids) || !input.ids.length || input.ids.length>pageSize ||
    input.ids.some(id=>typeof id!=="string")) throw new Error("请选择当前页中的图片。");
  const ids = new Set(input.ids);
  transaction(()=>{
    const category = remove ? "" : field(input.category,40) || "未分类";
    if (!remove) addCategory(category);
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
  // Only unlink after all reference checks and the entire batch have committed.
  if (remove) await cleanupMedia(ids);
}

export async function cleanupMedia(ids?:Set<string>) {
  const pending = pendingCleanup().filter(row=>!ids || ids.has(String(row.id)));
  let failed = 0;
  for (const row of pending) {
    const id = String(row.id);
    try {
      await deleteFiles(String(row.storage),id);
      finishCleanup(id);
    } catch {
      failed++;
      console.error("媒体文件待清理，请重试 media:cleanup",id);
    }
  }
  return failed;
}

async function loadImage(id:string,thumb:boolean,admin:boolean) {
  const row = imageData(id,thumb,admin);
  if (!row) return null;
  return row.storage==="sqlite" ? Buffer.from(row.data) : readFileData(row.storage,id,thumb);
}

export async function readImage(id:string,thumb:boolean,admin=false) {
  let data;
  try { data = await loadImage(id,thumb,admin); }
  catch { return new Response(null,{status:503,headers:{"Cache-Control":"no-store"}}); }
  if (!data) return new Response(null,{status:404,headers:{"Cache-Control":"no-store"}});
  return new Response(new Uint8Array(data),{headers:{
    "Content-Type":"image/webp","X-Content-Type-Options":"nosniff","Cache-Control":admin ? "private, no-store" : "no-cache",
  }});
}

export let migration:StorageState["migration"];

export function startMigration() {
  const job = {total:0,done:0,running:true,error:""};
  migration = job;
  void migrateMedia(job).catch(()=>{
    job.error="迁移中断，请检查原图和目标存储的读写权限。已完成的图片会在重试时跳过。";
  }).finally(()=>{job.running=false;});
}

export function clearMigration() {
  migration = undefined;
}

export async function migrateMedia(job?:NonNullable<StorageState["migration"]>) {
  const config = mediaConfig(), target = config.target;
  const rows = imagesToMigrate(target);
  if (job) job.total = rows.length;
  let count = 0;
  for (const row of rows) {
    const id = String(row.id);
    const image = await loadImage(id,false,true), thumb = await loadImage(id,true,true);
    if (!image?.length || !thumb?.length) throw new Error("源图片不完整 "+id);
    await writeFiles(target,id,image,thumb,config);
    if (!image.equals(await readFileData(target,id,false,config)) || !thumb.equals(await readFileData(target,id,true,config)))
      throw new Error("迁移校验失败 "+id);
    if (mediaConfig().revision!==config.revision || !switchStorage(id,String(row.storage),target))
      throw new Error("迁移期间图片或存储配置已变更 "+id);
    count++;
    if (job) job.done = count;
  }
  return count;
}
