import { apiOrigin } from "./origin";
import { revalidatePath } from "next/cache";
import { articlePath } from "../shared/paths";

function refreshSite(change:string) {
  if (change.startsWith("page:") || change.startsWith("menu:")) {
    const id=change.slice(5);
    revalidatePath("/"+id);
    if (id.startsWith("p/")) revalidatePath("/sitemap.xml");
    if (change.startsWith("menu:")) revalidatePath("/(site)","layout");
  } else if (change.startsWith("article:")) {
    revalidatePath(articlePath(change.slice("article:".length)));
    for (const path of ["/","/archive","/topics","/search","/sitemap.xml","/rss","/rss.xml"]) revalidatePath(path);
  } else if (change==="reading") {
    revalidatePath("/(site)/articles/[id]","page");
  } else if (change==="home") {
    revalidatePath("/");
  } else if (change==="about") {
    revalidatePath("/about");
  } else if (change==="settings") {
    revalidatePath("/(site)","layout");
    revalidatePath("/robots.txt");
    revalidatePath("/sitemap.xml");
    revalidatePath("/rss.xml");
  } else if (["theme","footer","plugins"].includes(change)) {
    revalidatePath("/(site)","layout");
    if (change!=="footer") revalidatePath("/appearance.css");
  }
}

export async function forward(request:Request) {
  const {pathname,search} = new URL(request.url);
  const {method} = request;
  const write = method!=="GET" && method!=="HEAD";
  const headers = new Headers();
  if (write) {
    const origin = request.headers.get("origin");
    const site = request.headers.get("sec-fetch-site");
    if (!origin || !URL.canParse(origin) || new URL(origin).host!==request.headers.get("host") ||
        (site && site!=="same-origin"))
      return Response.json({error:"请从本站提交请求。"},{status:403});
    headers.set("origin",origin);
    for (const name of ["content-type","content-length","user-agent","dnt","sec-gpc"]) {
      const value = request.headers.get(name);
      if (value) headers.set(name,value);
    }
  }
  const key = pathname.startsWith("/admin/") ? "arkheon-session=" : "arkheon-appearance=";
  const cookie = request.headers.get("cookie")?.split(";").map(s=>s.trim()).find(s=>s.startsWith(key));
  if (cookie) headers.set("cookie",cookie);
  try {
    // Node fetch cannot forward a 401 response for a non-replayable request body.
    const account = write && (pathname==="/admin/api/login" || pathname==="/admin/api/account");
    const length = Number(headers.get("content-length"));
    if (account && !(length>0 && length<=8192))
      return Response.json({error:"请求大小无效。"},{status:413});
    const stream = write ? {body:account ? await request.arrayBuffer() : request.body,duplex:"half"} : {};
    const response = await fetch(apiOrigin()+pathname+search,{
      ...stream,method,headers,redirect:"error",cache:"no-store",signal:AbortSignal.any([request.signal,AbortSignal.timeout(45000)]),
    });
    const change = response.headers.get("X-Arkheon-Changed");
    if (write && response.ok && change && pathname.startsWith("/admin/api/")) refreshSite(change);
    const outgoing = new Headers();
    for (const name of ["content-type","cache-control","x-content-type-options"]) {
      const value = response.headers.get(name);
      if (value) outgoing.set(name,value);
    }
    if (account || pathname==="/admin/api/logout")
      for (const item of response.headers.getSetCookie()) outgoing.append("set-cookie",item);
    return new Response(response.body,{status:response.status,headers:outgoing});
  } catch (err) {
    if (err instanceof Error && err.name==="TimeoutError")
      return Response.json({error:"服务响应超时，请检查操作结果后重试。"},{status:504});
    return Response.json({error:"暂时无法连接 API 服务。"},{status:502});
  }
}
