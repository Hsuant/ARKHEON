import { articlePath, sections, labels } from "../../shared/paths";
import Link from "next/link";
import { useScene } from "../../scene/SceneHost";
import type { ArticleSummary, IssueIndex } from "../../contracts/article";

function Arrow({ down = false }: { down?: boolean }) {
  return <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"
    className={down ? "rotate-90" : "-rotate-45"}>
    <path d="M3 12h17M13 5l7 7-7 7" stroke="currentColor" fill="none" strokeWidth="1.45"/>
  </svg>;
}

export function Sheet({ id, caption, children }: {
  id: typeof sections[number];
  caption: React.ReactNode;
  children: React.ReactNode;
}) {
  const index = sections.indexOf(id);
  return <section className="sheet" id={id} aria-label={labels[index]}>
    <div className="anchor" aria-hidden="true" />
    <div className="paper">{children}</div>
    <footer><span>0{index + 1}　/　04</span><span>{caption}</span></footer>
  </section>;
}

export function Cover({ issue }: { issue: IssueIndex }) {
  return <>
    <h1 aria-label="ARKHEON">
      <svg viewBox="0 0 1200 220" preserveAspectRatio="none" aria-hidden="true">
        <text x="-3" y="210" textLength="1204" lengthAdjust="spacingAndGlyphs">ARKHEON</text>
      </svg>
    </h1>
    <div className="intro">
      <div className="issue flex items-center gap-4"><i>Vol. {issue.volume}</i><span/>{issue.year}</div>
      <h2>{issue.title}</h2>
      <p>{issue.intro}</p>
      <a href="#feature" className="pill">展开本期 <Arrow down /></a>
    </div>
  </>;
}

export function LeadStory({ lead }: { lead?: ArticleSummary }) {
  if (!lead) return <div className="story"><h2>暂无已发布文章</h2></div>;
  return (
    <div className="story">
      <i className="kicker">Featured essay</i>
      {lead.cover && <img className="story-cover" src={lead.cover} alt=""/>}
      <h2>{lead.title}</h2>
      <p>{lead.summary}</p>
      <Link className="pill" href={articlePath(lead.articleId ?? lead.id)}>阅读全文 <Arrow /></Link>
    </div>
  );
}

export function Topics({ issue, highlight }: {
  issue: IssueIndex;
  highlight: (index: number) => void;
}) {
  const { reduced } = useScene();
  return (
    <div className="collection">
      <i className="kicker">In this issue</i>
      <h2>本期专题</h2>
      {issue.articles.slice(0,3).map((article,i) =>
        <Link key={article.id} className="topic" data-animated={!reduced || undefined} href={articlePath(article.articleId ?? article.id)}
          onPointerEnter={e=>{if (e.pointerType==="mouse") highlight(i);}} onPointerLeave={()=>highlight(-1)}
          onFocus={() => highlight(i)} onBlur={() => highlight(-1)}>
          <i>0{i+1}</i><span><small>{article.topic}</small>{article.title}</span><Arrow />
        </Link>)}
      <Link href="/topics" className="browse-all">浏览全部专题 <Arrow /></Link>
    </div>
  );
}

export function Archive({ issue }: { issue: IssueIndex }) {
  return (
    <div className="index">
      <i className="kicker">Archive</i>
      <h2>{issue.year}</h2>
      {issue.articles.map(a => <Link className="entry" key={a.id} href={articlePath(a.articleId ?? a.id)}>
        <time dateTime={a.date}>{a.date.slice(5).replace("-"," / ")}</time><span>{a.title}</span><Arrow />
      </Link>)}
      <div className="flex items-center justify-between">
        <Link href="/archive" className="browse-all">查看全部归档 <Arrow /></Link>
        <a href="#cover" className="back">返回封面 ↑</a>
      </div>
    </div>
  );
}
