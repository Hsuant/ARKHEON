import CommunityBlock from "./CommunityBlock";
import Link from "next/link";
import type { PageBlock } from "../contracts/pages";
import { validHref } from "../contracts/links";
import "./page-blocks.css";

export default function PageBlocks({blocks,tags}:{blocks:PageBlock[];tags?:string[]}) {
  return blocks.map(({kind,title,subtitle,text,items,visible},i)=>{
    if (visible===false || (kind==="tags" && !tags?.length)) return null;
    if (kind==="block") return <CommunityBlock key={i} block={blocks[i]}/>;
    const chips = kind==="tags" ? tags : kind==="suggestions" ? text?.split("\n").map(s=>s.trim()).filter(Boolean) : null;
    return <section className="page-block" data-kind={kind} key={i}>
      <h2>{title}{subtitle && <small>{subtitle}</small>}</h2>
      {chips ? <div className="page-chips">{chips.map((chip,j)=><Link key={j} prefetch={false}
        href={(kind==="tags" ? "/archive?tag=" : "/search?q=")+encodeURIComponent(chip)}>{chip}</Link>)}</div> :
        text && <p>{text}</p>}
      {!!items?.length && <ul>{items.map(({title,href,detail,year},j)=><li key={j}>
        {year && <small>{year}</small>}
        <h3>{href && validHref(href) ? <a href={href}>{title} ↗</a> : title}</h3>
        {detail && <p>{detail}</p>}
      </li>)}</ul>}
    </section>;
  });
}
