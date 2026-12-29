import type { BlockPack } from "../contracts/community";
import type { BlockProps } from "../contracts/plugins";
import { validHref } from "../contracts/links";
import { articlePath } from "./paths";

export default function RepositoryBlock({pack,title,subtitle,text,items,articles}:BlockProps & {pack:BlockPack}) {
  const entries=pack.source==="articles" && !items.length ? articles.map(a=>({
    title:a.title,year:a.date,detail:a.summary,href:articlePath(a.articleId ?? a.id),
  })) : items;
  return <>
    <h2>{title}{subtitle && <small>{subtitle}</small>}</h2>
    {text && <p>{text}</p>}
    {!!entries.length && <ul>{entries.slice(0,pack.limit).map((entry,i)=><li key={i}>
      {pack.fields.map(field=>{
        if (!entry[field]) return null;
        if (field==="year") return <small key={field}>{entry.year}</small>;
        if (field==="detail") return <p key={field}>{entry.detail}</p>;
        return <h3 key={field}>{entry.href && validHref(entry.href) ?
          <a href={entry.href}>{entry.title} ↗</a> : entry.title}</h3>;
      })}
    </li>)}</ul>}
  </>;
}
