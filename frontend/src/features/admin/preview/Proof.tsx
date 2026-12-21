import { useEffect, useRef, useState } from "react";
import type { Plugins } from "../../../contracts/plugins";
import type { ThemeConfig } from "../../../models/theme";
import Icon from "../shared/Icon";
import "./preview.css";

export default function Proof({draft,live,plugins,livePlugins=plugins}:{draft:ThemeConfig;live:ThemeConfig;plugins:Plugins;livePlugins?:Plugins}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const host = useRef<HTMLDivElement>(null);
  const [phone,setPhone] = useState(false);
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
      if (e.origin===location.origin && e.source===frame.current?.contentWindow && e.data==="theme-ready") reload(n=>n+1);
    };
    window.addEventListener("message",listen);
    window.addEventListener("keydown",escape);
    return ()=>{window.removeEventListener("message",listen);window.removeEventListener("keydown",escape);};
  },[]);
  const value = compare ? live : draft;
  const installed = compare ? livePlugins : plugins;
  useEffect(()=>{
    frame.current?.contentWindow?.postMessage({type:"theme-draft",value,plugins:installed},location.origin);
  },[generation,value,installed]);

  return <section className="theme-proof" data-full={full} aria-label="主题预览">
    <header>
      <strong>{compare ? "线上版本" : "实时预览"}</strong>
      <div>
        <button aria-label="桌面预览" title="桌面预览" aria-pressed={!phone} onClick={()=>setPhone(false)}><Icon name="desktop"/></button>
        <button aria-label="手机预览" title="手机预览" aria-pressed={phone} onClick={()=>setPhone(true)}><Icon name="phone"/></button>
      </div>
      <button aria-pressed={compare} onClick={()=>showLive(!compare)}>{compare ? "返回草稿":"对比线上"}</button>
      <button aria-label={full ? "退出全屏":"全屏预览"} onClick={()=>expand(!full)}><Icon name={full ? "close":"expand"}/></button>
    </header>
    <div className="theme-stage" ref={host}>
      <div style={{width:width*scale,height:height*scale}}>
        <iframe title="首页实时预览" ref={frame} src="/admin/themes/preview"
          style={{width,height,transform:"scale("+scale+")"}}/>
      </div>
    </div>
    <footer>
      <span>{width} × {height}</span>
      {["封面","选读","专题","归档"].map((title,i)=><button key={title} onClick={()=>{
        const doc = frame.current?.contentDocument;
        const target = doc?.querySelectorAll<HTMLElement>(".sheet")[i];
        if (target) frame.current?.contentWindow?.scrollTo({top:target.offsetTop,behavior:value.animated && !matchMedia("(prefers-reduced-motion:reduce)").matches ? "smooth":"instant"});
      }}>{title}</button>)}
    </footer>
  </section>;
}
