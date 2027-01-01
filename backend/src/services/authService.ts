import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { clearAttempts, configured, deleteSession, issueSession, replaceAccount, reserveAttempt, sessionExists, updateAccount } from "../storage/accounts.ts";
import { derive, passwordError } from "./passwords.ts";
export { accountStatus, configured } from "../storage/accounts.ts";

export const lifetime = 8*60*60;
const digest = (token:string)=>createHash("sha256").update(token).digest("hex");

export async function setPassword(password:string,reset=false) {
  const error = passwordError(password,"admin");
  if (error) throw new Error(error);
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password,salt,64)).toString("hex");
  replaceAccount(salt,hash,reset);
}

export async function verifyPassword(password:string,username?:string) {
  if (!configured()) return {error:"请先在项目目录运行 npm run admin:init 初始化账号。"};
  const now = Date.now();
  const account = reserveAttempt(now);
  if (!account) return {error:"暂时无法登录，请一分钟后重试。"};
  if (typeof password!=="string" || !password || [...password].length>256 ||
    !timingSafeEqual(await derive(password,String(account.salt),64),Buffer.from(String(account.hash),"hex")) ||
    (username!==undefined && username!==account.username))
    return {error:"账号或密码不正确。"};
  if (!clearAttempts(String(account.hash))) return {error:"密码已更新，请重新登录。"};
  return {account};
}

type Credentials = {username:string;password:string;confirm:string};

async function saveCredentials(previous:string,current:string,change:Credentials,session?:{username:string;token:string}) {
  const name = change.username.normalize("NFKC").trim();
  const renamed = name!==session?.username;
  if (renamed && (!/^[\p{L}\p{N}_.-]{3,32}$/u.test(name) || !/[\p{L}\p{N}]/u.test(name) || name.toLowerCase()==="admin"))
    return {error:"账号不能为 admin，请使用 3 至 32 个字符，包含文字或数字，可搭配点、短横线或下划线。"};
  if (change.password!==change.confirm) return {error:"两次输入的新密码不一致。"};
  if (change.password===current) return {error:session ? "新密码不能与原密码相同。" : "新密码不能与初始化密码相同。"};
  if (!renamed && !change.password) return {error:"请修改账号或填写新密码。"};
  const password = session && !change.password ? current : change.password;
  const weak = passwordError(password,name);
  if (weak) return {error:change.password ? weak : "现有密码不符合新账号的强度要求，请同时设置新密码。"};
  // A fresh hash also prevents an in-flight login with the old username from issuing a session.
  const salt = randomBytes(16).toString("hex");
  const hash = (await derive(password,salt,64)).toString("hex");
  if (session && !activeSession(session.token)) return {error:"登录已过期，请重新登录。"};
  if (!updateAccount(previous,name,salt,hash,!session)) return {error:"账号已更新，请重新登录。"};
  return {hash};
}

export async function changeAccount(token:string,current:string,change:Credentials) {
  const {account,error} = await verifyPassword(current);
  if (!account) return {error};
  const result = await saveCredentials(String(account.hash),current,change,{username:String(account.username),token});
  return {error:result.error};
}

export async function authenticate(username:string,password:string,setup?:Credentials) {
  const {account,error} = await verifyPassword(password,username);
  if (!account) return {error};
  let hash = String(account.hash);
  if (account.mustReset) {
    if (!setup) return {error:"请先重设管理员账号和密码。"};
    const result = await saveCredentials(hash,password,setup);
    if (!result.hash) return {error:result.error};
    hash = result.hash;
  } else if (setup) return {error:"初始化已完成，请刷新页面后登录。"};
  const now = Date.now();
  const token = randomBytes(32).toString("hex");
  if (!issueSession(digest(token),hash,now,now+lifetime*1000)) return {error:"密码已更新，请重新登录。"};
  return {token};
}

export function activeSession(token?:string) {
  return !!token && sessionExists(digest(token));
}

export function revoke(token:string) {
  deleteSession(digest(token));
}
