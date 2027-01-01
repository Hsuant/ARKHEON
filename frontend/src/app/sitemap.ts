import type { MetadataRoute } from "next";
import { siteOrigin, sitemapIds, pageIds } from "../api/read";
import { articlePath } from "../shared/paths";

export const revalidate = 300;

export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  const [origin,ids,pages] = await Promise.all([siteOrigin(),sitemapIds(),pageIds()]);
  return ["/","/archive","/topics","/about","/guestbook","/links","/rss",...ids.map(articlePath),...pages.map(id=>"/"+id)].map(path=>({url:origin+path}));
}
