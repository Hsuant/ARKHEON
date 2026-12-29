import Link from "next/link";
import type { HomeBlock, HomeIssue } from "../../contracts/home";
import { HomeNavigation } from "../../shared/Navigation";
import CommunityBlock from "../../shared/CommunityBlock";
import { articlePath } from "../../shared/paths";
import "./home.css";

function Block({block,issue,next}:{block:HomeBlock;issue:HomeIssue;next?:string}) {
  switch (block.type) {
    case "block": return <CommunityBlock block={block} articles={issue.articles}/>;
    case "cover": return <>
      <div className="minimal-edition"><span>Vol. {issue.volume}</span>{issue.year}</div>
      <h1>{block.brand || "ARKHEON"}</h1>
      <h2>{block.title || issue.title}</h2>
      <p>{block.intro || issue.intro}</p>
      {next && <a href={"#"+next}>{block.button || "展开本期"} ↓</a>}
    </>;
    case "text": return <><h2>{block.title}</h2><p>{block.text}</p></>;
    case "feature": {
      const post = issue.articles.find(a=>a.id===block.article) ?? issue.picks.find(a=>a.id===block.article) ?? issue.articles[0];
      return post ? <>
        <div className="minimal-edition"><span>{block.title}</span><time>{post.date}</time></div>
        <h2>{post.title}</h2>
        <p>{post.summary}</p>
        <Link prefetch={false} href={articlePath(post.articleId ?? post.id)}>{block.button || "阅读全文"} ↗</Link>
      </> : <h2>暂无已发布文章</h2>;
    }
    default: {
      const topics = block.type==="topics";
      return <>
        <h2>{block.title || issue.year}</h2>
        <ul>{issue.articles.slice(0,block.limit==="all" ? undefined : block.limit).map(post=>
          <li key={post.id}><Link prefetch={false} href={articlePath(post.articleId ?? post.id)}>
            {topics ? <span>{post.topic}</span> : <time>{post.date}</time>}{post.title}
          </Link></li>)}</ul>
        <Link prefetch={false} href={topics ? "/topics" : "/archive"}>{topics ? "浏览全部专题" : "查看全部归档"} →</Link>
      </>;
    }
  }
}

export default function Minimal({issue}:{issue:HomeIssue}) {
  const {blocks} = issue.home;
  return <>
    <HomeNavigation blocks={blocks}/>
    <main className="minimal-home">
      {blocks.map((block,i)=><section key={block.id} id={block.id} aria-label={block.label} data-block={block.type}>
        <Block block={block} issue={issue} next={blocks[i+1]?.id}/>
      </section>)}
    </main>
  </>;
}
