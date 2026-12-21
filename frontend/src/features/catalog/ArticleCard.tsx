import Link from "next/link";
import type { PointerEvent } from "react";
import type { ArticleSummary } from "../../contracts/article";
import { articlePath } from "../../shared/paths";

function tilt(event: PointerEvent<HTMLAnchorElement>) {
  if (event.pointerType !== "mouse" || !matchMedia("(hover:hover) and (pointer:fine) and (prefers-reduced-motion:no-preference)").matches) return;
  const link = event.currentTarget;
  const rect = link.getBoundingClientRect();
  const x = (event.clientX-rect.left)/rect.width;
  const y = (event.clientY-rect.top)/rect.height;
  link.style.setProperty("--rx",(4-8*y)+"deg");
  link.style.setProperty("--ry",(8*x-4)+"deg");
}

function reset(event: PointerEvent<HTMLAnchorElement>) {
  event.currentTarget.style.removeProperty("--rx");
  event.currentTarget.style.removeProperty("--ry");
}

// A small engraved line drawing, seeded by the article id.
export function Plate({ id }: { id:string }) {
  const seed = Array.from(id).reduce((sum,c) => sum+c.charCodeAt(0),0);
  const angle = seed%2 ? -16 : 14;
  return <svg className="card-plate" viewBox="0 0 320 120" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    <g transform={`rotate(${angle} 160 60)`} fill="none" stroke="currentColor" strokeWidth=".8">
      <path d={Array.from({length:32},(_,i) => {
        const bend = Math.round(Math.sin(i/12 + seed)*420)/10;
        const y = i*4-5;
        return `M-40 ${y} C50 ${y+30} 65 ${y-135+bend} 156 ${60+bend} S248 ${y-36} 370 ${y+10}`;
      }).join("\n")}/>
    </g>
  </svg>;
}

export default function ArticleCard({ article:a, from, illustrated }: {
  article:ArticleSummary; from:string; illustrated:boolean;
}) {
  return <Link className="article-card" href={articlePath(a.articleId ?? a.id)+"?from="+from}
    onPointerMove={tilt} onPointerLeave={reset} onPointerCancel={reset}>
    <article>
      {illustrated && (a.cover ? <img loading="lazy" src={a.cover} alt="" className="card-plate"/> : <Plate id={a.id} />)}
      <time dateTime={a.date}>{illustrated ? a.date : a.date.slice(5).replace("-"," / ")}</time>
      <h3>{a.title}</h3>
      {illustrated && <p>{a.summary}</p>}
      <div className="card-notes">
        <span>{a.category ?? a.topic}</span>
        {a.tags?.map(tag => <span key={tag}>#{tag}</span>)}
      </div>
      <svg className="card-arrow" width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M3 17 17 3M4 3h13v13" fill="none" stroke="currentColor" strokeWidth="1.3"/>
      </svg>
    </article>
  </Link>;
}
