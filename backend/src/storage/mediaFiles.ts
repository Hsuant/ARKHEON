import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { S3 } from "@aws-sdk/client-s3";
import { mediaConfig, mediaDirectory, type MediaConfig } from "./mediaConfig.ts";

let cached:{signature:string;client:S3} | undefined;
function bucket(key:string,config:MediaConfig) {
  const {bucket:Bucket,region,accessKey,secretKey} = config;
  if (!Bucket || !region) throw new Error("请配置对象存储桶和区域。");
  const endpoint = config.endpoint || undefined;
  const signature = JSON.stringify([region,endpoint,accessKey,secretKey]);
  if (cached?.signature!==signature) {
    const credentials = accessKey ? {accessKeyId:accessKey,secretAccessKey:secretKey} : undefined;
    cached = {signature,client:new S3({region,credentials,endpoint,forcePathStyle:!!endpoint,
      requestChecksumCalculation:"WHEN_REQUIRED",requestHandler:{connectionTimeout:5000,requestTimeout:15000},maxAttempts:2})};
  }
  return {client:cached.client,params:{Bucket,Key:"media/"+key}};
}

function fileKey(id:string,thumb:boolean) {
  if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("图片标识无效。");
  return id+(thumb ? ".thumb.webp" : ".webp");
}

export async function readFileData(storage:string,id:string,thumb:boolean,config=mediaConfig()) {
  const key = fileKey(id,thumb);
  if (storage==="local") return readFile(path.join(mediaDirectory(config),key));
  if (storage!=="s3") throw new Error("图片存储类型无效。");
  const {client,params} = bucket(key,config);
  const {Body} = await client.getObject(params);
  return Buffer.from(await Body!.transformToByteArray());
}

export async function writeFiles(storage:string,id:string,image:Uint8Array,thumb:Uint8Array,config=mediaConfig()) {
  for (const small of [false,true]) {
    const key = fileKey(id,small), data = small ? thumb : image;
    if (storage==="local") {
      const file = path.join(mediaDirectory(config),key);
      await mkdir(path.dirname(file),{recursive:true,mode:0o700});
      await writeFile(file,data,{mode:0o600});
    } else if (storage==="s3") {
      const {client,params} = bucket(key,config);
      await client.putObject({...params,Body:data,ContentType:"image/webp"});
    } else throw new Error("图片存储类型无效。");
  }
}

export async function deleteFiles(storage:string,id:string,config=mediaConfig()) {
  for (const small of [false,true]) {
    const key = fileKey(id,small);
    if (storage==="local") {
      try { await unlink(path.join(mediaDirectory(config),key)); }
      catch (err) { if ((err as NodeJS.ErrnoException).code!=="ENOENT") throw err; }
    } else if (storage==="s3") {
      const {client,params} = bucket(key,config);
      await client.deleteObject(params);
    } else throw new Error("图片存储类型无效。");
  }
}
