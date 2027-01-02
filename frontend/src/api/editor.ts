import type { Offer, RepositoryState, Extension } from "../contracts/community";
import type { ThemeInfo, ThemeConfig } from "../contracts/theme";
import { ApiError, request } from "./response.ts";
import type { PostVersion, Draft, Manuscript, PostAction, PostRow, PostPage } from "../models/manuscript";
import type { Documents, DocumentName } from "../contracts/documents";
import type { PageConfig, PageSnapshot } from "../contracts/pages";
import type { StorageInput, StorageState } from "../contracts/mediaStorage";

function submit<T>(resource:string,body:unknown) {
  return request<T>("/admin/api/"+resource,{
    method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body),
  });
}

export function communityOffers() {
  return submit<{offers:Offer[];state:RepositoryState}>("community",{action:"list",revision:0});
}

export function storageAction(action:"test"|"save"|"migrate",revision:number,input?:StorageInput) {
  return submit<StorageState>("storage",{action,revision,input});
}

export function storageProgress(signal:AbortSignal) {
  return request<StorageState>("/admin/api/storage",{signal,cache:"no-store"});
}

export function transferMediaKey(password:string,passphrase:string,backup?:string) {
  return submit<{backup?:string;message?:string}>("storage",{revision:0,
    action:backup===undefined ? "backupKey" : "restoreKey",input:{password,passphrase,backup}});
}

export function changeExtension(action:"install"|"update"|"remove",entry:Extension,revision:number,sha256?:string) {
  return submit<RepositoryState>("community",{action,id:entry.id,kind:entry.kind,revision,sha256});
}

export function importTheme(input:unknown) {
  return submit<{info:ThemeInfo;profile:ThemeConfig}>("themepack",{revision:0,input});
}

export function changeNpm(action:"install"|"update"|"remove",spec:string,revision:number) {
  return submit<{id?:string;version?:string}>("npm",{action,spec,revision});
}

export async function login(_:string,form:FormData) {
  try {
    await request("/admin/api/login",{method:"POST",body:form});
    const tab = String(form.get("tab"));
    location.assign(["pages","reading","home","plugins","themes","community","media","articles","comments","settings"].includes(tab) ? "/admin/"+tab :
      ["blocks","profile","footer"].includes(tab) ? "/admin?tab="+tab : "/admin");
    return "";
  } catch (err) { return err instanceof ApiError ? err.message : "登录失败，请检查网络连接。"; }
}

export async function updateAccount(form:FormData,initial=false) {
  await request("/admin/api/account",{method:"POST",body:form});
  if (initial) location.reload();
  else location.replace("/admin?tab=settings");
}

export async function logout() {
  try {
    await submit("logout",{});
    location.assign("/admin");
  } catch (err) {
    alert(err instanceof ApiError ? err.message : "退出失败，请重试。");
  }
}

export function save<K extends DocumentName>(name:K,revision:number,input:Documents[K],publish:boolean) {
  return submit<{revision:number;savedAt:number}>("document",{name,revision,input,publish});
}

export function writePage(id:string,revision:number,input:PageConfig,action:"draft"|"publish"|"withdraw") {
  return submit<PageSnapshot>("page",{id,revision,input,action});
}

export function listPosts(params:URLSearchParams,signal:AbortSignal) {
  return request<{initial:PostPage|null}>("/admin/api/articles?"+params,{signal});
}

export function openPost(id:string) {
  return request<Draft|null>("/admin/api/post?id="+encodeURIComponent(id));
}

export function listHistory(id:string) {
  return request<PostVersion[]>("/admin/api/history?id="+encodeURIComponent(id));
}

export function readVersion(id:string,revision:number) {
  return request<Manuscript>("/admin/api/history?id="+encodeURIComponent(id)+"&revision="+revision);
}

export function writePost(data:Manuscript,revision:number,action:PostAction) {
  return submit<{state:{revision:number;savedAt:number;changed:boolean};item:PostRow}>(
    "post",{data,revision,action});
}
