import Link from "next/link";
import type { Article, Chapter } from "../../contracts/article";
import { keywords } from "../../models/keywords";
import { Highlight } from "../../shared/Highlight";
import Markdown from "./Markdown";
import ArticleView from "./ArticleView";

const number = (i:number)=>String(i+1).padStart(2,"0");

function ChapterText({ chapter, index, query, links }: { chapter: Chapter; index: number; query:string; links:Article["links"] }) {
  return <section id={"chapter-"+chapter.id} className="chapter" tabIndex={-1}>
    <h2><i aria-hidden="true">{number(index)}</i><span><Highlight text={chapter.title} query={query}/></span></h2>
    {chapter.markdown ? <Markdown text={chapter.markdown} query={query} links={links}/> : chapter.paragraphs.map((p,i) => <p key={i}><Highlight text={p} query={query}/>
      {i===0 && chapter.note && <sup>&#8288;
        <a className="reference" id={"ref-"+index} href={"#chapter-"+chapter.id}
          aria-label={"查看注释 "+(index+1)}>[{index+1}]</a>
      </sup>}
    </p>)}
    {chapter.markdown && chapter.note && <a className="reference" id={"ref-"+index} href="#margin-note">查看旁注 [{index+1}]</a>}
    {chapter.note && <details className="inline-note"
      open={keywords(query).some(term=>chapter.note!.toLowerCase().includes(term)) || undefined}>
      <summary>注释 {number(index)}</summary>
      <p><Highlight text={chapter.note} query={query}/></p>
    </details>}
  </section>;
}

export default function ArticleContent({article,query,catalog}:{article:Article;query:string;catalog:string}) {
  const chapters = article.chapters.map(({id,title,note})=>({id,title,note}));
  return <ArticleView articleId={article.articleId} title={article.title} chapters={chapters} query={query} catalog={catalog} cover={
      <header className="essay-cover">
        <div className="essay-title">
          <div className="byline"><span><Highlight text={article.topic} query={query}/></span><time itemProp="datePublished" dateTime={article.date}>{article.date}</time></div>
          <h1 itemProp="headline"><Highlight text={article.title} query={query}/></h1>
          <p itemProp="description"><Highlight text={article.summary} query={query}/></p>
          {article.author && <div className="byline" itemProp="author" itemScope itemType="https://schema.org/Person"><span itemProp="name"><Highlight text={article.author} query={query}/></span></div>}
          {(article.category || !!article.tags?.length) && <div className="essay-taxonomy">
            {article.category && <Link href={"/archive?category="+encodeURIComponent(article.category)}>
              <Highlight text={article.category} query={query}/></Link>}
            {article.tags?.map(tag=><Link key={tag} href={"/archive?tag="+encodeURIComponent(tag)}>
              #<Highlight text={tag} query={query}/></Link>)}
          </div>}
        </div>
        <div className="essay-figure" aria-hidden="true">{article.cover && <img itemProp="image" src={article.cover} alt=""/>}</div>
      </header>
  }>
    {article.chapters.map((chapter,i) => <ChapterText query={query} chapter={chapter} links={article.links} index={i} key={chapter.id} />)}
  </ArticleView>;
}
