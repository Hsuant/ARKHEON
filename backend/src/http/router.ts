import { queryError } from "../contracts/keywords.ts";
import { signedIn } from "./access.ts";
import { pluginModule, refreshNpm } from "../services/npmPlugins.ts";
import { articleSlug, localArticle, localCatalog, localIssue, publishedCover } from "../services/articlesService.ts";
import { publicProfile } from "../domain/profile.ts";
import { readImage } from "../services/mediaService.ts";
import { localAbout } from "../sources/about.ts";
import { localFooter } from "../sources/footer.ts";
import { localSearch } from "../sources/search.ts";
import { adminRead, adminWrite } from "./adminRoutes.ts";
import * as library from "./library.ts";
import { site } from "./site.ts";
import { POST as traffic } from "./traffic.ts";
import { commentsEnabled, publicComments } from "./comments.ts";

const missing = ()=>Response.json({error:"资源不存在。"},{status:404});
const unsupported = ()=>Response.json({error:"请求方法不受支持。"},{status:405});

export async function route(request:Request) {
  const {pathname,searchParams} = new URL(request.url);
  const method = request.method;
  const get = method==="GET" || method==="HEAD";
  const admin = pathname.match(/^\/admin\/api\/([a-z]+)$/);
  if (admin || pathname==="/api/site/layout" || pathname==="/api/site/plugin") refreshNpm();
  if (admin) {
    if (admin[1]==="comments" && !commentsEnabled()) return missing();
    if (get) return adminRead(request,admin[1],searchParams);
    if (method==="POST") return adminWrite(admin[1],request);
    return unsupported();
  }
  if (pathname==="/admin/media/library") {
    if (get) return library.GET(request);
    if (method==="POST" || method==="PATCH" || method==="DELETE") return library[method](request);
    return unsupported();
  }
  if (pathname==="/api/traffic") return method==="POST" ? traffic(request) : unsupported();
  if (pathname==="/api/comments") return get || method==="POST" ? publicComments(request,searchParams) : unsupported();
  if (!get) return unsupported();
  switch (pathname) {
    case "/api/site/plugin": return pluginModule(searchParams.get("id"));
    case "/healthz": return Response.json({ok:true});
    case "/api/about": return Response.json(publicProfile(await localAbout()));
    case "/api/footer": return Response.json(localFooter() ?? {enabled:false});
    case "/api/issue": return Response.json(localIssue());
    case "/api/catalog": return Response.json({articles:localCatalog()});
    case "/api/search": {
      const q = searchParams.get("q")?.trim() ?? "";
      const error = queryError(q);
      if (error) return Response.json({error},{status:400});
      return Response.json({articles:await localSearch(q)});
    }
  }
  const match = pathname.match(/^\/(api\/site|api\/articles|api\/covers|api\/media|admin\/media)\/([^/]+)$/);
  if (!match) return missing();
  let id:string;
  try { id=decodeURIComponent(match[2]); } catch { return missing(); }
  switch (match[1]) {
    case "api/site": return site(request,id);
    case "api/articles": {
      const article = localArticle(articleSlug(id));
      return Response.json(article,{status:article ? 200 : 404});
    }
    case "api/covers": {
      const image = publishedCover(id);
      return image ? new Response(new Uint8Array(image),{headers:{
        "Content-Type":"image/webp","Cache-Control":"no-cache",
      }}) : missing();
    }
    default: {
      const privateImage = match[1]==="admin/media";
      if (privateImage && !signedIn(request)) return new Response(null,{status:401});
      return readImage(id,searchParams.get("size")==="thumb",privateImage);
    }
  }
}
