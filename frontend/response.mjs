import { createHash } from "node:crypto";
import compression from "compression";

const compress = compression();
const publicPage = /^\/(?:(?:results\/)?(?:archive|topics|articles\/[^/]+)|about|search)?$/;
const flight = /<script>(?:\(self\.__next_f=self\.__next_f\|\|\[\]\)|self\.__next_f)\.push\((\[[^<]*?\])\)<\/script>/g;

// Keep the Flight queue in document order. Serialize data only, never arbitrary inline JS.
export function formatHtml(html,save) {
  const scripts = [];
  const body = html.replace(flight,(_,json)=>{
    const entry = JSON.parse(json);
    const args = entry[0]===1 && typeof entry[1]==="string" && entry[1]
      ? '[1,\n  '+entry[1].match(/[^\n]{1,110}\n?|\n/gu).map(line=>JSON.stringify(line)).join(' +\n  ')+']'
      : JSON.stringify(entry);
    scripts.push("self.__next_f.push("+args+");");
    return "";
  });
  if (scripts.length && body.includes("</body>") && !body.includes("<script>self.__next_f.push(")) {
    const src = save("self.__next_f = self.__next_f || [];\n"+scripts.join("\n")+"\n");
    html = body.replace("</head>",'<link rel="preload" as="script" href="'+src+'"/></head>')
      .replace("</body>",'\n    <script src="'+src+'"></script>\n  </body>\n');
  }
  return html.replace(/^<!DOCTYPE html>(.*?)<head>(.*?)<\/head>/s,(_,root,head)=>
    "<!DOCTYPE html>\n"+root+"\n<head>\n  "+
    head.replace(/>(?=<(?:meta|title|link|script)\b)/g,">\n  ")+"\n</head>\n");
}

export function readablePages(handle) {
  // Public documents and their bootstrap must come from the same server process.
  const assets = new Map();
  let bytes = 0;
  function save(source) {
    const data = Buffer.from(source);
    const path = "/_page/"+createHash("sha256").update(data).digest("hex")+".js";
    if (assets.has(path)) remove(path);
    assets.set(path,{data,expires:Date.now()+300000});
    bytes+=data.length;
    while (bytes>32*1024*1024 && assets.size>1) remove(assets.keys().next().value);
    return path;
  }
  function remove(path) {
    bytes-=assets.get(path).data.length;
    assets.delete(path);
  }
  return (req,res)=>compress(req,res,()=>{
    const path = req.url.split("?")[0];
    const query = req.url.slice(path.length);
    if (path.startsWith("/_page/")) {
      const asset = assets.get(path);
      res.setHeader("Cache-Control","private, no-store");
      res.setHeader("X-Content-Type-Options","nosniff");
      if (!asset || asset.expires<Date.now() || !["GET","HEAD"].includes(req.method)) {
        res.statusCode=404;
        return res.end();
      }
      res.setHeader("Content-Type","text/javascript; charset=utf-8");
      return res.end(asset.data);
    }
    if (req.method!=="GET" || !publicPage.test(path) || req.headers.rsc) return handle(req,res);
    const write=res.write, end=res.end, chunks=[];
    const isPage = ()=>res.statusCode===200 && String(res.getHeader("content-type")).startsWith("text/html");
    // Stream boundaries can split a script tag or a UTF-8 character.
    res.write=(chunk,encoding,callback)=>{
      if (!isPage()) return write.call(res,chunk,encoding,callback);
      chunks.push(Buffer.from(chunk,typeof encoding==="string" ? encoding : undefined));
      const done = typeof encoding==="function" ? encoding : callback;
      if (done) process.nextTick(done);
      return true;
    };
    res.end=(chunk,encoding,callback)=>{
      if (query && !res.headersSent && res.statusCode===308 && path.startsWith("/articles/")) {
        const location = res.getHeader("location");
        if (typeof location==="string" && /^\/articles\/[\w-]+$/.test(location)) res.setHeader("location",location+query);
      }
      if (!chunks.length && (!isPage() || !chunk || typeof chunk==="function")) return end.call(res,chunk,encoding,callback);
      if (chunk && typeof chunk!=="function") chunks.push(Buffer.from(chunk,typeof encoding==="string" ? encoding : undefined));
      if (!res.headersSent) {
        res.removeHeader("Content-Length");
        res.removeHeader("ETag");
        res.setHeader("Cache-Control","private, no-store");
      }
      const done = typeof chunk==="function" ? chunk : typeof encoding==="function" ? encoding : callback;
      return end.call(res,formatHtml(Buffer.concat(chunks).toString(),save),"utf8",done);
    };
    return handle(req,res);
  });
}
