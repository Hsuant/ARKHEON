"use client";

import { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { changeNpm, save as saveDocument } from "../../../api/editor";
import { previewTheme, type ThemeConfig } from "../../../models/theme";
import type { Edition } from "../../../contracts/documents";
import { blockManifests, dependencyError, type Registry, type Manifest, type Plugins, type Installation } from "../../../contracts/plugins";
import { useEditor } from "../shared/useEditor";
import EditorActions, { useEditorKeys } from "../shared/EditorActions";
import Rail from "../shared/Rail";
import Icon from "../shared/Icon";
import { pageDefaults } from "../../../contracts/pages";
import Proof from "../preview/Proof";
import PluginList, { type Recommendation } from "./PluginList";
import PluginSettings from "./PluginSettings";
import "./plugins.css";

type Props = Registry & {previous?:Plugins;initial:Edition<Plugins>;theme:ThemeConfig;selected?:string;
  market?:Recommendation[];marketError?:string;
  npm?:{id:string;name:string;version:string}[];npmError?:string};

export default function PluginStudio({initial,theme,selected,packages:local,releases,previous,npm=[],npmError,market=[],marketError}:Props) {
  const router = useRouter();
  const [rollback,setRollback] = useState(previous);
  const {data,edit,dirty,changed,snapshot,error,pending:saving,write} = useEditor("plugins",initial);
  const [working,setWorking] = useState(false);
  const [spec,setSpec] = useState("");
  const [failure,setFailure] = useState("");
  const pending = saving || working;
  const packages=useMemo(()=>[...local,...blockManifests(data)],[local,data]);
  const [selection,select]=useState(selected ?? packages.find(p=>!data[p.id])?.id);
  const item=packages.find(p=>p.id===selection) ?? packages.find(p=>!data[p.id]) ?? packages[0];
  const [issue,warn] = useState("");
  const [fallback,setFallback] = useState(false);
  const inspector = useRef<HTMLDivElement>(null);
  const library = useRef<HTMLDivElement>(null);
  const live = snapshot.published;
  const current = data[item.id];
  const pkg = npm.find(p=>p.id===item.id);
  async function install(target:Manifest) {
    if (pending || dirty || data[target.id]) return;
    const next = {...data,[target.id]:{version:target.versions[0],enabled:true,amount:100,image:""}};
    const problem = dependencyError(next,packages);
    if (problem) { setFailure(problem); return; }
    setWorking(true);
    setFailure("");
    try {
      await saveDocument("plugins",snapshot.revision,next,false);
      location.replace("/admin/plugins?id="+encodeURIComponent(target.id));
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "安装失败，请刷新后重试。");
      setWorking(false);
    }
  }
  async function manage(action:"install"|"update"|"remove",name:string) {
    if (!name || pending || dirty) return;
    const prompt = action==="remove" ? "卸载 "+name+" 并立即移除线上配置？" :
      (action==="install" ? "将 "+name+" 加入草稿？" : "将 "+name+" 更新到最新版？已启用的插件会立即生效。")+
      "插件在预览和访客页面中运行，拥有本站脚本权限。请确认信任该包。";
    if (!confirm(prompt)) return;
    setWorking(true);
    setFailure("");
    try {
      const result = await changeNpm(action,name,snapshot.revision);
      location.replace("/admin/plugins"+(result.id ? "?id="+encodeURIComponent(result.id) : ""));
    } catch (err) {
      setFailure(err instanceof Error ? err.message : "操作失败，请刷新后重试。");
      setWorking(false);
    }
  }
  const preview = useMemo(()=>{
    const config = previewTheme(theme,data,packages);
    if (theme.design==="minimal") {
      config.design="journal";
      config.animated=true;
    }
    if ((item.kind==="scene" || item.kind==="motion") && data[item.id]?.enabled) {
      config.defaults[item.kind]=item.id;
      if (!config.enabled[item.kind].includes(item.id)) config.enabled[item.kind].push(item.id);
    }
    if (fallback) config.animated=false;
    return config;
  },[data,theme,item,fallback,packages]);
  const online = useMemo(()=>previewTheme(theme,live,packages),[theme,live,packages]);

  function choose(pkg:Manifest) {
    select(pkg.id);
    setFailure("");
    setFallback(false);
    warn("");
    if (matchMedia("(max-width:1000px)").matches) inspector.current?.scrollIntoView();
    else inspector.current?.scrollTo(0,0);
  }

  function change(value?:Installation) {
    const next = {...data};
    if (value) next[item.id]=value;
    else delete next[item.id];
    const problem = dependencyError(next,packages);
    warn(problem ?? "");
    if (problem) return;
    if (!value?.enabled || (current?.image && !value.image)) setFallback(false);
    if (value?.image && value.image!==current?.image) setFallback(true);
    edit(d=>{
      if (value) d[item.id]=value;
      else delete d[item.id];
    });
  }

  async function save(action:"draft"|"publish") {
    if (await write(action) && action==="publish") {
      setRollback(snapshot.published);
      if (live.comments?.enabled!==data.comments?.enabled) router.refresh();
    }
  }

  function revert() {
    if (!rollback || !confirm("用上一次发布的整套插件配置替换当前编辑内容？确认发布后才会应用至全站。")) return;
    const problem = dependencyError(rollback,packages);
    if (problem) { warn(problem); return; }
    warn("");
    setFallback(false);
    edit(d=>{
      for (const key of Object.keys(d)) delete d[key];
      Object.assign(d,rollback);
    });
  }

  useEditorKeys(dirty,()=>{ if (dirty && !pending) void write("draft"); });

  return <div className="studio workspace plugin-studio">
    <Rail page="plugins" pending={pending} dirty={dirty}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 插件管理</div>
        <EditorActions dirty={dirty} changed={changed} pending={pending} write={save} canPublish={changed}>
        {(dirty || changed) && <button title="恢复线上版" aria-label="恢复线上版" disabled={pending}
          onClick={()=>{warn("");setFallback(false);void write("restore");}}><Icon name="reset"/></button>}
        </EditorActions>
      </header>
      <div className="plugin-workbench">
        <div ref={library}><PluginList packages={packages} data={data} live={live} selected={item} choose={choose}
          openInstalled={!!selected && !!data[selected]} market={market} marketError={marketError} failure={failure || npmError}
          install={install} installPackage={name=>manage("install",name)} dirty={dirty} pending={pending}>
          <form className="plugin-npm" onSubmit={e=>{e.preventDefault();void manage("install",spec.trim());}}>
            <label htmlFor="npm-package">从 npm 安装</label>
            <div><input id="npm-package" placeholder="@scope/package 或 包名@版本" value={spec} maxLength={240}
              disabled={pending} onChange={e=>setSpec(e.target.value)} spellCheck={false}/>
              <button className="action primary" disabled={pending || dirty || !spec.trim()}>安装</button></div>
            <small>支持自包含的场景和转场插件。可填写完整版本号，省略时安装最新版。</small>
          </form>
        </PluginList></div>
        <div className="plugin-inspector" ref={inspector}>
          <button className="plugin-back" onClick={()=>library.current?.scrollIntoView()}>← 返回插件列表</button>
          {item.kind==="block" ? <Proof draft={theme} live={theme}
            plugins={{...data,[item.id]:{...data[item.id],enabled:true}}}
            content={{id:"new",live:null,draft:{...pageDefaults("new"),title:"模块预览",before:[
              {kind:"block",plugin:item.id,title:item.label,items:item.capabilities.includes("block.articles") ?
                [] : [{title:"ARKHEON",detail:"个人博客",href:"/"}]},
            ]}}}/> : item.kind!=="discussion" && <Proof draft={preview} live={online} plugins={data} livePlugins={live}/>}
          <fieldset disabled={pending} className="plugin-settings">
            {(issue || error) && <p role="alert">{issue || error}</p>}
            {pkg && <div className="plugin-line npm-controls"><span>{pkg.name}@{pkg.version}</span>
              <button disabled={dirty} onClick={()=>manage("update",pkg.name)}>更新包</button>
              <button disabled={dirty} className="remove-plugin" onClick={()=>manage("remove",pkg.name)}>卸载包</button>
            </div>}
            {failure && <p role="alert">{failure}</p>}
            <PluginSettings packages={packages} releases={releases} item={item} data={data} live={live} choose={choose} change={change}
              dirty={dirty} installPackage={()=>install(item)} fallback={fallback} toggleFallback={()=>setFallback(!fallback)}/>
            {theme.design==="minimal" && item.kind!=="discussion" && item.kind!=="block" && <p>此处使用 Journal 演示插件，线上 Minimal 不加载场景或转场。</p>}
            {item.kind==="block" ? <p>安装并发布后，在首页或页面管理中添加「{item.label}」，分别配置内容。</p> : item.kind==="discussion" ? <p>安装并发布后，文章目录和正文末尾将出现评论入口。读者无需注册，昵称未经身份验证。</p>
              : <p>{current?.enabled ? "预览优先演示所选插件，站点默认项与读者范围由主题管理设置。" : "当前插件未启用，预览显示可用的默认配置。"}</p>}
            {rollback && <button className="action" onClick={revert}>载入上次发布配置</button>}
            {item.kind==="block" ? <><a href="/admin/home">首页模块</a>　<a href="/admin/pages">页面管理</a></> : item.kind==="discussion" ? live.comments?.enabled && <a href="/admin/comments" target="_blank" rel="noopener">评论管理 <Icon name="link" size={14}/></a>
              : <a href="/admin/themes" target="_blank" rel="noopener">管理主题 <Icon name="link" size={14}/></a>}
          </fieldset>
        </div>
      </div>
    </main>
  </div>;
}
