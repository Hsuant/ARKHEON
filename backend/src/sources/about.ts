import { request } from "./source.ts";
import { parseProfile, type AboutContent } from "../domain/profile.ts";
import { published } from "../services/documentsService.ts";
import { siteContent } from "../storage/content.ts";

export interface AboutSource {
  read(): Promise<AboutContent>;
}

export class HttpAboutSource implements AboutSource {
  private readonly url:string;
  constructor(url:string) { this.url=url; }
  async read() {
    const response = await request(this.url);
    if (!response.ok) throw new Error("About API: "+response.status);
    return parseProfile(await response.json());
  }
}

export async function loadAbout():Promise<AboutContent> {
  const url = process.env.ARKHEON_ABOUT_URL;
  if (url) {
    try {
      return await new HttpAboutSource(url).read();
    } catch (error) {
      console.warn("About API unavailable, using local profile.",error);
    }
  }
  return localAbout();
}

export async function localAbout() {
  return published("about") ?? await initialProfile();
}

export async function initialProfile() {
  return parseProfile(siteContent("profile",{name:"",headline:"关于本站",intro:"暂无介绍。",sections:[]}));
}
