"use client";

import { useDeferredValue, useRef, useState } from "react";
import { importTheme } from "../../../api/editor";
import type { Plugins } from "../../../contracts/plugins";
import type { Options } from "../../../models/appearance";
import { baseDesign, selectedTheme, themeName, themePack, type ThemeConfig, type ThemeLibrary } from "../../../contracts/theme";
import type { ReadingConfig } from "../../../contracts/reading";
import type { Edition } from "../../../contracts/documents";
import { useEditor } from "../shared/useEditor";
import EditorActions, { useEditorKeys } from "../shared/EditorActions";
import Icon from "../shared/Icon";
import Rail from "../shared/Rail";
import Proof from "../preview/Proof";
import ThemeFields from "./ThemeFields";
import "./theme.css";

export default function ThemeStudio({initial,remote,plugins,catalog,palettes,reading}:{
  plugins:Plugins;initial:Edition<ThemeLibrary>;remote:boolean;catalog:Options;palettes:ThemeConfig["colors"];reading:ReadingConfig;
}) {
  const {data,edit,dirty,changed,snapshot,error,pending:saving,write} = useEditor("theme",initial);
  const fileInput=useRef<HTMLInputElement>(null);
  const [importing,setImporting]=useState(false);
  const [packError,warn]=useState("");
  const pending=saving || importing;
  const current=data.imports?.[data.active];
  async function install(file:File) {
    setImporting(true);
    warn("");
    try {
      if (file.size>65536) throw Error("主题包大小上限为 64 KB。");
      const {info,profile}=await importTheme(JSON.parse(await file.text()));
      const existing=data.imports?.[info.id];
      if (existing && !confirm("替换「"+existing.name+"」的外观配置并保留本站标志？")) return;
      if (!existing && Object.keys(data.imports ?? {}).length>=16) throw Error("最多安装 16 个导入主题。");
      edit(d=>{
        (d.imports??={})[info.id]=info;
        d.profiles[info.id]={...profile,logo:d.profiles[info.id]?.logo ?? ""};
        d.active=info.id;
      });
    } catch (err) {
      warn(err instanceof SyntaxError ? "主题包 JSON 格式错误。" : err instanceof Error ? err.message : "导入失败。");
    } finally {
      setImporting(false);
    }
  }
  function download() {
    const pack=themePack(data);
    const link=document.createElement("a");
    link.href=URL.createObjectURL(new Blob([JSON.stringify(pack,null,2)],{type:"application/json"}));
    link.download=pack.id+".json";
    link.click();
    setTimeout(()=>URL.revokeObjectURL(link.href),1000);
  }
  const preview = useDeferredValue(data);
  useEditorKeys(dirty,()=>{ if (dirty && !pending && !remote) void write("draft"); });
  return <div className="studio workspace theme-studio">
    <Rail page="themes" pending={pending} dirty={dirty}/>
    {remote ? <main className="desk"><h1>主题管理</h1>
      <p role="alert">当前外观由外部接口管理。移除 ARKHEON_APPEARANCE_URL 并重启后可使用内置主题编辑器。</p>
    </main> : <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 主题管理</div>
        <EditorActions dirty={dirty} changed={changed} pending={pending} write={write}/>
      </header>
      <div className="theme-workbench">
        <div className="theme-settings">
          {error && <p role="alert">{error}</p>}
          <fieldset disabled={pending}>
            <h1>主题管理</h1>
            <p>线上使用 {themeName(snapshot.published)}，发布后切换。每套主题独立保存外观设置。</p>
            <div className="theme-pack-actions">
              <input hidden type="file" ref={fileInput} accept=".json,application/json" onChange={e=>{
                const file=e.target.files?.[0];
                e.target.value="";
                if (file) void install(file);
              }}/>
              <button className="action" onClick={()=>fileInput.current?.click()}>{importing ? "正在校验…" : "导入主题包"}</button>
              <button className="action" onClick={download}>导出当前主题</button>
              {current && <button onClick={()=>{
                if (!confirm("移除「"+current.name+"」并切换至基础主题？")) return;
                edit(d=>{
                  delete d.imports![current.id];
                  delete d.profiles[current.id];
                  d.active=current.base;
                });
              }}>移除主题</button>}
            </div>
            {packError && <p role="alert">{packError}</p>}
            <div className="design-options">
              {Object.keys(data.profiles).map(id=><button key={id} aria-pressed={data.active===id}
                onClick={()=>edit(d=>{d.active=id;})}>
                <strong>{themeName(data,id)}{data.active===id && <Icon name="check" size={15}/>}</strong>
                <span>{baseDesign(data,id)==="journal" ? "分屏期刊 · 3D" : "静态单栏 · 极简"}
                  {data.imports?.[id] && " · v"+data.imports[id].version}</span>
              </button>)}
            </div>
            <ThemeFields key={data.active} catalog={catalog} palettes={palettes} data={selectedTheme(data)}
              edit={update=>edit(d=>update(d.profiles[d.active]))}/>
          </fieldset>
          {(dirty || changed) && <button disabled={pending} onClick={()=>write("restore")}><Icon name="reset"/>恢复线上版</button>}
        </div>
        <Proof plugins={plugins} draft={selectedTheme(preview)} live={selectedTheme(snapshot.published)} sample={reading}/>
      </div>
    </main>}
  </div>;
}
