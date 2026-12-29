import { useEffect, useRef, useState } from "react";
import type { ReadingConfig } from "../../../contracts/reading";
import type { HomeIssue } from "../../../contracts/home";
import type { PageConfig } from "../../../contracts/pages";
import type { Plugins } from "../../../contracts/plugins";
import type { ThemeConfig } from "../../../models/theme";
import Icon from "../shared/Icon";
import "./preview.css";

type Preview = Pick<HomeIssue,"home"|"picks">;
export default function Proof({draft,live,plugins,livePlugins=plugins,preview,selected,reading,sample,content}:{
  draft:ThemeConfig;live:ThemeConfig;plugins:Plugins;livePlugins?:Plugins;
  reading?:{draft:ReadingConfig;live:ReadingConfig};sample?:ReadingConfig;
  preview?:{draft:Preview;live:Preview};selected?:string;
  content?:{id:string;draft:PageConfig;live:PageConfig|null};
}) {
  const [labels,setLabels] = useState<string[]>([]);
  const frame = useRef<HTMLIFrameElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [phone,setPhone] = useState(false);
  const [article,showArticle] = useState(false);
  const [full,expand] = useState(false);
  const [compare,showLive] = useState(false);
  const [scale,resize] = useState(.5);
  const [generation,reload] = useState(0);
  const width = phone ? 390 : 1200, height = phone ? 844 : 900;
  useEffect(()=>{
    const observer = new ResizeObserver(([{contentRect:box}])=>resize(Math.min(box.width/width,box.height/height,1)));
    observer.observe(host.current!);
    return ()=>observer.disconnect();
  },[width,height]);
  useEffect(()=>{
    const escape = (e:KeyboardEvent)=>{if (e.key==="Escape") expand(false);};
    const listen = (e:MessageEvent)=>{
      if (e.origin!==location.origin || e.source!==frame.current?.contentWindow) return;
      if (e.data==="theme-ready") reload(n=>n+1);
      if (e.data?.type==="sheet-labels") setLabels(e.data.labels);
    };
    window.addEventListener("message",listen);
    window.addEventListener("keydown",escape);
    return ()=>{window.removeEventListener("message",listen);window.removeEventListener("keydown",escape);};
  },[]);
  const value = compare ? live : draft;
  const installed = compare ? livePlugins : plugins;
  const layout = article ? sample : compare ? reading?.live : reading?.draft;
  const page = compare ? preview?.live : preview?.draft;
  const pageId=content?.id;
  const config=compare && content?.live ? content.live : content?.draft;
  useEffect(()=>{
    frame.current?.contentWindow?.postMessage({type:"theme-draft",value,plugins:installed,page,selected,reading:layout,pageId,config},location.origin);
  },[generation,value,installed,page,selected,layout,pageId,config]);
  useEffect(()=>{if (content && !content.live) showLive(false);},[content?.live]);

  return <section className="theme-proof" data-full={full} aria-label={content ? "页面预览" : reading ? "文章模板预览" : "主题预览"}>
    <header>
      <strong>{compare ? "线上版本" : "实时预览"}</strong>
      <div>
        <button aria-label="桌面预览" title="桌面预览" aria-pressed={!phone} onClick={()=>setPhone(false)}><Icon name="desktop"/></button>
        <button aria-label="手机预览" title="手机预览" aria-pressed={phone} onClick={()=>setPhone(true)}><Icon name="phone"/></button>
      </div>
      <button disabled={!!content && !content.live} aria-pressed={compare} onClick={()=>showLive(!compare)}>{compare ? "返回草稿":"对比线上"}</button>
      <button aria-label={full ? "退出全屏":"全屏预览"} onClick={()=>expand(!full)}><Icon name={full ? "close":"expand"}/></button>
    </header>
    <div className="theme-stage" ref={host}>
      <div style={{width:width*scale,height:height*scale}}>
        <iframe title={content ? "页面实时预览" : layout ? "文章实时预览" : "首页实时预览"} ref={frame} src="/admin/themes/preview"
          style={{width,height,transform:"scale("+scale+")"}}/>
      </div>
    </div>
    <footer>
      <span>{width} × {height}</span>
      {sample && <select aria-label="预览页面" value={article ? "article" : "home"} onChange={e=>showArticle(e.target.value==="article")}>
        <option value="home">首页</option><option value="article">示例文章</option>
      </select>}
      {content ? <span>{config?.title || "新页面"}</span> : reading ? <span>示例文章</span> : !layout && labels.map((title,i)=><button key={i} onClick={()=>{
        const doc = frame.current?.contentDocument;
        const target = doc?.querySelectorAll<HTMLElement>(".sheet,.minimal-home>section")[i];
        const view = frame.current?.contentWindow;
        if (target && view) view.scrollTo({top:target.offsetTop - parseFloat(view.getComputedStyle(target).scrollMarginTop),
          behavior:value.animated && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth":"instant"});
      }}>{title}</button>)}
    </footer>
  </section>;
}
