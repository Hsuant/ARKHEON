import { validHref } from "../contracts/links.ts";

const listUrl = process.env.FRIEND_LINKS_URL || "https://raw.githubusercontent.com/Hsuant/CDN/main/links/active.json";
export const statusUrl = process.env.FRIEND_STATUS_URL ?? "https://links.blog.devnest.top/";
export const circleUrl = process.env.FRIEND_CIRCLE_URL ?? "https://circle.blog.devnest.top/";

async function read(url:string,timeout:number) {
  try {
    const response = await fetch(url,{next:{revalidate:60},signal:AbortSignal.timeout(timeout)});
    return response.ok ? await response.json() : null;
  } catch {
    return null;
  }
}

export async function friends() {
  const [list,status] = await Promise.all([
    read(listUrl,4000),
    statusUrl ? read(statusUrl.replace(/\/?$/,"/")+"result.json",1000) : null,
  ]);
  if (list?.version!=="v1" || !Array.isArray(list.content)) return null;
  const latency = new Map<string,number>();
  if (Array.isArray(status?.link_status)) {
    for (const item of status.link_status) {
      if (typeof item?.link==="string" && Number.isFinite(item.latency) && (item.latency===-1 || item.latency>=0)) {
        latency.set(item.link,item.latency);
      }
    }
  }
  const sites = [];
  for (const item of list.content) {
    const url = item?.link;
    if (!validHref(url) || !/^https?:\/\//i.test(url)) continue;
    const host = new URL(url).hostname;
    const name = typeof item.title==="string" && item.title.trim() ? item.title.trim() : host;
    sites.push({url,host,name,latency:latency.get(url)});
  }
  return sites;
}
