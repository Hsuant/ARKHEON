"use client";

import { useDeferredValue } from "react";
import type { Plugins } from "../../../contracts/plugins";
import type { Options } from "../../../models/appearance";
import type { ThemeConfig } from "../../../models/theme";
import type { Edition } from "../../../contracts/documents";
import { useEditor } from "../shared/useEditor";
import EditorActions, { useEditorKeys } from "../shared/EditorActions";
import Icon from "../shared/Icon";
import Rail from "../shared/Rail";
import Proof from "../preview/Proof";
import ThemeFields from "./ThemeFields";
import "./theme.css";

export default function ThemeStudio({initial,remote,plugins,catalog,palettes}:{
  plugins:Plugins;initial:Edition<ThemeConfig>;remote:boolean;catalog:Options;palettes:ThemeConfig["colors"];
}) {
  const {data,edit,dirty,changed,snapshot,error,pending,write} = useEditor("theme",initial);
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
          <fieldset disabled={pending}><ThemeFields catalog={catalog} palettes={palettes} data={data} edit={edit}/></fieldset>
          {(dirty || changed) && <button disabled={pending} onClick={()=>write("restore")}><Icon name="reset"/>恢复线上版</button>}
        </div>
        <Proof plugins={plugins} draft={preview} live={snapshot.published}/>
      </div>
    </main>}
  </div>;
}
