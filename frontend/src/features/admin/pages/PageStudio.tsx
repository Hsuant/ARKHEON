"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { customPage, fixedPages, moduleNames, pageDefaults, type PageBlock, type PageConfig, type PageSnapshot } from "../../../contracts/pages";
import type { Plugins } from "../../../contracts/plugins";
import type { ThemeConfig } from "../../../contracts/theme";
import { writePage } from "../../../api/editor";
import Rail from "../shared/Rail";
import Icon from "../shared/Icon";
import { Add, Field, Order, Toggle, type EditorProps } from "../shared/Controls";
import EditorActions, { useEditorKeys } from "../shared/EditorActions";
import { SectionFields } from "../settings/ProfileFields";
import Proof from "../preview/Proof";
import "../themes/theme.css";
import "../home/home-editor.css";
import "./pages.css";

type Props={blocks:{id:string;label:string}[];id:string;initial:PageSnapshot;pages:{id:string;title:string;live:number}[];plugins:Plugins;theme:ThemeConfig};
type Region="before"|"after";

function Modules({data,edit,region,label,tags,options}:EditorProps<PageConfig> & {options:Props["blocks"];region:Region;label:string;tags:boolean}) {
  const blocks=data[region];
  const [open,select]=useState(-1);
  const [kind,choose]=useState("text");
  return <section className="page-modules">
    <h3>{label}</h3>
    {blocks.map((block,i)=>{
      const title=block.title || moduleNames[block.kind];
      const update=(fn:(value:PageBlock)=>void)=>edit(d=>fn(d[region][i]));
      return <section className="block-editor" key={i}>
        <div className="row">
          <button className="summary" aria-expanded={open===i} onClick={()=>select(open===i ? -1 : i)}>
            <Icon name={open===i ? "up" : "down"}/><span>{title}<small>{moduleNames[block.kind]}</small></span>
          </button>
          <Toggle label={"显示"+title} on={block.visible!==false} change={()=>update(b=>b.visible=b.visible===false)}/>
          <Order<PageBlock> label={title} index={i} count={blocks.length} update={fn=>edit(d=>fn(d[region]))}
            moved={to=>select(open===i ? to : -1)}/>
        </div>
        {open===i && (block.kind==="tags" || block.kind==="suggestions" || block.kind==="text" ?
          <div className="fields inner">
            <Field label="模块标题" value={block.title} change={v=>update(b=>b.title=v)}/>
            {block.kind==="tags" ? <p>自动展示已发布文章的标签，点击可查看对应归档。</p> :
              <Field label={block.kind==="text" ? "正文" : "建议关键词，每行一个"} rows={4} value={block.text} change={v=>update(b=>b.text=v)}/>}
          </div> : <SectionFields data={block} edit={update}/>)}
      </section>;
    })}
    {blocks.length<24 && <div className="row tools">
      <label className="field"><select aria-label={label+"类型"} value={kind} onChange={e=>choose(e.target.value)}>
        {Object.entries(moduleNames).map(([key,name])=>key!=="block" && (key!=="tags" || tags) && <option key={key} value={key}>{name}</option>)}
        {options.map(p=><option key={p.id} value={"block:"+p.id}>{p.label}</option>)}
      </select></label>
      <Add label="添加模块" click={()=>{
        const plugin=options.find(p=>kind==="block:"+p.id);
        const type=kind as PageBlock["kind"];
        edit(d=>d[region].push(plugin ? {kind:"block",plugin:plugin.id,title:plugin.label} : {kind:type,title:moduleNames[type]}));
        select(blocks.length);
      }}/>
    </div>}
  </section>;
}

