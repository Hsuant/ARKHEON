"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { ReadingConfig } from "../../../contracts/reading";
import type { HomeIssue } from "../../../contracts/home";
import type { Plugins } from "../../../contracts/plugins";
import type { ThemeConfig } from "../../../models/theme";
import { previewPolicy, type Options } from "../../../models/appearance";
import { themeStyle } from "../../appearance/tokens";
import Experience from "../../appearance/Experience";
import ThemeHome from "../../../themes/registry";
import { themedReading } from "../../../contracts/theme";
import type { PageConfig, PageLink } from "../../../contracts/pages";

const ReadingSample = dynamic(()=>import("../reading/ReadingSample"));
const PagePreview = dynamic(()=>import("../pages/PagePreview"));

export default function ThemePreview({issue,catalog,pages}:{issue:HomeIssue;catalog:Options;pages:PageLink[]}) {
  const [state,setState] = useState<{config:ThemeConfig;plugins:Plugins;page:HomeIssue;selected?:string;reading?:ReadingConfig;
    pageId?:string;layout?:PageConfig}>();
  useEffect(()=>{
    function receive(e:MessageEvent) {
      if (e.origin!==location.origin || e.source!==parent || e.data?.type!=="theme-draft") return;
      const plugins:Plugins = e.data.plugins;
      const next:ThemeConfig = e.data.value;
      const root = document.documentElement;
      root.dataset.design = next.design ?? "journal";
      root.toggleAttribute("data-static",!next.animated);
      root.dataset.theme = next.defaults.theme;
      root.dataset.scene = next.defaults.scene;
      for (const [key,value] of Object.entries(themeStyle(next,next.defaults.theme,plugins[next.defaults.scene],true)))
        root.style.setProperty(key,String(value));
      setState({config:next,plugins,page:{...issue,...e.data.page},selected:e.data.selected,reading:e.data.reading,
        pageId:e.data.pageId,layout:e.data.config});
    }
    window.addEventListener("message",receive);
    parent.postMessage("theme-ready",location.origin);
    return ()=>window.removeEventListener("message",receive);
  },[issue]);
  useLayoutEffect(()=>{
    if (!state) return;
    window.dispatchEvent(new Event("resize"));
    parent.postMessage({type:"sheet-labels",labels:state.page.home.blocks.map(b=>b.label)},location.origin);
  },[state]);
  const selected = state?.selected;
  const article = !!state?.reading;
  useLayoutEffect(()=>{ window.scrollTo(0,0); },[state?.config.design,article]);
  const order = state?.page.home.blocks.map(b=>b.id).join("/");
  useLayoutEffect(()=>{
    if (selected) document.getElementById(selected)?.scrollIntoView();
  },[selected,order]);

  if (!state) return null;
  const {config,plugins,layout,pageId} = state;
  const menu=pages.filter(page=>page.id!==pageId);
  if (pageId && layout?.navigation) menu.push({id:pageId,title:layout.title || "新页面",navigation:true});
  return <div onClickCapture={e=>{
    const link = (e.target as Element).closest("a");
    if (link && !link.getAttribute("href")?.startsWith("#")) e.preventDefault();
  }}>
    <Experience key={config.design} preview plugins={plugins} config={config} policy={previewPolicy(catalog,config)} pages={menu}>
      {state.layout && state.pageId ? <PagePreview id={state.pageId} layout={state.layout}/> :
        state.reading ? <ReadingSample settings={themedReading(state.reading,config.design)}/> :
        state.page.home.blocks.length ? <ThemeHome issue={state.page}/> : <p>请添加或显示一个模块。</p>}
    </Experience>
  </div>;
}
