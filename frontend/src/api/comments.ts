import type { Comment, CommentFilter, Discussion, Queue, Review, Status } from "../contracts/comments";
import { request } from "./response.ts";

const endpoint = (article:string)=>"/api/comments?article="+encodeURIComponent(article);
const post = (body:unknown)=>({method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(body)});

export const discussion = (article:string,page:number,sort:string,signal:AbortSignal)=>
  request<Discussion>(endpoint(article)+"&page="+page+"&sort="+sort,{signal,cache:"no-store"});
export const replies = (article:string,parent:number,after:number)=>
  request<Comment[]>(endpoint(article)+"&parent="+parent+"&after="+after,{cache:"no-store"});
export const submitComment = (article:string,name:string,text:string,parent?:number)=>
  request(endpoint(article),post({name,text,parent}));

export const reviewQueue = (status:Status,page:number)=>
  request<Queue>("/admin/api/comments?status="+status+"&page="+page,{cache:"no-store"});
export const moderate = ({id,revision}:Review,action:string,text?:string)=>
  request("/admin/api/comments",post({id,revision,action,text}));
export const saveFilter = ({revision,words}:CommentFilter)=>
  request<CommentFilter>("/admin/api/comments",post({action:"saveFilter",revision,words}));
