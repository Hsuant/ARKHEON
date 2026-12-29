"use client";

import { Component, lazy, Suspense, useEffect, useState, type ReactNode } from "react";
import { blockArticles } from "../api/blocks";
import { blocks } from "../../plugins/registry.ts";
import type { BlockProps } from "../contracts/plugins";
import type { ArticleSummary } from "../contracts/article";
import type { ProfileSection } from "../contracts/profile";
import { useAppearance } from "../features/appearance/Experience";
import RepositoryBlock from "./RepositoryBlock";
import "./page-blocks.css";

const views=Object.fromEntries(Object.entries(blocks).map(([id,b])=>[id,lazy(b.load)]));

class Boundary extends Component<{children:ReactNode;fallback:ReactNode}> {
  state={failed:false};
  static getDerivedStateFromError() { return {failed:true}; }
  render() { return this.state.failed ? this.props.fallback : this.props.children; }
}

export default function BlockView({block,articles}:{
  block:ProfileSection & {plugin?:string};articles?:ArticleSummary[];
}) {
  const {preview,plugins}=useAppearance();
  const {plugin="",title,subtitle,text,items=[]}=block;
  const pack=plugins[plugin]?.remote;
  const enabled=plugins[plugin]?.enabled && (pack || Object.hasOwn(views,plugin));
  const usesArticles=pack ? pack.source==="articles" && !items.length : blocks[plugin]?.articles;
  const needsData=!!enabled && usesArticles && !articles;
  const [posts,setPosts]=useState<ArticleSummary[]>();
  useEffect(()=>{
    if (!needsData) return;
    let active=true;
    blockArticles().catch(()=>[]).then(posts=>{if (active) setPosts(posts);});
    return ()=>{active=false;};
  },[needsData]);
  if (!enabled) return preview ? <p>模块未启用，请检查插件管理。</p> : null;
  const View=views[plugin];
  const fallback=<><h2>{title}</h2>{text && <p>{text}</p>}</>;
  const props:BlockProps={title,subtitle,text,items,preview,placement:articles ? "home" : "page",
    articles:usesArticles ? (articles ?? posts ?? []).slice(0,6) : []};
  return <section className="page-block" data-plugin={plugin} data-kind={pack?.layout==="cards" ? "projects" : pack?.layout}>
    <Boundary key={plugin} fallback={<>{fallback}{preview && <p>模块加载失败</p>}</>}>
      <Suspense fallback={fallback}>
        {needsData && !posts ? fallback :
          pack ? <RepositoryBlock {...props} pack={pack}/> : <View {...props}/>}
      </Suspense>
    </Boundary>
  </section>;
}
