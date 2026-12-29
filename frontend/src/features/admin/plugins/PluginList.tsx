import { useState } from "react";
import type { Manifest, Plugins } from "../../../contracts/plugins";
import Icon from "../shared/Icon";

function Glyph({id}:{id:string}) {
  const offsets = [0,1,2,3,4];
  return <svg className="plugin-glyph" viewBox="0 0 56 56" fill="none" stroke="currentColor" strokeWidth="1.25" aria-hidden="true">
    {id==="comments" ? <path d="M10 13h36v25H26L15 46v-8h-5zM17 21h21m-21 8h14"/> : id==="embedding" || id==="orbit" ? <>
      <circle cx="28" cy="28" r="16"/>
      {offsets.map(i=><ellipse key={i} cx="28" cy="28" rx="6" ry="16" transform={"rotate("+36*i+" 28 28)"}/>)}
      {id==="orbit" && <ellipse cx="28" cy="28" rx="25" ry="9" transform="rotate(-30 28 28)"/>}
    </> : offsets.map(i=><g key={i} opacity={1-i*.13}>
      {id==="transformer" ? <path d="M9 18l19-9 19 9-19 9z" transform={"translate(0 "+5*i+")"}/> :
        id==="flip" ? <path d="M14 15h24v27H14z" transform={"rotate("+(-26+i*12)+" 14 42)"}/> :
        id==="glide" ? <rect x={9+i*5} y="15" width="18" height="26" rx="2"/> :
        <circle cx="28" cy="28" r={5+3.5*i}/>}
    </g>)}
  </svg>;
}

export type Recommendation = {label:string;description:string;spec:string};

export default function PluginList({data,live,selected,choose,packages,children,market,marketError,failure,
  install,installPackage,dirty,pending,openInstalled}:{
  packages:Manifest[];market:Recommendation[];marketError?:string;failure?:string;
  install:(item:Manifest)=>void;installPackage:(spec:string)=>void;
  dirty:boolean;pending:boolean;openInstalled:boolean;
  children:React.ReactNode;
  data:Plugins;live:Plugins;selected:Manifest;choose:(item:Manifest)=>void;
}) {
  const [tab,setTab] = useState(openInstalled ? "已安装" : "应用市场");
  const [filter,setFilter] = useState("全部");
  const [q,search] = useState("");
  const browsing = tab==="应用市场";
  const query = q.trim().toLowerCase();
  const offers = market.filter(p=>[p.label,p.spec,p.description].join(" ").toLowerCase().includes(query));
  const visible = packages.filter(({id,label,kind,publisher,source})=>{
    const text = [id,label,publisher,source==="community" ? "社区" : "内置",kind==="block" ? "页面模块" : kind==="scene" ? "场景" : kind==="discussion" ? "读者互动" : "转场"].join(" ").toLowerCase();
    if (!text.includes(query)) return false;
    if (browsing) return true;
    if (!data[id]) return false;
    if (filter==="已启用") return data[id]?.enabled;
    if (filter==="已禁用") return data[id] && !data[id].enabled;
    return true;
  });

  return <div className="plugin-library">
    <h1>插件管理</h1>
    <p>已安装 {Object.keys(data).length} 款，启用 {Object.values(data).filter(p=>p.enabled).length} 款。安装后先预览，发布后全站生效。</p>
    <div className="plugin-tabs" role="group" aria-label="插件管理方式">
      {["应用市场","已安装","npm 安装"].map(name=><button key={name} aria-pressed={tab===name}
        onClick={()=>{setTab(name);search("");setFilter("全部");}}>{name}</button>)}
    </div>
    {(pending || dirty) && <p role="status">{pending ? "正在处理，请稍候…" : "请先保存当前修改，再安装其他插件。"}</p>}
    {failure && <p role="alert">{failure}</p>}
    {tab==="npm 安装" ? children : <>
    <label className="plugin-search"><Icon name="search"/><input type="search" aria-label="搜索插件"
      value={q} placeholder="搜索名称、类型、来源或发布者" onChange={e=>search(e.target.value)}/></label>
    {browsing ? <>
      {marketError && <p role="alert">{marketError}</p>}
      {offers.length>0 && <section><h2>站点推荐</h2>
        {offers.map(p=><div key={p.spec} className="market-offer">
          <div><strong>{p.label}</strong><small>{p.spec}</small><p>{p.description}</p></div>
          <button className="action" disabled={pending || dirty} aria-label={"安装 "+p.label} onClick={()=>installPackage(p.spec)}>安装</button>
        </div>)}
      </section>}
      {visible.some(p=>!data[p.id]) && <section><h2>可安装插件</h2>
        {visible.filter(p=>!data[p.id]).map(p=><div key={p.id} className="market-offer" data-selected={p.id===selected.id}>
          <button className="market-detail" onClick={()=>choose(p)} aria-pressed={p.id===selected.id}>
            <Glyph id={p.id}/>
            <span><strong>{p.label}</strong><small>{p.publisher} · v{p.versions[0]}</small>
              <span>{p.description}</span></span>
          </button>
          <button className="action" disabled={pending || dirty} aria-label={"安装 "+p.label} onClick={()=>install(p)}>安装</button>
        </div>)}
      </section>}
      {visible.some(p=>data[p.id]) && <h2>已安装</h2>}
    </> : <div className="plugin-filter">
      {["全部","已启用","已禁用"].map(t=><button key={t} aria-pressed={filter===t} onClick={()=>setFilter(t)}>{t}</button>)}
    </div>}
    {["discussion","block","scene","motion"].map(kind=>{
      const items = visible.filter(p=>p.kind===kind && data[p.id]);
      return !!items.length && <section key={kind}>
        {!browsing && <h2>{kind==="block" ? "页面模块" : kind==="scene" ? "三维场景" : kind==="discussion" ? "读者互动" : "页面转场"}</h2>}
        {items.map(item=>{
          const {id,label} = item;
          const current = data[id];
          const changed = JSON.stringify(current)!==JSON.stringify(live[id]);
          return <button className="plugin-entry" key={id} aria-pressed={id===selected.id} onClick={()=>choose(item)}>
            <Glyph id={id}/>
            <span>{label}{changed && <small>未发布</small>}
              <em>v{current.remote?.version ?? current.version}{item.source==="community" && " · 社区"}</em>
            </span>
            <span data-on={current.enabled}>{current.enabled ? "已启用" : "已禁用"}</span>
            <Icon name="right" size={15}/>
          </button>;
        })}
      </section>;
    })}
    {!visible.length && !(browsing && offers.length) && <p>没有匹配的插件，请调整筛选条件。</p>}
    </>}
    <p className="plugin-origin"><Icon name="lock" size={15}/>仅安装来自可信发布者的 ARKHEON 插件</p>
  </div>;
}
