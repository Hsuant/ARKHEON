"use client";

import { useLayoutEffect, useRef } from "react";
import { useScene } from "../scene/SceneHost";
import { useAppearance } from "../features/appearance/Experience";
import { IndexDirector, type IndexView } from "../scene/IndexDirector";
import { IndexNavigation } from "./Navigation";
import PageBlocks from "./PageBlocks";
import type { PageConfig } from "../contracts/pages";
import "./index-layout.css";

const titles = {archive:"Archive",topics:"Topics",search:"Search",about:"About"};

export default function IndexLayout({ view, suffix="", children, layout, tags }: {
  view:IndexView|"custom"; suffix?:string; children?:React.ReactNode;layout:PageConfig;tags?:string[];
}) {
  const { motion, ready, reduced } = useScene();
  const figure = useRef<HTMLDivElement>(null);
  const {config,setStaticPage}=useAppearance();
  const minimal = config.design==="minimal";
  useLayoutEffect(() => {
    if (view==="custom") {
      setStaticPage(true);
      return ()=>setStaticPage(false);
    }
    if (figure.current) return new IndexDirector(motion,view).attach(figure.current,reduced);
  },[motion,view,reduced,minimal,setStaticPage]);
  return <main data-compact={layout.compact || undefined} className={`catalog ${view}-view${ready ? " rendered" : ""}`}>
    <IndexNavigation view={view} suffix={suffix}/>
    <div className="catalog-layout">
      <div className="catalog-intro">
        <h1>{view!=="custom" && <i lang="en">{titles[view]}</i>}{layout.title}</h1>
        {!minimal && view!=="custom" && <div className="catalog-figure" ref={figure} aria-hidden="true"/>}
      </div>
      <div className="catalog-body">
        <PageBlocks blocks={layout.before} tags={tags}/>
        {children}
        <PageBlocks blocks={layout.after} tags={tags}/>
      </div>
    </div>
  </main>;
}
