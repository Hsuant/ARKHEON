import type { BlockProps } from "../../../contracts/plugins";
import { validHref } from "../../../contracts/links";

export default function Friends({title,subtitle,text,items}:BlockProps) {
  return <>
    <h2>{title}{subtitle && <small>{subtitle}</small>}</h2>
    {text && <p>{text}</p>}
    <ul>{items.map(({title,detail,href},i)=><li key={i}>
      <h3>{href && validHref(href) ? <a href={href}>{title} ↗</a> : title}</h3>
      {detail && <p>{detail}</p>}
    </li>)}</ul>
  </>;
}
