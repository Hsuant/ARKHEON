"use client";

import AppearanceMenu from "../appearance/AppearanceMenu";
import { useAppearance } from "../appearance/Experience";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Chapter } from "../../contracts/article";
import { Highlight } from "../../shared/Highlight";
import { useScene } from "../../scene/SceneHost";
import { ReadingDirector } from "./ReadingDirector";
import "./article.css";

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

function Contents({ chapters, active, close }: {
  chapters: Entry[];
  active: number;
  close?: () => void;
}) {
  const {comments} = useAppearance();
  return <nav className="chapter-links" aria-label="文章目录">
    {chapters.map((chapter,i) => <a key={chapter.id} href={"#"+anchor(chapter)}
      onClick={close} aria-current={active===i ? "location" : undefined}>
      <i>{number(i)}</i><span>{chapter.title}</span>
    </a>)}
    {comments && <a href="#comments" onClick={close}><i>§</i><span>读者评论</span></a>}
  </nav>;
}

export default function ArticleView({articleId,title,chapters,query,catalog,cover,children}:{
  articleId?:string;
  title:string;chapters:Entry[];query:string;catalog:string;cover:ReactNode;children:ReactNode;
}) {
  const { motion, ready, reduced, effects } = useScene();
  const {comments} = useAppearance();
  const [active, setActive] = useState(0);
  const [origin, setOrigin] = useState("/#cover");
  const root = useRef<HTMLElement>(null);
  const menu = useRef<HTMLDetailsElement>(null);
  const current = chapters[active];

  useLayoutEffect(() => {
    const params = new URLSearchParams(location.search);
    const from = params.get("from");
    params.delete("from");
    setOrigin(from==="archive" || from==="topics" ? "/"+from+(params.size ? "?"+params : "") : "/#"+motion.homeSection);
    return new ReadingDirector(motion,effects).attach(root.current!,reduced,setActive);
  },[motion,reduced,ready,effects]);

  const close = () => { if (menu.current) menu.current.open=false; };
  return <main ref={root} className={"essay"+(ready ? " rendered" : "")} id="start">
    <header className="essay-bar">
      <Link href={catalog || origin} className="return"
        aria-label={catalog || !origin.startsWith("/#") ? "返回文章列表" : "返回首页"}>
        <span aria-hidden="true">←</span> ARKHEON
      </Link>
      <span className="running-title">{title}</span>
      <div className="reading">
        <details ref={menu} className="mobile-contents" onKeyDown={e => {
          if (e.key==="Escape") { close(); menu.current?.querySelector("summary")?.focus(); }
        }} onBlur={e => { if (!e.currentTarget.contains(e.relatedTarget)) close(); }}>
          <summary>目录</summary>
          <Contents chapters={chapters} active={active} close={close} />
        </details>
        <span className="reading-label">阅读进度</span><output aria-live="off">0%</output>
        <AppearanceMenu/>
      </div>
      <progress value={0} max={1} aria-label="阅读进度" />
    </header>

    <article data-article-id={articleId} itemScope itemType="https://schema.org/BlogPosting">
      <meta itemProp="identifier" content={articleId}/>
      {cover}
      <div className="essay-grid">
        <aside className="toc">
          <h2>目录</h2>
          <Contents chapters={chapters} active={active} />
        </aside>
        <div className="chapters" onClick={event=>{
          if ((event.target as Element).closest("sup .reference"))
            requestAnimationFrame(()=>document.getElementById("margin-note")?.focus({preventScroll:true}));
        }}>{children}</div>
        <aside className="sidenote" aria-label="章节注释">
          <div className="note-figure" aria-hidden="true" />
          <div id="margin-note" tabIndex={-1}>
            {current.note && <>
              <h2><i>{number(active)}</i> 旁注</h2>
              <p><Highlight text={current.note} query={query}/></p>
              <a href={"#ref-"+active}>返回引文 ↑</a>
            </>}
          </div>
        </aside>
      </div>
    </article>
    {comments && articleId && <CommentSection key={articleId} article={articleId}/>}
  </main>;
}
