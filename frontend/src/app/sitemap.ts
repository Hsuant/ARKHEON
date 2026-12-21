import type { MetadataRoute } from "next";
import { siteOrigin, sitemapIds } from "../api/read";
import { articlePath } from "../shared/paths";

export const revalidate = 300;

export default async function sitemap():Promise<MetadataRoute.Sitemap> {
  const [origin,ids] = await Promise.all([siteOrigin(),sitemapIds()]);
  return ["/","/archive","/topics","/about",...ids.map(articlePath)].map(path=>({url:origin+path}));
}
