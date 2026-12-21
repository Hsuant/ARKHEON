import { mediaId, mediaUrl, type MediaItem } from "../contracts/media.ts";
export * from "../contracts/media.ts";
export const privateUrl = (id:string,thumb=false)=>"/admin/media/"+id+(thumb ? "?size=thumb" : "");

export function thumbnailUrl(url:string) {
  const id = mediaId(url);
  return id ? mediaUrl(id)+"?size=thumb" : url;
}

export function previewUrl(url:string,thumb=false) {
  const id = mediaId(url);
  return id ? privateUrl(id,thumb) : url;
}

export function imageMarkdown(item:MediaItem) {
  const alt = (item.alt || item.name).replace(/[\\[\]]/g,"\\$&");
  return "!["+alt+"]("+mediaUrl(item.id)+")";
}
