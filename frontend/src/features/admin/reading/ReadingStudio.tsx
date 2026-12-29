"use client";

import type { ReadingConfig } from "../../../contracts/reading";
import type { Edition } from "../../../contracts/documents";
import type { Plugins } from "../../../contracts/plugins";
import type { ThemeConfig } from "../../../models/theme";
import { useEditor } from "../shared/useEditor";
import EditorActions, { useEditorKeys } from "../shared/EditorActions";
import Rail from "../shared/Rail";
import Proof from "../preview/Proof";
import ReadingFields from "./ReadingFields";
import "../themes/theme.css";

export default function ReadingStudio({initial,theme,plugins}:{
  initial:Edition<ReadingConfig>;theme:ThemeConfig;plugins:Plugins;
}) {
  const {data,edit,dirty,changed,snapshot,error,pending,write} = useEditor("reading",initial);
  useEditorKeys(dirty,()=>{ if (dirty && !pending) void write("draft"); });
  return <div className="studio workspace theme-studio">
    <Rail page="reading" pending={pending} dirty={dirty}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 文章模板</div>
        <EditorActions dirty={dirty} changed={changed} pending={pending} write={write}/>
      </header>
      <div className="theme-workbench">
        <div className="theme-settings">
          <h1>文章模板</h1>
          <p>设置全站阅读样式。单篇文章可在「文章设置」中覆盖各项默认值。</p>
          {error && <p role="alert">{error}</p>}
          <fieldset disabled={pending}>
            <ReadingFields value={data} change={next=>edit(d=>Object.assign(d,next))}/>
          </fieldset>
          {theme.design==="minimal" ? <p>Minimal 固定使用简洁单栏，关闭 3D 与章节动效。阅读模板与动效设置会保留，切回 Journal 后生效。</p>
            : !theme.animated && <p>主题已关闭动态效果。</p>}
          {(dirty || changed) && <button disabled={pending} onClick={()=>write("restore")}>恢复线上版</button>}
        </div>
        <Proof plugins={plugins} draft={theme} live={theme} reading={{draft:data,live:snapshot.published}}/>
      </div>
    </main>
  </div>;
}
