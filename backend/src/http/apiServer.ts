import { createServer, type IncomingMessage } from "node:http";
import { Readable } from "node:stream";
import { uploadLimit } from "../contracts/media.ts";
import { route } from "./router.ts";

function limit(path:string,method:string) {
  if (path==="/admin/api/npm") return 1024;
  if (path==="/admin/api/storage") return 16384;
  if (path==="/api/traffic") return 512;
  if (path==="/api/comments" || path==="/admin/api/comments") return 8192;
  if (path==="/admin/api/login" || path==="/admin/api/account") return 8192;
  if (path==="/admin/media/library" && method==="POST") return uploadLimit+65536;
  return 1100000;
}

async function respond(req:IncomingMessage,origins:Set<string>) {
  if (!req.url?.startsWith("/") || req.url.startsWith("//")) return new Response(null,{status:400});
  const url = new URL(req.url,"http://api.local");
  const method = req.method!;
  const headers = new Headers();
  for (const name of ["cookie","content-type","content-length","origin","user-agent","dnt","sec-gpc"]) {
    const value = req.headers[name];
    if (typeof value==="string") headers.set(name,value);
  }
  if (method==="GET" || method==="HEAD") return route(new Request(url,{headers,method}));
  const origin = headers.get("origin");
  const site = req.headers["sec-fetch-site"];
  if (!origin || !origins.has(origin) || (site && site!=="same-origin"))
    return Response.json({error:"请求来源不受信任。"},{status:403});
  const length = Number(headers.get("content-length"));
  if (!length || length>limit(url.pathname,method))
    return Response.json({error:"请求大小无效。"},{status:413});
  const init = {method,headers,body:Readable.toWeb(req) as ReadableStream<Uint8Array>,duplex:"half"};
  return route(new Request(url,init));
}

export function apiServer(allowedOrigins:string) {
  const origins = new Set(allowedOrigins.split(",").map(value=>value.trim()));
  for (const origin of origins) {
    const url = new URL(origin);
    if (url.origin!==origin || !(url.protocol==="https:" ||
        url.protocol==="http:" && ["127.0.0.1","localhost","[::1]"].includes(url.hostname)))
      throw Error("ARKHEON_WEB_ORIGINS 需要 HTTPS 源地址，本机调试可用 HTTP。");
  }
  return createServer({requestTimeout:30000,headersTimeout:10000},async(req,res)=>{
    res.setHeader("X-Content-Type-Options","nosniff");
    res.setHeader("Cache-Control","private, no-store");
    try {
      const response = await respond(req,origins);
      response.headers.forEach((value,key)=>res.setHeader(key,value));
      res.statusCode=response.status;
      res.end(req.method==="HEAD" ? undefined : new Uint8Array(await response.arrayBuffer()));
    } catch (error) {
      console.error("API request failed",error instanceof Error ? error.name : "UnknownError");
      res.writeHead(500,{"Content-Type":"application/json; charset=utf-8"});
      res.end(JSON.stringify({error:"服务暂时不可用。"}));
    }
  });
}
