"use client";

import AppearanceMenu from "../appearance/AppearanceMenu";
import PageMenu from "../../shared/PageMenu";
import { useAppearance } from "../appearance/Experience";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { ReadingConfig } from "../../contracts/reading";
import type { Chapter } from "../../contracts/article";
import { Highlight } from "../../shared/Highlight";
import { useScene } from "../../scene/SceneHost";
import { ReadingDirector } from "./ReadingDirector";
import "./article.css";

const ReadingLinks = dynamic(()=>import("./ReadingLinks"));
const Comments = dynamic(()=>import("../../plugins/comments/Comments"));

function CommentSection({article}:{article:string}) {
  const section = useRef<HTMLElement>(null);
  const [near,setNear] = useState(false);
  useEffect(()=>{
    const observer = new IntersectionObserver(([entry])=>{
      if (!entry.isIntersecting) return;
      setNear(true);
      observer.disconnect();
    },{rootMargin:"600px 0px"});
    observer.observe(section.current!);
    return ()=>observer.disconnect();
  },[]);
  return <section id="comments" aria-label="读者评论" ref={section}>
    {near && <Comments article={article}/>}
  </section>;
}

const number = (i: number) => String(i+1).padStart(2,"0");
type Entry = Pick<Chapter,"id"|"title"|"note">;
const anchor = (chapter: Entry) => "chapter-" + chapter.id;

function Contents({ chapters, active, close, comments }: {
  comments:boolean;
  chapters: Entry[];
  active: number;
  close?: () => void;
}) {
  return <nav className="chapter-links" aria-label="文章目录">
    {chapters.map((chapter,i) => <a key={chapter.id} href={"#"+anchor(chapter)}
      onClick={close} aria-current={active===i ? "location" : undefined}>
      <i>{number(i)}</i><span>{chapter.title}</span>
    </a>)}
    {comments && <a href="#comments" onClick={close}><i>§</i><span>读者评论</span></a>}
  </nav>;
}

export default function ArticleView({articleId,title,chapters,query,catalog,cover,children,settings}:{
  settings:ReadingConfig;
  articleId?:string;
  title:string;chapters:Entry[];query:string;catalog:string;cover:ReactNode;children:ReactNode;
}) {
  const { motion, ready, reduced, effects } = useScene();
  const {comments:installed,preview,setStaticPage} = useAppearance();
  const comments = installed && settings.comments && !!articleId;
  useLayoutEffect(()=>{
    if (settings.animated) return;
    setStaticPage(true);
    return ()=>setStaticPage(false);
  },[settings.animated,setStaticPage]);
  const [active, setActive] = useState(0);
  const [origin, setOrigin] = useState("/");
  const root = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const current = chapters[active];

  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    const from = params.get("from");
    params.delete("from");
    setOrigin(from==="archive" || from==="topics" ? "/"+from+(params.size ? "?"+params : "") : "/#"+motion.homeSection);
    return new ReadingDirector(motion,effects).attach(root.current!,reduced,setActive);
  },[motion,reduced,ready,effects,settings]);

  const close = () => { if (menu.current) menu.current.open=false; };
  return <main ref={root} data-template={settings.template} data-static={!settings.animated || undefined} className={"essay"+(ready ? " rendered" : "")} id="start">
    <header className="essay-bar">
      <Link href={catalog || origin} className="return"
        aria-label={catalog || !origin.startsWith("/#") ? "返回文章列表" : "返回首页"}>
        <span aria-hidden="true">←</span> ARKHEON
      </Link>
      <span className="running-title">{title}</span>
      <div className="reading">
        <PageMenu/>
        {settings.toc && <details ref={menu} className="mobile-contents" onKeyDown={e => {
          if (e.key==="Escape") { close(); menu.current?.querySelector("summary")?.focus(); }
        }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}>
          <summary>目录</summary>
          <Contents comments={comments} chapters={chapters} active={active} close={close} />
        </details>}
        {settings.progress && <><span className="reading-label">阅读进度</span><output aria-live="off">0%</output></>}
        <AppearanceMenu/>
      </div>
      {settings.progress && <progress value={0} max={1} aria-label="阅读进度" />}
    </header>

    <article data-article-id={articleId} itemScope itemType="https://schema.org/BlogPosting">
      <meta itemProp="identifier" content={articleId}/>
      {cover}
      <div className="essay-grid">
        {settings.toc && settings.template!=="simple" && <aside className="toc">
          <h2>目录</h2>
          <Contents comments={comments} chapters={chapters} active={active} />
        </aside>}
        <div className="chapters" onClick={event=>{
          if ((event.target as Element).closest("sup .reference"))
            requestAnimationFrame(()=>document.getElementById("margin-note")?.focus({preventScroll:true}));
        }}>{children}</div>
        {(settings.animated || settings.notes) && <aside className="sidenote" aria-label="章节注释">
          {settings.animated && <div className="note-figure" aria-hidden="true" />}
          {settings.notes && <div id="margin-note" tabIndex={-1}>
            {current.note && <>
              <h2><i>{number(active)}</i> 旁注</h2>
              <p><Highlight text={current.note} query={query}/></p>
              <a href={"#ref-"+active}>返回引文 ↑</a>
            </>}
          </div>}
        </aside>}
      </div>
    </article>
    {articleId && (settings.related || settings.adjacent) && <ReadingLinks key={articleId} id={articleId} preview={preview} settings={settings}/>}
    {comments && (preview ? <section id="comments"><h2>读者评论</h2></section> : <CommentSection key={articleId} article={articleId!}/>)}
  </main>;
}
