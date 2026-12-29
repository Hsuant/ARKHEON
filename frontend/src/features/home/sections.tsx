import type { HomeBlock, HomeIssue } from "../../contracts/home";
import CommunityBlock from "../../shared/CommunityBlock";
import { articlePath } from "../../shared/paths";
import Link from "next/link";
import { useScene } from "../../scene/SceneHost";
import type { ArticleSummary, IssueIndex } from "../../contracts/article";

function Arrow({ down = false }: { down?: boolean }) {
  return <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"
    className={down ? "rotate-90" : "-rotate-45"}>
    <path d="M3 12h17M13 5l7 7-7 7" stroke="currentColor" fill="none" strokeWidth="1.45"/>
  </svg>;
}

const frames = {block:"feature",cover:"cover",feature:"feature",topics:"topics",archive:"archive",text:"feature",list:"archive"};
const captions = {block:"Community",feature:"Self-attention",topics:"Hidden layers",archive:"Index",text:"Notes",list:"Recent posts"};
const number = (n:number)=>String(n).padStart(2,"0");

export function Sheet({block,index,issue,model,highlight}:{
  block:HomeBlock;index:number;issue:HomeIssue;model?:string;highlight:(index:number)=>void;
}) {
  const {blocks} = issue.home;
  const {id,label,type} = block;
  const page = number(index+1);
  function content() {
    switch (block.type) {
      case "cover": return <Cover issue={issue} block={block} next={blocks[index+1]?.id}/>;
      case "feature": {
        const lead = issue.articles.find(a=>a.id===block.article) ?? issue.picks.find(a=>a.id===block.article);
        return <LeadStory lead={lead ?? issue.articles[0]} block={block}/>;
      }
      case "block": return <div className="story"><CommunityBlock block={block} articles={issue.articles}/></div>;
      case "topics": return <Topics issue={issue} block={block} highlight={highlight}/>;
      case "text": return <div className="story"><i className="kicker">{label}</i>
        <h2>{block.title}</h2><p className="sheet-text">{block.text}</p></div>;
      case "list":
      case "archive": return <Archive issue={issue} block={block} first={blocks[0]}/>;
    }
  }
  return <section className="sheet" id={id} data-frame={frames[type]} aria-label={label}>
    <div className="anchor" aria-hidden="true" />
    <div className="paper">{content()}</div>
    <footer><span>{page}　/　{number(blocks.length)}</span>
      <span><i>Fig. {page}</i>　{type==="cover" ? model : captions[type]}</span></footer>
  </section>;
}

type Block<T> = Extract<HomeBlock,{type:T}>;

function Cover({issue,block,next}:{issue:IssueIndex;block:Block<"cover">;next?:string}) {
  const brand = block.brand || "ARKHEON";
  return <>
    <h1 aria-label={brand}>
      <svg viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true">
        <text x="-3" y="210" textLength="1204" lengthAdjust="spacingAndGlyphs">{brand}</text>
      </svg>
    </h1>
    <div className="intro">
      <div className="issue flex items-center gap-4"><i>Vol. {issue.volume}</i><span/>{issue.year}</div>
      <h2>{block.title || issue.title}</h2>
      <p>{block.intro || issue.intro}</p>
      {next && <a href={"#"+next} className="pill">{block.button || "展开本期"} <Arrow down /></a>}
    </div>
  </>;
}

function LeadStory({lead,block}:{lead?:ArticleSummary;block:Block<"feature">}) {
  if (!lead) return <div className="story"><h2>暂无已发布文章</h2></div>;
  return (
    <div className="story">
      <i className="kicker">{block.title}</i>
      {lead.cover && <img className="story-cover" src={lead.cover} alt=""/>}
      <h2>{lead.title}</h2>
      <p>{lead.summary}</p>
      <Link className="pill" href={articlePath(lead.articleId ?? lead.id)}>{block.button || "阅读全文"} <Arrow /></Link>
    </div>
  );
}

function Topics({ issue, block, highlight }: {
  block:Block<"topics">;
  issue: IssueIndex;
  highlight: (index: number) => void;
}) {
  const { reduced } = useScene();
  return (
    <div className="collection">
      <i className="kicker">In this issue</i>
      <h2>{block.title}</h2>
      {issue.articles.slice(0,block.limit).map((article,i) =>
        <Link key={article.id} className="topic" data-animated={!reduced || undefined} href={articlePath(article.articleId ?? article.id)}
          onPointerEnter={e=>{if (e.pointerType==="mouse") highlight(i);}} onPointerLeave={()=>highlight(-1)}
          onFocus={() => highlight(i)} onBlur={() => highlight(-1)}>
          <i>0{i+1}</i><span><small>{article.topic}</small>{article.title}</span><Arrow />
        </Link>)}
      <Link href="/topics" className="browse-all">浏览全部专题 <Arrow /></Link>
    </div>
  );
}

function Archive({ issue,block,first }: { issue:IssueIndex;block:Block<"archive"|"list">;first:HomeBlock }) {
  return (
    <div className="index">
      <i className="kicker">{block.type==="list" ? "Recent posts" : "Archive"}</i>
      <h2 className={block.title ? "index-title" : undefined}>{block.title || issue.year}</h2>
      {issue.articles.slice(0,block.limit==="all" ? undefined : block.limit).map(a => <Link className="entry" key={a.id} href={articlePath(a.articleId ?? a.id)}>
        <time dateTime={a.date}>{a.date.slice(5).replace("-"," / ")}</time><span>{a.title}</span><Arrow />
      </Link>)}
      <div className="flex items-center justify-between">
        <Link href="/archive" className="browse-all">查看全部归档 <Arrow /></Link>
        {first.id!==block.id && <a href={"#"+first.id} className="back">返回{first.label} ↑</a>}
      </div>
    </div>
  );
}
