import { published } from "../services/documentsService.ts";
import { request } from "./source.ts";
import { footerConfig, type FooterContent } from "../domain/footerConfig.ts";

export interface FooterSource {
  read():Promise<FooterContent|null>;
}

export class HttpFooterSource implements FooterSource {
  private readonly url:string;
  constructor(url:string) { this.url=url; }

  async read() {
    const response = await request(this.url);
    if (!response.ok) throw new Error("Footer API: "+response.status);
    return footerConfig(await response.json());
  }
}

export async function loadFooter() {
  const url = process.env.ARKHEON_FOOTER_URL;
  if (url) {
    try {
      return await new HttpFooterSource(url).read();
    } catch (error) {
      console.warn("Footer API unavailable, using local footer.",error);
    }
  }
  return localFooter();
}

export function localFooter() {
  return footerConfig(published("footer") ?? {});
}
