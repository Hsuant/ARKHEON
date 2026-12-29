"use client";

import { useDeferredValue, useMemo, useState } from "react";
import type { ArticleSummary } from "../../../contracts/article";
import type { Edition } from "../../../contracts/documents";
import type { Plugins } from "../../../contracts/plugins";
import type { ThemeConfig } from "../../../models/theme";
import { blockDefaults, initialHome, newBlock, type BlockType, type HomeBlock, type HomeConfig } from "../../../contracts/home";
import { SectionFields } from "../settings/ProfileFields";
import { useEditor } from "../shared/useEditor";
import EditorActions, { useEditorKeys } from "../shared/EditorActions";
import { Add, Field, Order, Toggle } from "../shared/Controls";
import Rail from "../shared/Rail";
import Icon from "../shared/Icon";
import Proof from "../preview/Proof";
import "../themes/theme.css";
import "./home-editor.css";

const names:Record<BlockType,string> = {
  block:"社区模块",cover:"封面",feature:"本期选读",topics:"专题",archive:"归档",text:"自定义文本",list:"文章列表",
};

function Fields({block,articles,change}:{block:HomeBlock;articles:ArticleSummary[];change:(patch:Partial<HomeBlock>)=>void}) {
  const {type} = block;
  return <div className="fields">
    <Field label="导航名称" value={block.label} hint="最多 8 字" change={label=>change({label})}/>
    {type==="cover" && <Field label="刊头" value={block.brand} change={brand=>change({brand})}/>}
    {type==="block" ? <SectionFields data={block} edit={fn=>{
      const next=structuredClone(block);
      fn(next);
      change(next);
    }}/> : <Field label={type==="feature" ? "选读引题" : "标题"} value={block.title} change={title=>change({title})}
      hint={type==="cover" ? "默认使用本期标题" : type==="archive" ? "默认使用年份" : ""}/>}
    {type==="cover" && <Field label="导语" rows={3} value={block.intro} hint="默认使用本期导语" change={intro=>change({intro})}/>}
    {type==="text" && <Field label="正文" rows={6} value={block.text} hint="纯文本，保留换行" change={text=>change({text})}/>}
    {type==="feature" && <label className="field">推荐文章
      <select value={block.article} onChange={e=>change({article:e.target.value})}>
        <option value="">自动选择本期首篇</option>
        {block.article && !articles.some(a=>a.id===block.article) && <option value={block.article}>原文不可用，自动选取首篇</option>}
        {articles.map(a=><option key={a.id} value={a.id}>{a.title} · {a.date}</option>)}
      </select>
    </label>}
    {"button" in block && <Field label="按钮文字" value={block.button} change={button=>change({button})}/>}
    {"limit" in block && <label className="field">本期展示篇数
      <select value={block.limit} onChange={e=>change({limit:e.target.value==="all" ? "all" : Number(e.target.value)})}>
        {type==="archive" && <option value="all">本期全部</option>}
        {Array.from({length:type==="topics" ? 3 : 6},(_,i)=><option key={i}>{i+1}</option>)}
      </select>
    </label>}
  </div>;
}

