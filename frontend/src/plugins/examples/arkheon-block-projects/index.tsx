import type { BlockProps } from "../../../contracts/plugins";
import { validHref } from "../../../contracts/links";
import { articlePath } from "../../../shared/paths";

export default function Projects({title,subtitle,text,items,articles}:BlockProps) {
  const projects = items.length ? items : articles.slice(0,3).map(a=>({
    title:a.title,detail:a.summary,year:a.date,href:articlePath(a.articleId ?? a.id),
  }));
  return <>
    <h2>{title}{subtitle && <small>{subtitle}</small>}</h2>
    {text && <p>{text}</p>}
    <ul>{projects.map(({title,detail,year,href},i)=><li key={i}>
      {year && <small>{year}</small>}
      <h3>{href && validHref(href) ? <a href={href}>{title} ↗</a> : title}</h3>
      {detail && <p>{detail}</p>}
    </li>)}</ul>
  </>;
}
