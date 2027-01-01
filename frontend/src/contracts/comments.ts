// A leading slash keeps this discussion separate from every valid article ID.
export const guestbook = "/guestbook";
export const nameLimit = 20;
export const textLimit = 1000;
export const pageSize = 10;
export const filterLimit = 100;
export const wordLimit = 24;

export type Comment = {
  id:number; name:string; text:string; createdAt:number; pinned:number; parent:number|null;
  ownerReplyTo:number|null; replyToName:string|null;
};
export type Thread = Comment & {replies:Comment[]; replyCount:number};
export type Discussion = {items:Thread[]; total:number; threads:number};
export type Status = "pending"|"approved"|"hidden";
export type Review = Comment & {
  article:string; title:string; status:Status; revision:number; parentName:string|null; parentStatus:Status|null;
  targetStatus:Status|null;
};
export type CommentFilter = {revision:number; words:string};
export type Queue = {items:Review[]; counts:Record<Status,number>; enabled:boolean; filter:CommentFilter};
