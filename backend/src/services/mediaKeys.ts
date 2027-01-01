import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { backupKey, restoreKey } from "../storage/mediaConfig.ts";
import { activeSession, verifyPassword } from "./authService.ts";
import { migration } from "./mediaService.ts";
import { derive, passwordError } from "./passwords.ts";

const prefix = "ARKHEON-MEDIA-KEY-1.";

export async function manageKey(action:string,input:{password:string;passphrase:string;backup?:string},token:string) {
  if (!["backupKey","restoreKey"].includes(action) || typeof input?.password!=="string" ||
    typeof input.passphrase!=="string" || !input.passphrase || input.passphrase.length>512)
    throw new Error("请填写管理员密码和备份密码。");
  const {account,error} = await verifyPassword(input.password);
  if (!account) throw new Error(error);
  const {passphrase,backup} = input;
  if (action==="backupKey") {
    if (input.password===passphrase) throw new Error("请使用与管理员密码不同的备份密码。");
    const weak = passwordError(passphrase,String(account.username));
    if (weak) throw new Error(weak);
    const salt = randomBytes(16), iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm",await derive(passphrase,salt,32),iv,{authTagLength:16});
    if (!activeSession(token)) throw new Error("请重新登录。");
    cipher.setAAD(Buffer.from(prefix));
    const encrypted = Buffer.concat([cipher.update(backupKey()),cipher.final()]);
    return {backup:prefix+Buffer.concat([salt,iv,cipher.getAuthTag(),encrypted]).toString("base64")};
  }
  if (typeof backup!=="string" || !backup.startsWith(prefix)) throw new Error("请选择有效的主密钥备份文件。");
  const payload = backup.slice(prefix.length);
  const bytes = Buffer.from(payload,"base64");
  if (bytes.length!==76 || bytes.toString("base64")!==payload) throw new Error("主密钥备份文件格式无效。");
  const key = await derive(passphrase,bytes.subarray(0,16),32);
  const decipher = createDecipheriv("aes-256-gcm",key,bytes.subarray(16,28),{authTagLength:16});
  decipher.setAAD(Buffer.from(prefix));
  decipher.setAuthTag(bytes.subarray(28,44));
  let recovered;
  try { recovered = Buffer.concat([decipher.update(bytes.subarray(44)),decipher.final()]); }
  catch { throw new Error("备份密码错误或文件已损坏。"); }
  if (!activeSession(token)) throw new Error("请重新登录。");
  if (migration?.running) throw new Error("请等待图片迁移完成后再恢复。");
  return {message:restoreKey(recovered)};
}
