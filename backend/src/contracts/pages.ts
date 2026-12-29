import type { ProfileSection } from "./profile.ts";

export const fixedPages = {topics:"专题阅读",archive:"文章归档",search:"全站搜索",about:"关于我"};
export type FixedPage = keyof typeof fixedPages;
export const moduleNames = {block:"社区模块",text:"文字介绍",links:"链接列表",projects:"项目卡片",timeline:"时间线",tags:"标签集合",suggestions:"搜索建议"};
export type PageBlock = ProfileSection & {kind:keyof typeof moduleNames;plugin?:string};
export type PageConfig = {
  title:string; before:PageBlock[]; after:PageBlock[];
  size:number;filters:boolean;compact:boolean;priority:string;placeholder:string;navigation:boolean;
};
export type PageLink = {id:string;title:string;navigation:boolean};
export type PageSnapshot = {draft:PageConfig;published:PageConfig|null;revision:number};
export const customPage = (id:string)=>/^p\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) && id.length<=66;
export function pageDefaults(id:string):PageConfig {
  return {title:Object.hasOwn(fixedPages,id) ? fixedPages[id as FixedPage] : "",before:[],after:[],
    size:24,filters:true,compact:false,priority:"",placeholder:"搜索标题、正文与旁注",navigation:false};
}
