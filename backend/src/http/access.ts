import { activeSession } from "../services/authService.ts";
import type { DocumentName } from "../services/documentsService.ts";

export const cookieName = "arkheon-session";
export const external = (name:DocumentName)=>name!=="plugins" && name!=="settings" && name!=="home" && name!=="reading" && !!(name==="about"
  ? process.env.ARKHEON_ABOUT_URL : name==="theme" ? process.env.ARKHEON_APPEARANCE_URL : process.env.ARKHEON_FOOTER_URL);

export function cookie(request:Request,name:string) {
  return request.headers.get("cookie")?.split(";").map(pair=>pair.trim()).find(pair=>pair.startsWith(name+"="))?.slice(name.length+1);
}

export function signedIn(request:Request) {
  return activeSession(cookie(request,cookieName));
}
