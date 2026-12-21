"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import type { IssueIndex } from "../../../contracts/article";
import type { Plugins } from "../../../contracts/plugins";
import type { ThemeConfig } from "../../../models/theme";
import { previewPolicy, type Options } from "../../../models/appearance";
import { themeStyle } from "../../appearance/tokens";
import Experience from "../../appearance/Experience";
import Journal from "../../home/Journal";

export default function ThemePreview({issue,catalog}:{issue:IssueIndex;catalog:Options}) {
  const [state,setState] = useState<{config:ThemeConfig;plugins:Plugins}>();
  useEffect(()=>{
    function receive(e:MessageEvent) {
      if (e.origin!==location.origin || e.source!==parent || e.data?.type!=="theme-draft") return;
      const plugins:Plugins = e.data.plugins;
      const next:ThemeConfig = e.data.value;
      const root = document.documentElement;
      root.dataset.theme = next.defaults.theme;
      root.dataset.scene = next.defaults.scene;
      for (const [key,value] of Object.entries(themeStyle(next,next.defaults.theme,plugins[next.defaults.scene],true)))
        root.style.setProperty(key,String(value));
      setState({config:next,plugins});
    }
    window.addEventListener("message",receive);
    parent.postMessage("theme-ready",location.origin);
    return ()=>window.removeEventListener("message",receive);
  },[]);
  useLayoutEffect(()=>{
    if (state) window.dispatchEvent(new Event("resize"));
  },[state]);

  if (!state) return null;
  const {config,plugins} = state;
  return <div onClickCapture={e=>{
    const link = (e.target as Element).closest("a");
    if (link && !link.getAttribute("href")?.startsWith("#")) e.preventDefault();
  }}>
    <Experience preview plugins={plugins} config={config} policy={previewPolicy(catalog,config)}>
      <Journal issue={issue}/>
    </Experience>
  </div>;
}
