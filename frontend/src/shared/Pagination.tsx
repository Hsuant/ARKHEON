import Link from "next/link";
import "./pagination.css";

type Props = {page:number;pages:number} & ({href:(page:number)=>string}|{change:(page:number)=>void});

export default function Pagination(props:Props) {
  const {page,pages} = props;
  if (pages<2) return null;
  function step(target:number,label:string) {
    if (target<1 || target>pages) return <button disabled>{label}</button>;
    return "href" in props ? <Link href={props.href(target)}>{label}</Link> :
      <button onClick={()=>props.change(target)}>{label}</button>;
  }
  return <nav className="article-pages" aria-label="文章分页">
    {step(page-1,"← 上一页")}
    <span aria-live="polite">{page} / {pages}</span>
    {step(page+1,"下一页 →")}
  </nav>;
}
