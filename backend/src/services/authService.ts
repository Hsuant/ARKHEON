import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { configured, deleteSession, issueSession, replaceAccount, reserveAttempt, sessionExists } from "../storage/accounts.ts";
export { configured };

export const lifetime = 8*60*60;
const digest = (token:string)=>createHash("sha256").update(token).digest("hex");

function derive(password:string,salt:string) {
  return new Promise<Buffer>((resolve,reject)=>{
    scrypt(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024},
      (err,key)=>err ? reject(err) : resolve(key));
  });
}

export async function setPassword(password:string,reset=false) {
  if (password.length<12 || password.length>256) throw new Error("管理员密码需要 12 至 256 个字符。");
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password,salt)).toString("hex");
  replaceAccount(salt,hash,reset);
}

export async function authenticate(username:string,password:string) {
  if (!configured()) return {error:"请先在项目目录运行 npm run admin:init 初始化账号。"};
  const now = Date.now();
  const account = reserveAttempt(now);
  if (!account) return {error:"暂时无法登录，请一分钟后重试。"};
  if (username!=="admin" || !password || password.length>256 ||
    !timingSafeEqual(await derive(password,String(account.salt)),Buffer.from(String(account.hash),"hex")))
    return {error:"账号或密码不正确。"};
  const token = randomBytes(32).toString("hex");
  if (!issueSession(digest(token),String(account.hash),now,now+lifetime*1000)) return {error:"密码已更新，请重新登录。"};
  return {token};
}

export function activeSession(token?:string) {
  return !!token && sessionExists(digest(token));
}

export function revoke(token:string) {
  deleteSession(digest(token));
}
