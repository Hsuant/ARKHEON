"use client";

import { useLayoutEffect, useRef } from "react";
import { useScene } from "../scene/SceneHost";
import { IndexDirector, type IndexView } from "../scene/IndexDirector";
import { IndexNavigation } from "./Navigation";
import "./index-layout.css";

const titles = {
  archive:["Archive","文章归档"], topics:["Topics","专题阅读"],
  search:["Search","全站搜索"], about:["About","关于我"],
};

export default function IndexLayout({ view, suffix="", children }: {
  view:IndexView; suffix?:string; children:React.ReactNode;
}) {
  const { motion, ready, reduced } = useScene();
  const figure = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => new IndexDirector(motion,view).attach(figure.current!,reduced),
    [motion,view,reduced]);
  const [title,label] = titles[view];
  return <main className={`catalog ${view}-view${ready ? " rendered" : ""}`}>
    <IndexNavigation view={view} suffix={suffix}/>
    <div className="catalog-layout">
      <div className="catalog-intro">
        <h1><i lang="en">{title}</i>{label}</h1>
        <div className="catalog-figure" ref={figure} aria-hidden="true"/>
      </div>
      <div className="catalog-body">{children}</div>
    </div>
  </main>;
}