export default function PageStudio({id,initial,pages,plugins,theme,blocks}:Props) {
  const router=useRouter();
  const [snapshot,setSnapshot]=useState(initial);
  const [data,setData]=useState(initial.draft);
  const [slug,setSlug]=useState("");
  const [error,warn]=useState("");
  const [pending,setPending]=useState(false);
  const custom=id==="new" || customPage(id);
  const listing=!custom && id!=="about";
  const key=id==="new" ? "p/"+slug : id;
  const dirty=JSON.stringify(data)!==JSON.stringify(snapshot.draft) || (id==="new" && !!slug);
  const changed=JSON.stringify(data)!==JSON.stringify(snapshot.published);
  function edit(fn:(draft:PageConfig)=>void) {
    const next=structuredClone(data);
    fn(next);
    setData(next);
    warn("");
  }
  function go(target:string) {
    if (dirty && !confirm("切换页面会放弃未保存的修改，继续吗？")) return;
    router.push("/admin/pages?id="+encodeURIComponent(target));
  }
  async function write(action:"draft"|"publish"|"withdraw"|"restore") {
    if (pending) return;
    if (custom && !customPage(key)) return warn("网址名限 1 至 64 个小写英文字母或数字，可用短横线分隔。");
    if (action==="publish" && !confirm("发布当前页面到 /"+key+"？")) return;
    if (action==="withdraw" && !confirm("撤回 /"+key+" 并移除导航和站点地图中的入口？已保存的草稿会保留。")) return;
    if (action==="restore" && !confirm("用线上版本覆盖当前草稿及未保存修改？")) return;
    setPending(true);
    warn("");
    try {
      const next=await writePage(key,snapshot.revision,action==="restore" ? snapshot.published! : data,
        action==="restore" ? "draft" : action);
      setSnapshot(next);
      setData(next.draft);
      if (id==="new") router.replace("/admin/pages?id="+encodeURIComponent(key));
      else router.refresh();
    } catch (e) {
      warn(e instanceof Error ? e.message : "保存失败，请重试。");
    } finally {setPending(false);}
  }
  useEditorKeys(dirty,()=>{if (dirty) void write("draft");});
  function toggle(field:"navigation"|"filters"|"compact",label:string) {
    return <div className="row">{label}<Toggle label={label} on={data[field]} change={()=>edit(d=>d[field]=!d[field])}/></div>;
  }
  return <div className="studio workspace theme-studio home-studio pages-studio">
    <Rail page="pages" dirty={dirty} pending={pending}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 页面管理</div>
        <EditorActions write={write} pending={pending} dirty={dirty} changed={changed}
          status={!dirty && !pending && !snapshot.published ? snapshot.revision ? "未发布" : "新页面" : undefined}/>
      </header>
      <div className="theme-workbench">
        <div className="theme-settings">
          <h1>页面管理</h1>
          <p>每个页面单独保存和发布。</p>
          {error && <p role="alert">{error}</p>}
          <fieldset disabled={pending} className="fields">
            <div className="row">
              <label className="field"><select aria-label="选择页面" value={id} onChange={e=>go(e.target.value)}>
                <optgroup label="站点页面">{Object.entries(fixedPages).map(([value,label])=>
                  <option key={value} value={value}>{label}</option>)}</optgroup>
                <optgroup label="自定义页面">
                  {id==="new" && <option value="new">新页面</option>}
                  {pages.map(p=><option key={p.id} value={p.id}>{p.title}{!p.live && " · 未发布"}</option>)}
                </optgroup>
              </select></label>
              {id!=="new" && <Add label="新建页面" click={()=>go("new")}/>}
            </div>
            {id==="new" ? <>
              <Field label="网址名" value={slug} hint="friends" change={v=>setSlug(v)}/>
              <p>/p/{slug || "friends"}　首次保存后地址固定。</p>
            </> : <div className="row"><span>/{id}</span>{snapshot.published &&
              <a href={"/"+id} target="_blank" rel="noopener">查看线上页面 <Icon name="link" size={15}/></a>}</div>}
            <Field label="页面标题" value={data.title} change={v=>edit(d=>d.title=v)}/>
            {custom && toggle("navigation","在导航的「更多」中显示")}
            <Modules options={blocks} data={data} edit={edit} region="before" label={custom ? "页面内容" : "顶部模块"} tags={listing}/>
            {!custom && <>
              <section className="page-core fields">
                <h3>{id==="about" ? "个人资料" : id==="search" ? "搜索框与结果" : "文章列表"} <small>固定区域</small></h3>
                {id==="about" ? <a href="/admin?tab=profile" target="_blank" rel="noopener">编辑个人资料和板块 <Icon name="link"/></a> : <>
                  {id==="search" && <Field label="搜索提示" value={data.placeholder} change={v=>edit(d=>d.placeholder=v)}/>}
                  {id==="topics" && <Field label="优先展示的专题，每行一个" rows={3} value={data.priority} change={v=>edit(d=>d.priority=v)}/>}
                  <label className="field">每页文章数
                    <input type="number" min={1} max={48} value={data.size || ""} onChange={e=>edit(d=>d.size=Number(e.target.value))}/>
                  </label>
                  {toggle("filters","显示分类与标签筛选")}
                  {toggle("compact","紧凑列表")}
                </>}
              </section>
              <Modules options={blocks} data={data} edit={edit} region="after" label="底部模块" tags={listing}/>
            </>}
            <div className="page-actions">
              {snapshot.published && (dirty || changed) && <button onClick={()=>write("restore")}>恢复线上版</button>}
              {!custom && <button onClick={()=>{if (confirm("将草稿重置为默认布局？")) setData(pageDefaults(id));}}>恢复默认布局</button>}
              {custom && snapshot.published && <button disabled={dirty} title="请先保存修改" onClick={()=>write("withdraw")}>撤回发布</button>}
            </div>
          </fieldset>
        </div>
        <Proof draft={theme} live={theme} plugins={plugins} content={{id,draft:data,live:snapshot.published}}/>
      </div>
    </main>
  </div>;
}
