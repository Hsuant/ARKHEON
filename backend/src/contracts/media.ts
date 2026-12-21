export type MediaOwner = "article"|"profile"|"theme"|"plugin";
export type MediaUse = {
  owner:MediaOwner; ownerId:string; title:string; slot:string; version:"draft"|"published";
};
export type MediaItem = {
  id:string; name:string; category:string; alt:string; createdAt:number; size:number;
  originalSize:number; width:number; height:number; refs:MediaUse[];
};
export type MediaPage = {
  items:MediaItem[]; categories:string[]; total:number; bytes:number; count:number; page:number;
};
export const pageSize = 24;
export const uploadLimit = 12*1024*1024;
export const mediaUrl = (id:string)=>"/api/media/"+id;
export function mediaId(url:string) {
  return url.match(/^\/api\/media\/([a-f0-9-]{36})(?:[?#].*)?$/)?.[1];
}
