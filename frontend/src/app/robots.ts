import type { MetadataRoute } from "next";
import { siteOrigin } from "../api/read";

export const revalidate = 300;

export default async function robots():Promise<MetadataRoute.Robots> {
  return {
    rules:{userAgent:"*",allow:["/","/api/media/","/api/covers/"],disallow:["/admin","/api/"]},
    sitemap:await siteOrigin()+"/sitemap.xml",
  };
}
