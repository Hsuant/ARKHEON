import Link from "next/link";
import { useEffect, useState } from "react";
import type { ReadingConfig, ReadingLinks } from "../../contracts/reading";
import { articlePath } from "../../shared/paths";
import { request } from "../../api/response";

export default function Links({id,preview,settings}:{id:string;preview:boolean;settings:ReadingConfig}) {
  const [links,setLinks] = useState<ReadingLinks>();
  useEffect(()=>{
    if (preview) return;
    const controller = new AbortController();
    request<ReadingLinks>("/api/site/readinglinks?id="+encodeURIComponent(id),{signal:controller.signal})
      .then(setLinks,()=>{}); // Optional recommendations should never block the article.
    return ()=>controller.abort();
  },[id,preview]);
  const {related,previous,next} = preview ? {
    related:settings.related ? [{id:"sample",title:"雨中的旧书店"}] : [],
    previous:settings.adjacent && {id:"previous",title:"沿着河岸散步"},
    next:settings.adjacent && {id:"next",title:"最后一班渡船"},
  } : links ?? {related:[]};
  if (!related.length && !previous && !next) return null;
  return <nav className="reading-links" aria-label="继续阅读">
    {!!related.length && <h2>相关文章</h2>}
    {related.map(a=><Link prefetch={false} key={a.id} href={articlePath(a.id)}>{a.title}</Link>)}
    {(previous || next) && <div>
      {previous && <Link prefetch={false} rel="prev" href={articlePath(previous.id)}>← 上一篇　{previous.title}</Link>}
      {next && <Link prefetch={false} rel="next" href={articlePath(next.id)}>下一篇　{next.title} →</Link>}
    </div>}
  </nav>;
}
