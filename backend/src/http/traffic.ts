import { postKey, externalArticles, isPublished } from "../services/articlesService.ts";
import { loadCatalog } from "../sources/source.ts";
import { recordView } from "../stats/traffic.ts";

let second = 0, hits = 0;
let remote:Promise<Map<string,string>>|undefined, expires = 0;

export async function POST(request:Request) {
  const h = request.headers;
  const skip = ()=>new Response(null,{status:204});
  if (h.get("dnt")==="1" || h.get("sec-gpc")==="1" || /bot|crawler|spider/i.test(h.get("user-agent") ?? "")) return skip();
  if (h.get("content-type")?.split(";")[0]!=="application/json") return new Response(null,{status:400});
  const now = Date.now();
  if (Math.floor(now/1000)!==second) { second=Math.floor(now/1000); hits=0; }
  if (++hits>100) return new Response(null,{status:429});
  const input = await request.json().catch(()=>null);
  const key = typeof input?.path==="string" && input.path.match(/^\/articles\/([a-zA-Z0-9_-]{1,100})$/)?.[1];
  if (key && externalArticles()) {
    if (!remote || now>=expires) {
      remote = loadCatalog().then(items=>new Map(items.map(a=>[a.articleId,a.id])));
      expires = now+60000;
    }
    const ids = await remote;
    const post = ids.get(key);
    if (post) recordView({...input,path:"/articles/"+post},id=>id===post);
  } else {
    if (key) {
      const post = postKey(key);
      if (!post) return skip();
      input.path="/articles/"+post;
    }
    recordView(input,isPublished);
  }
  return skip();
}
