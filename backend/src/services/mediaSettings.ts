import { randomUUID } from "node:crypto";
import type { StorageInput, StorageState } from "../contracts/mediaStorage.ts";
import { RevisionConflict } from "../domain/conflict.ts";
import { storageCounts, storageInUse } from "../storage/images.ts";
import { mediaConfig, mediaDirectory, writeMediaConfig, type MediaConfig } from "../storage/mediaConfig.ts";
import { deleteFiles, readFileData, writeFiles } from "../storage/mediaFiles.ts";
import { clearMigration, migration, startMigration } from "./mediaService.ts";

export function storageState():StorageState {
  const {target,directory,region,bucket,endpoint,revision,accessKey} = mediaConfig();
  return {target,directory,region,bucket,endpoint,revision,hasCredentials:!!accessKey,counts:storageCounts(),migration};
}

function field(value:unknown,max=256) {
  if (typeof value!=="string" || value.length>max || /[\x00-\x1f]/.test(value))
    throw new Error("请检查存储参数的格式和长度。");
  return value.trim();
}

function candidate(current:MediaConfig,input:StorageInput) {
  const target = input?.target;
  if (target==="local") {
    const directory = field(input.directory,1024);
    if (/^[\\/]{2}/.test(directory)) throw new Error("请使用服务器本地目录。");
    return {...current,target,directory};
  }
  if (target!=="s3") throw new Error("请选择本地存储或对象存储。");
  const bucket = field(input.bucket), region = field(input.region,64);
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{1,61}[a-zA-Z0-9]$/.test(bucket) || !/^[a-zA-Z0-9-]+$/.test(region))
    throw new Error("请填写有效的存储桶名称和区域。");
  const endpoint = field(input.endpoint,512).replace(/\/+$/,"");
  if (endpoint) {
    const url = URL.canParse(endpoint) && new URL(endpoint);
    if (!url || url.username || url.password || url.search || url.hash || url.pathname!=="/" ||
      !(url.protocol==="https:" || url.protocol==="http:" && ["localhost","127.0.0.1","[::1]"].includes(url.hostname)
        || url.protocol==="http:" && endpoint===process.env.ARKHEON_S3_ENDPOINT))
      throw new Error("请填写 HTTPS 服务根地址，本机调试可使用 HTTP。");
  }
  const accessKey = field(input.accessKey), secretKey = field(input.secretKey,1024);
  if (!!accessKey!==!!secretKey) throw new Error("请同时填写访问密钥和私密密钥。");
  if (!accessKey && endpoint!==current.endpoint.replace(/\/+$/,"") && (current.accessKey || endpoint))
    throw new Error("更换服务地址时请重新填写两项密钥。");
  return {...current,target,bucket,region,endpoint,accessKey:accessKey || current.accessKey,
    secretKey:secretKey || current.secretKey};
}

async function probe(config:MediaConfig) {
  const id = randomUUID(), bytes = Buffer.from(id);
  try {
    try {
      await writeFiles(config.target,id,bytes,bytes,config);
      const result = await readFileData(config.target,id,false,config);
      if (!result.equals(bytes)) throw new Error();
    } finally {
      await deleteFiles(config.target,id,config);
    }
  } catch {
    throw new Error(config.target==="local" ? "本地读写测试失败，请检查目录和读写、删除权限。" :
      "对象存储测试失败，请检查服务地址、区域、桶、密钥及读写和删除权限。");
  }
}

function checkRevision(revision:number) {
  const current = mediaConfig();
  if (current.revision!==revision) throw new RevisionConflict("存储设置已变更，请刷新页面后重试。");
  if (migration?.running) throw new Error("图片正在迁移，请等待完成。");
  return current;
}

export async function manageStorage(action:string,revision:number,input:StorageInput) {
  const current = checkRevision(revision);
  if (action==="migrate") {
    startMigration();
    return storageState();
  }
  if (action!=="test" && action!=="save") throw new Error("无效的存储操作。");
  const next = candidate(current,input);
  await probe(next);
  if (action==="save") {
    checkRevision(revision);
    if (mediaDirectory(next)!==mediaDirectory(current) && storageInUse("local"))
      throw new Error("原目录还有图片或待清理文件。请先迁移到对象存储并完成清理。");
    if ((next.bucket!==current.bucket || next.endpoint.replace(/\/+$/,"")!==current.endpoint.replace(/\/+$/,""))
      && storageInUse("s3")) throw new Error("原存储桶还有图片或待清理文件。请先迁移到本地并完成清理。");
    writeMediaConfig({...next,revision:revision+1});
    clearMigration();
  }
  return storageState();
}
