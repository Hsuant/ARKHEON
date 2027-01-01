import { existsSync, mkdirSync, readFileSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from "node:crypto";
import type { StorageInput } from "../contracts/mediaStorage.ts";
import { databasePath } from "./database.ts";

export type MediaConfig = StorageInput & {revision:number};
const configPath = ()=>path.join(path.dirname(databasePath()),"media-storage.json");
const keyPath = ()=>process.env.ARKHEON_MEDIA_KEY_FILE || path.join(homedir(),".arkheon-keys","media.key");

export class MediaKeyError extends Error {}

function createKey(key:Buffer) {
  const file = keyPath();
  mkdirSync(path.dirname(file),{recursive:true,mode:0o700});
  writeFileSync(file,key,{flag:"wx",mode:0o600,flush:true});
}

function masterKey(create:boolean) {
  const file = keyPath();
  if (create && !existsSync(file)) {
    if (existsSync(configPath()) && "credentials" in JSON.parse(readFileSync(configPath(),"utf8")))
      throw new Error("请先恢复原主密钥。");
    createKey(randomBytes(32));
  }
  const key = readFileSync(file);
  if (key.length!==32) throw new Error("图片存储主密钥格式无效。");
  return key;
}

function settings({revision,target,directory,bucket,region,endpoint}:MediaConfig) {
  return {revision,target,directory,bucket,region,endpoint};
}

// Bind credentials to the saved destination. The payload is IV | authentication tag | ciphertext.
function seal(config:MediaConfig) {
  const fields = settings(config);
  if (!config.accessKey && !config.secretKey) return fields;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm",masterKey(true),iv,{authTagLength:16});
  cipher.setAAD(Buffer.from(JSON.stringify(fields)));
  const encrypted = cipher.update(JSON.stringify([config.accessKey,config.secretKey]),"utf8");
  const end = cipher.final();
  const credentials = Buffer.concat([iv,cipher.getAuthTag(),encrypted,end]).toString("base64");
  return {...fields,credentials};
}

function readConfig(file:string,recoveryKey?:Buffer):MediaConfig {
  let saved;
  try {
    saved = JSON.parse(readFileSync(file,"utf8"));
    if (!saved || typeof saved!=="object" || Array.isArray(saved)) throw new Error();
  }
  catch { throw new Error("无法读取图片存储配置，请检查文件格式和权限。"); }
  const fields = settings(saved);
  if ("credentials" in saved) {
    try {
      const bytes = Buffer.from(saved.credentials,"base64");
      const decipher = createDecipheriv("aes-256-gcm",recoveryKey ?? masterKey(false),bytes.subarray(0,12),{authTagLength:16});
      decipher.setAAD(Buffer.from(JSON.stringify(fields)));
      decipher.setAuthTag(bytes.subarray(12,28));
      const plain = Buffer.concat([decipher.update(bytes.subarray(28)),decipher.final()]);
      const [accessKey,secretKey] = JSON.parse(plain.toString("utf8"));
      return {...fields,accessKey,secretKey};
    } catch {
      throw new MediaKeyError("对象存储凭据解密失败，请检查原主密钥和图片存储配置是否匹配。");
    }
  }
  if (recoveryKey) throw new Error("请先迁入原站加密的 media-storage.json。");
  const config = {...fields,accessKey:saved.accessKey ?? "",secretKey:saved.secretKey ?? ""};
  if (config.accessKey || config.secretKey) writeMediaConfig(config);
  return config;
}

export function backupKey() {
  if (!mediaConfig().accessKey) throw new Error("本站尚未保存加密的对象存储凭据。");
  return masterKey(false);
}

export function restoreKey(key:Buffer) {
  if (!existsSync(configPath())) throw new Error("请先迁入原站加密的 media-storage.json。");
  let config;
  try { config = readConfig(configPath(),key); }
  catch { throw new Error("备份与本站加密配置不匹配，请核对原站的 media-storage.json。"); }
  if (!existsSync(keyPath())) {
    createKey(key);
    return "主密钥已恢复，已验证对象存储凭据。";
  }
  if (masterKey(false).equals(key)) return "主密钥与当前文件一致，已验证对象存储凭据。";
  // Other sites can share the destination key. Never overwrite it.
  writeMediaConfig({...config,revision:config.revision+1});
  return "已用目标服务器现有主密钥重新加密凭据，请重新备份当前主密钥。";
}

export function mediaConfig():MediaConfig {
  const file = configPath();
  if (existsSync(file)) return readConfig(file);
  const target = process.env.ARKHEON_MEDIA_STORAGE || "local";
  if (target!=="local" && target!=="s3") throw new Error("请将 ARKHEON_MEDIA_STORAGE 设为 local 或 s3。");
  return {revision:0,target,directory:process.env.ARKHEON_MEDIA_DIR || "",
    bucket:process.env.ARKHEON_S3_BUCKET || "",region:process.env.AWS_REGION || "",
    endpoint:process.env.ARKHEON_S3_ENDPOINT || "",accessKey:"",secretKey:""};
}

export function writeMediaConfig(config:MediaConfig) {
  const file = configPath(), temp = file+"."+randomUUID();
  try {
    writeFileSync(temp,JSON.stringify(seal(config)),{flag:"wx",mode:0o600,flush:true});
    renameSync(temp,file);
  } catch {
    if (existsSync(temp)) unlinkSync(temp);
    throw new Error("存储设置保存失败，请检查站点数据目录和主密钥文件的权限。");
  }
}

export function mediaDirectory(config:MediaConfig) {
  return path.resolve(config.directory || path.join(path.dirname(databasePath()),"media"));
}
