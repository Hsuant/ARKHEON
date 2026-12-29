import type { ReadingConfig } from "./reading.ts";

export type PostAction = "draft"|"publish"|"withdraw";
export type Manuscript = {
  presentation?:Partial<ReadingConfig>;
  id:string; title:string; summary:string; author:string; date:string; category:string;
  topic:string; tags:string; markdown:string; cover:string;
};
export type PostState = {revision:number; live:boolean; changed:boolean; savedAt:number; articleId?:string};
export type PostRow = PostState & Pick<Manuscript,"id"|"title"|"category"|"topic"|"tags"|"date"> & {cover?:string};
export type PostOptions = {category:string[];topic:string[];tags:string[]};
export type PostPage = import("./catalog.ts").PageInfo & {items:PostRow[];counts:number[];options:PostOptions};
export type PostVersion = {revision:number;savedAt:number;title:string;published:boolean};
export type Draft = PostState & {data:Manuscript};

export const tagList = (text:string)=>Array.from(new Set(text.split(/[,，、]/).map(t=>t.trim()).filter(Boolean)));