export default function HomeStudio({initial,theme,plugins,articles,blocks}:{
  blocks:{id:string;label:string}[];
  initial:Edition<HomeConfig>;theme:ThemeConfig;plugins:Plugins;articles:ArticleSummary[];
}) {
  const {data,edit,dirty,changed,snapshot,error,pending,write} = useEditor("home",initial);
  const [open,select] = useState("");
  const [type,choose] = useState("text");
  const visible = data.blocks.filter(b=>b.enabled).length;
  const draft = useDeferredValue(data);
  const preview = useMemo(()=>{
    function resolve(config:HomeConfig) {
      const blocks = config.blocks.filter(b=>b.enabled);
      const ids = new Set(blocks.flatMap(b=>b.type==="feature" && b.article ? [b.article] : []));
      return {home:{...config,blocks},picks:ids.size ? articles.filter(a=>ids.has(a.id)) : []};
    }
    return {draft:resolve(draft),live:resolve(snapshot.published)};
  },[draft,snapshot.published,articles]);
  useEditorKeys(dirty,()=>{ if (dirty && !pending && visible) void write("draft"); });

  function add(source?:HomeBlock) {
    const plugin=blocks.find(p=>type==="block:"+p.id);
    const kind = source?.type ?? (plugin ? "block" : type as BlockType);
    const id = data.blocks.some(b=>b.id===kind) ? "block-"+crypto.getRandomValues(new Uint32Array(2)).join("-") : kind;
    const block = source ? {...structuredClone(source),id} : newBlock(kind,id);
    if (!source && plugin && block.type==="block") {
      block.plugin=plugin.id;
      block.title=plugin.label;
      block.label=plugin.label.slice(0,8);
    }
    edit(d=>d.blocks.splice(source ? data.blocks.indexOf(source)+1 : d.blocks.length,0,block));
    select(id);
    requestAnimationFrame(()=>document.getElementById("edit-"+id)?.scrollIntoView({block:"nearest"}));
  }

  return <div className="studio workspace theme-studio home-studio">
    <Rail page="home" pending={pending} dirty={dirty}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 首页模块</div>
        <EditorActions dirty={dirty} changed={changed} pending={pending} write={write} canPublish={!!visible && (dirty || changed)}/>
      </header>
      <div className="theme-workbench">
        <div className="theme-settings">
          <h1>首页模块</h1>
          <p>已显示 {visible} / {data.blocks.length} 个版面。{theme.design==="minimal" ? "按顺序生成导航和单栏列表。" : "按顺序生成导航和页码。"}</p>
          {error && <p role="alert">{error}</p>}
          {!visible && <p role="alert">请至少显示一个模块后再保存。</p>}
          <fieldset disabled={pending}>
            {data.blocks.map((block,i)=>{
              const label = block.label || names[block.type];
              const expanded = open===block.id;
              return <section className="block-editor" key={block.id} id={"edit-"+block.id}>
                <div className="row">
                  <button className="summary" aria-expanded={expanded} onClick={()=>select(expanded ? "" : block.id)}>
                    <Icon name={expanded ? "up":"down"}/><span>{label}{label!==names[block.type] && <small>{names[block.type]}</small>}</span>
                  </button>
                  <Toggle label={"显示"+label} on={block.enabled} change={()=>edit(d=>d.blocks[i].enabled=!block.enabled)}/>
                  <Order<HomeBlock> label={label} index={i} count={data.blocks.length} update={fn=>edit(d=>fn(d.blocks))}/>
                </div>
                {expanded && <>
                  <Fields block={block} articles={articles} change={patch=>edit(d=>Object.assign(d.blocks[i],patch))}/>
                  {data.blocks.length<24 && <button className="copy-block" onClick={()=>add(block)}><Icon name="copy" size={15}/>复制模块</button>}
                </>}
              </section>;
            })}
            {data.blocks.length<24 ? <div className="row tools">
              <label className="field"><select aria-label="模块类型" value={type} onChange={e=>choose(e.target.value)}>
                {(Object.keys(blockDefaults) as BlockType[]).map(key=>key!=="block" && <option key={key} value={key}>{names[key]}</option>)}
                {blocks.map(p=><option key={p.id} value={"block:"+p.id}>{p.label}</option>)}
              </select></label>
              <Add label="添加模块" click={()=>add()}/>
            </div> : <p>已达到 24 个模块上限。</p>}
          </fieldset>
          <div className="row footnote">
            <button disabled={pending} onClick={()=>{
              if (confirm("用默认四屏替换当前编辑内容？发布后才会影响读者。")) edit(d=>d.blocks=structuredClone(initialHome.blocks));
            }}>恢复默认四屏</button>
            {(dirty || changed) && <button disabled={pending} onClick={()=>write("restore")}><Icon name="reset"/>恢复线上版</button>}
          </div>
        </div>
        <Proof plugins={plugins} draft={theme} live={theme} preview={preview} selected={open}/>
      </div>
    </main>
  </div>;
}
