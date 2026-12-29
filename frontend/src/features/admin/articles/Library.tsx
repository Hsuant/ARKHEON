"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import type { ReadingConfig } from "../../../contracts/reading";
import { countBackups } from "./backups";
import Pagination from "../../../shared/Pagination";
import { ApiError } from "../../../api/response";
import { listPosts, openPost } from "../../../api/editor";
import { createDraft, type Draft, type PostPage, type PostRow } from "../../../models/manuscript";
import Rail from "../shared/Rail";
import Icon from "../shared/Icon";
import { Plate } from "../../catalog/ArticleCard";
import "./library.css";

const Versions = dynamic(()=>import("./Versions"));
const Writer = dynamic(()=>import("./Writer"),{loading:()=> <p className="loading-post">正在打开稿件…</p>});
const states = ["全部","草稿","已发布","有修改"];
const status = (item:PostRow)=>!item.live ? 1 : item.changed ? 3 : 2;

export default function Library({initial,opened,reading}:{reading:ReadingConfig;initial:PostPage|null;opened?:Draft}) {
  const [list,setList] = useState(initial);
  const [page,setPage] = useState(1);
  const loaded = useRef(new URLSearchParams({q:"",category:"",state:"0",page:"1"}).toString());
  const [draft,setDraft] = useState<Draft|undefined>(opened);
  const [recover,recovering] = useState(false);
  const [count,setCount] = useState(0);
  useEffect(()=>{
    if (!initial || recover) return;
    let active = true;
    countBackups().then(n=>{ if (active) setCount(n); },()=>setCount(0));
    return ()=>{ active=false; };
  },[initial,recover,draft]);
  function restored(next:Draft) {
    loaded.current="";
    setDraft(next);
    recovering(false);
    history.replaceState(null,"","/admin/articles?id="+encodeURIComponent(next.data.id));
  }
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const [query,setQuery] = useState("");
  const [filter,setFilter] = useState(0);
  const [category,setCategory] = useState("");
  const rows = list?.items ?? [];
  useEffect(()=>{
    const params = new URLSearchParams({q:query,category,state:String(filter),page:String(page)});
    if (!initial || draft || loaded.current===params.toString()) return;
    const controller = new AbortController();
    const timer = setTimeout(async()=>{
      try {
        const {initial:next} = await listPosts(params,controller.signal);
        if (controller.signal.aborted) return;
        loaded.current = params.toString();
        setList(next);
        setError("");
        if (category && !next?.options.category.includes(category)) setCategory("");
      } catch (err) {
        if (!controller.signal.aborted) setError(err instanceof ApiError ? err.message : "读取失败，请重试。");
      }
    },query ? 220 : 0);
    return ()=>{ clearTimeout(timer); controller.abort(); };
  },[initial,draft,query,category,filter,page]);

  async function open(id:string) {
    setPending(true);
    setError("");
    try {
      const current = await openPost(id);
      if (current) setDraft(current);
      else setError("无法读取稿件，请刷新页面并重新登录。");
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "读取失败，请检查网络后重试。");
    } finally {
      setPending(false);
    }
  }

  if (draft && list) return <Writer reading={reading} key={draft.data.id+":"+draft.revision} initial={draft} restored={restored} backups={count} options={list.options} saved={()=>{loaded.current="";}}
    close={()=>{setDraft(undefined); history.replaceState(null,"","/admin/articles");}}/>;
  return <div className="studio workspace library">
    {recover && <Versions close={()=>recovering(false)} restored={restored}/>}
    <Rail page="articles" pending={pending} newPost={list ? ()=>setDraft(createDraft()) : undefined}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 文章管理</div>
        {!!count && <button className="action" onClick={()=>recovering(true)} disabled={pending}>本地恢复 ({count})</button>}
        <button className="action primary" disabled={pending || !list} onClick={()=>setDraft(createDraft())}>
          <Icon name="plus"/>新建文章</button>
      </header>
      <div className="shelf">
        <h1>文章管理 <i>{list?.counts[0] ?? 0}</i></h1>
        {!list ? <p role="alert">文章由外部接口管理。移除文章相关的外部接口配置并重启后，可使用本地文章库。</p> : <>
          <div className="shelf-tools">
            <div className="post-tabs">
              {states.map((name,i)=><button key={name} aria-pressed={i===filter} onClick={()=>{setPage(1);setFilter(i);}}>
                {name}<small>{list.counts[i]}</small>
              </button>)}
            </div>
            <label><Icon name="search" size={16}/><input type="search" aria-label="搜索文章" placeholder="标题、专题、标签或 ID"
              value={query} onChange={e=>{setPage(1);setQuery(e.target.value);}}/></label>
            <select aria-label="筛选分类" value={category} onChange={e=>{setPage(1);setCategory(e.target.value);}}>
              <option value="">全部分类</option>
              {list.options.category.map(c=><option key={c}>{c}</option>)}
            </select>
          </div>
          {error && <p role="alert">{error}</p>}
          {rows.map(row=><button key={row.id} className="post-row" disabled={pending} onClick={()=>open(row.id)}>
            {row.cover ? <img src={row.cover} loading="lazy" alt=""/> : <Plate id={row.id}/>}
            <span className="post-name"><strong>{row.title || "未命名文章"}</strong>
              <small>{[row.category,row.topic!==row.category && row.topic,row.tags].filter(Boolean).join("　/　") || "未分类"}</small>
              <small title={row.articleId}>ID　{row.articleId}</small>
            </span>
            <span className="post-status" data-state={status(row)}>{states[status(row)]}</span>
            <time>{row.date}</time>
            <Icon name="edit" size={17}/>
          </button>)}
          <Pagination page={list.page} pages={list.pages} change={n=>{setPage(n);window.scrollTo(0,0);}}/>
          {!rows.length && <p className="loading-post">没有匹配的文章</p>}
        </>}
      </div>
    </main>
  </div>;
}
