"use client";

import { useEffect, useState } from "react";
import { changeExtension, communityOffers } from "../../../api/editor";
import { newer, type Extension, type Offer, type RepositoryState } from "../../../contracts/community";
import Rail from "../shared/Rail";
import Icon from "../shared/Icon";
import "./community.css";

const key=(entry:Extension)=>entry.kind+"/"+entry.id;
const labels={install:"安装",update:"更新",remove:"卸载"};

export default function Community({initial}:{initial:RepositoryState}) {
  const [state,setState]=useState(initial);
  const [offers,setOffers]=useState<Offer[]>([]);
  const [pending,setPending]=useState(false);
  const [error,warn]=useState("");
  const [notice,notify]=useState<{message:string;href:string}>();
  const [query,search]=useState("");
  const [filter,select]=useState("全部");
  async function refresh() {
    setPending(true);
    warn("");
    try {
      const result=await communityOffers();
      setOffers(result.offers);
      setState(result.state);
    } catch (err) {
      setOffers([]);
      warn(err instanceof Error ? err.message : "读取仓库失败。");
    } finally { setPending(false); }
  }
  useEffect(()=>{if (initial.host) void refresh();},[initial.host]);

  async function change(action:keyof typeof labels,entry:Extension,offer?:Offer) {
    const theme=entry.kind==="theme";
    const target=theme ? "主题管理" : "插件管理";
    const detail=action==="update" && theme ? "将覆盖此主题的外观设置并保留站点标志。" :
      action==="remove" && !theme ? "发布后隐藏各页面的对应实例，保留已填写的内容。" : "";
    if (!confirm(labels[action]+"「"+entry.name+"」？"+detail+"修改写入"+target+"草稿，发布后生效。")) return;
    setPending(true);
    warn("");
    notify(undefined);
    try {
      const revision=theme ? state.themeRevision : state.pluginRevision;
      const next=await changeExtension(action,entry,revision,offer?.sha256);
      setState(next);
      const href=theme ? "/admin/themes" : "/admin/plugins"+(action==="remove" ? "" : "?id="+entry.id);
      notify({message:"「"+entry.name+"」已"+labels[action]+"，请到"+target+"核对并发布草稿。",href});
    } catch (err) { warn(err instanceof Error ? err.message : "保存失败，请刷新后重试。"); }
    finally { setPending(false); }
  }

  const installed=new Map(state.installed.map(entry=>[key(entry),entry]));
  const available=new Map(offers.map(entry=>[key(entry),entry]));
  const entries=[...offers,...state.installed.filter(entry=>!available.has(key(entry)))];
  const rows=entries.filter(entry=>{
    const local=installed.get(key(entry));
    if (filter==="已安装" && !local) return false;
    if (filter==="可更新" && (!local || !newer(entry.version,local.version))) return false;
    if (filter==="主题" && entry.kind!=="theme" || filter==="页面模块" && entry.kind!=="block") return false;
    const offer=available.get(key(entry));
    return [entry.name,entry.id,offer?.publisher,offer?.description].join(" ").toLowerCase().includes(query.trim().toLowerCase());
  });
  return <div className="studio workspace community">
    <Rail page="community" pending={pending}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 社区仓库</div>
        <button disabled={pending || !state.host} className="action" onClick={refresh}><Icon name="reset"/>刷新仓库</button>
      </header>
      <div className="repository">
        <h1>社区仓库</h1>
        {state.host ? <p>{state.host}　·　草稿中已安装 {installed.size} 个扩展</p> :
          <p>请在后端配置 ARKHEON_COMMUNITY_URL 并重启 API，即可浏览远程仓库。</p>}
        <div className="repo-tools">
          <div>{["全部","主题","页面模块","已安装","可更新"].map(tab=>
            <button key={tab} aria-pressed={filter===tab} onClick={()=>select(tab)}>{tab}</button>)}</div>
          <label><Icon name="search"/><input aria-label="搜索扩展" placeholder="搜索名称或发布者" value={query} onChange={e=>search(e.target.value)}/></label>
        </div>
        {error && <p role="alert">{error}</p>}
        {notice && <p className="repo-notice" role="status">{notice.message} <a href={notice.href}>查看草稿 <Icon name="right" size={14}/></a></p>}
        {pending && <p role="status">正在处理…</p>}
        {!pending && !rows.length && <p>暂无符合条件的扩展。</p>}
        {rows.map(entry=>{
          const id=key(entry),local=installed.get(id),offer=available.get(id);
          const theme=entry.kind==="theme";
          const blocked=theme ? state.externalTheme || ["journal","minimal"].includes(entry.id) : state.reserved.includes(entry.id);
          const update=offer && local && newer(offer.version,local.version);
          const href=theme ? "/admin/themes" : "/admin/plugins?id="+entry.id;
          return <article key={id} className="repo-entry">
            <Icon name={theme ? "themes" : "blocks"} size={28}/>
            <div>
              <h2>{entry.name} <small>{theme ? "主题" : "页面模块"}</small></h2>
              <p>{offer?.description ?? "本地已安装，当前仓库列表中没有此扩展。"}</p>
              <small>{offer?.publisher && offer.publisher+" · "}{entry.id} · v{local?.version ?? entry.version}
                {update && " → v"+entry.version}</small>
            </div>
            <div className="repo-actions">
              {blocked ? <span>{theme && state.externalTheme ? "外部托管" : "标识已占用"}</span> : <>
                {local && <a href={href}>管理</a>}
                {local && <button disabled={pending} onClick={()=>change("remove",local)}>卸载</button>}
                {offer && (!local || update) && <button disabled={pending} className="action primary"
                  onClick={()=>change(local ? "update" : "install",entry,offer)}>{local ? "更新" : "安装"}</button>}
              </>}
            </div>
          </article>;
        })}
      </div>
    </main>
  </div>;
}
