import { useEffect, useRef, useState } from "react";
import { pageSize, privateUrl, type MediaPage, type MediaItem } from "../../../models/media";
import { message, sizeLabel } from "../shared/format";
import { listMedia, updateCategory, updateImages, uploadImage } from "../../../api/media";
import MediaDetails from "./MediaDetails";
import Icon from "../shared/Icon";
import "./media.css";

const empty:MediaPage = {total:0,bytes:0,count:0,page:1,categories:[],items:[]};

export default function MediaBrowser({initial,choose,close}:{
  initial?:MediaPage;choose?:(item:MediaItem)=>void;close?:()=>void;
}) {
  const [results,setResults] = useState(initial ?? empty);
  const [q,search] = useState("");
  const [usage,filter] = useState("");
  const [category,group] = useState("");
  const [newCategory,setNewCategory] = useState<string>();
  const [page,jump] = useState(1);
  const [tick,reload] = useState(0);
  const [selected,select] = useState<string[]>([]);
  const [target,move] = useState("");
  const [active,inspect] = useState<MediaItem>();
  const [dragging,drag] = useState(false);
  const [busy,lock] = useState(false);
  const [loading,load] = useState(!initial);
  const [notice,tell] = useState("");
  const [error,fail] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const {total,bytes,count,items,categories} = results;
  const pages = Math.ceil(count/pageSize);
  const protectedCount = items.filter(i=>selected.includes(i.id) && i.refs.length).length;

  useEffect(()=>{
    if (initial && !tick && !q && !usage && !category && page===1) {
      setResults(initial);
      load(false);
      return;
    }
    const controller = new AbortController();
    load(true);
    const timer = setTimeout(async()=>{
      try {
        const params = new URLSearchParams({q,category,usage,page:String(page)});
        const response = await listMedia(params,controller.signal);
        if (!controller.signal.aborted) setResults(response);
      } catch (err) {
        if (!controller.signal.aborted) fail(message(err));
      } finally { if (!controller.signal.aborted) load(false); }
    },q ? 180 : 0);
    return ()=>{controller.abort();clearTimeout(timer);};
  },[initial,q,category,usage,page,tick]);

  function resetSelection() { select([]); move(""); tell(""); fail(""); }
  function refresh(info:string,nextCategory="") {
    resetSelection();
    tell(info);
    group(nextCategory); search(""); filter(""); jump(1);
    reload(n=>n+1);
  }

  async function editCategory(remove:boolean) {
    const name = remove ? category : newCategory?.trim();
    if (!name || busy || (remove && !confirm("删除空分类「"+name+"」？"))) return;
    lock(true);
    fail("");
    try {
      await updateCategory(name,remove);
      setNewCategory(undefined);
      refresh(remove ? "已删除空分类" : "已创建「"+name+"」，现在上传的图片会放入此分类。",remove ? "" : name);
    } catch (err) { fail(message(err)); }
    finally { lock(false); }
  }

  async function upload(files:File[]) {
    if (busy || !files.length) return;
    lock(true);
    resetSelection();
    const errors:string[] = [];
    let added=0,duplicates=0;
    for (const file of files) {
      tell("正在优化 "+(added+duplicates+errors.length+1)+" / "+files.length+"　"+file.name);
      try {
        const result = await uploadImage(file,category);
        if (result.duplicate) duplicates++; else added++;
      } catch (err) { errors.push(file.name+" · "+message(err)); }
    }
    refresh("新增 "+added+" 张"+(duplicates ? "，已跳过 "+duplicates+" 张重复图片" : ""),category);
    fail(errors.join("　"));
    lock(false);
  }

  async function batch(remove:boolean) {
    if (remove && !confirm("永久删除选中的 "+selected.length+" 张图片？")) return;
    lock(true);
    fail("");
    try {
      await updateImages(selected,remove ? undefined : {category:target});
      refresh("已"+(remove ? "删除" : "移动")+" "+selected.length+" 张图片");
    } catch (err) { fail(message(err)); }
    finally { lock(false); }
  }

  return <div className={"media-zone"+(dragging ? " dropping":"")} onDragOver={e=>{
    if (e.dataTransfer.types.includes("Files")) { e.preventDefault(); drag(true); }
  }} onDragLeave={e=>{if (!(e.relatedTarget instanceof Node) || !e.currentTarget.contains(e.relatedTarget)) drag(false);}}
    onDrop={e=>{e.preventDefault();drag(false);void upload(Array.from(e.dataTransfer.files));}}>
    <header className="media-bar">
      {choose ? <h2>选择图片</h2> : <div className="location">编辑室 <span>/</span> 媒体资源</div>}
      <input type="file" aria-label="上传图片" accept="image/jpeg,image/png,image/webp" multiple hidden ref={input}
        onChange={e=>{void upload(Array.from(e.target.files ?? []));e.target.value="";}}/>
      <button className="action primary" disabled={busy} onClick={()=>input.current?.click()}>
        <Icon name="upload"/>上传图片</button>
      {close && <button aria-label="关闭选图" onClick={close} disabled={busy}><Icon name="close"/></button>}
    </header>
    <div className="media-body">
      {!choose && <div className="media-heading"><h1>媒体资源 <i>{total}</i></h1>
        <span>图片用量　{sizeLabel(bytes)}</span></div>}
      <div className="media-filters">
        <label><Icon name="search" size={17}/><input type="search" aria-label="搜索图片" placeholder="搜索图片名称、分类或说明"
          value={q} disabled={busy} onChange={e=>{search(e.target.value);resetSelection();jump(1);}}/></label>
        <select aria-label="筛选图片分类" value={category} disabled={busy} onChange={e=>{group(e.target.value);resetSelection();jump(1);}}>
          <option value="">全部分类</option>
          {categories.map(c=><option key={c}>{c}</option>)}
        </select>
        <select aria-label="筛选引用状态" value={usage} disabled={busy} onChange={e=>{filter(e.target.value);resetSelection();jump(1);}}>
          <option value="">全部状态</option><option value="public">线上使用</option>
          <option value="draft">仅草稿</option><option value="unused">未引用</option>
        </select>
        {!choose && <button className="action" disabled={busy} aria-expanded={newCategory!==undefined}
          onClick={()=>{setNewCategory(newCategory===undefined ? "" : undefined);fail("");tell("");}}>新建分类</button>}
      </div>
      {newCategory!==undefined && <form className="media-batch media-category" onSubmit={e=>{e.preventDefault();void editCategory(false);}}>
        <input type="text" aria-label="新分类名称" placeholder="分类名称，最多 40 字" autoFocus maxLength={40}
          value={newCategory} disabled={busy} onChange={e=>setNewCategory(e.target.value)}/>
        <button disabled={busy || !newCategory.trim()}>创建并选中</button>
        <button type="button" disabled={busy} onClick={()=>{setNewCategory(undefined);fail("");}}>取消</button>
      </form>}
      {!choose && !loading && category && category!=="未分类" && !q && !usage && !count &&
        <div className="media-batch"><span>此分类还没有图片</span>
          <button className="media-remove" disabled={busy} onClick={()=>editCategory(true)}>删除空分类</button>
        </div>}
      <datalist id="media-groups">{categories.map(c=><option key={c} value={c}/>)}</datalist>
      {!choose && !!items.length && <div className="media-batch">
        <label><input type="checkbox" disabled={busy || loading} checked={items.length===selected.length}
          onChange={e=>{resetSelection();select(e.target.checked ? items.map(i=>i.id) : []);}}/>全选本页</label>
        {selected.length ? <>
          <span>已选 {selected.length} 张{protectedCount ? "，"+protectedCount+" 张受保护" : ""}</span>
          <input type="text" list="media-groups" aria-label="目标分类" placeholder="选择或新建分类" maxLength={40}
            value={target} onChange={e=>move(e.target.value)}/>
          <button disabled={!target.trim() || busy} onClick={()=>batch(false)}>移动分类</button>
          <button className="media-remove" disabled={!!protectedCount || busy} onClick={()=>batch(true)}>批量删除</button>
        </> : <span>共 {count} 张　·　支持拖入多张图片，自动压缩和去重</span>}
      </div>}
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {loading && !items.length ? <p>正在读取图片…</p> : !items.length ?
        total && (q || usage) ? <p className="media-missing">没有匹配的图片，请调整搜索条件。</p> :
        <button className="media-drop" disabled={busy} onClick={()=>input.current?.click()}>
          <img src="/cover.webp" alt=""/><strong>拖入图片，或点击上传</strong>
          <span>支持 JPG、PNG 和静态 WebP，每张不超过 12 MB</span>
        </button> :
        <div className="media-grid" aria-busy={loading}>{items.map(item=>{
          const checked = selected.includes(item.id);
          const state = item.refs.some(r=>r.version==="published") ? "线上使用" : item.refs.length ? "仅草稿" : "未引用";
          return <div className="media-tile" key={item.id} data-selected={checked}>
            <button disabled={busy || loading} onClick={()=>choose ? choose(item) : inspect(item)}
              aria-label={(choose ? "选择 " : "预览 ")+item.name}>
              <span className="media-frame"><img src={privateUrl(item.id,true)} alt={item.alt} loading="lazy"/>
                <small data-live={state==="线上使用"}>{state}</small></span>
              <strong>{item.name}</strong>
              <span className="media-label"><span>{item.category}</span>{item.width} × {item.height}　{sizeLabel(item.size)}</span>
            </button>
            {!choose && <input type="checkbox" aria-label={"选中 "+item.name} disabled={busy || loading} checked={checked}
              onChange={()=>select(checked ? selected.filter(i=>i!==item.id) : [...selected,item.id])}/>}
          </div>;
        })}</div>}
      {pages>1 && <div className="media-pages">
        <button disabled={results.page===1 || busy} onClick={()=>{resetSelection();jump(results.page-1);}}>上一页</button>
        {results.page} / {pages}
        <button disabled={results.page===pages || busy} onClick={()=>{resetSelection();jump(results.page+1);}}>下一页</button>
      </div>}
    </div>
    {active && <MediaDetails item={active} close={()=>inspect(undefined)} refresh={refresh}/>}
  </div>;
}
