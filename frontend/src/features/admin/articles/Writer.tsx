import { useDeferredValue, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useManuscript } from "./useManuscript";
import EditorActions, { SaveState } from "../shared/EditorActions";
import CommandMenu from "../shared/CommandMenu";
import type { ReadingConfig } from "../../../contracts/reading";
import type { Draft, PostOptions } from "../../../models/manuscript";
import { parseMarkdown } from "../../../models/markdown";
import { articlePath } from "../../../shared/paths";
import Icon from "../shared/Icon";
import ArticleProof from "./ArticleProof";
import MarkdownEditor from "./MarkdownEditor";
import PostSettings from "./PostSettings";
import "./writer.css";

const Versions = dynamic(()=>import("./Versions"));

export default function Writer({initial,options,saved,close,restored,backups,reading}:{
  reading:ReadingConfig;
  restored:(draft:Draft)=>void;backups:number;
  initial:Draft;options:PostOptions;saved:()=>void;close:()=>void;
}) {
  const [view,setView] = useState<"edit"|"split"|"read">("split");
  const [history,viewHistory] = useState(false);
  const settings = useRef<HTMLDialogElement>(null);
  const {snapshot,data,unavailable,state,blocked,pending,busy,setBusy,change,write,
    error,failure,conflict,configure,compose} = useManuscript(initial,saved,showSettings);

  const deferred = useDeferredValue(data);
  const chapters = useMemo(()=>parseMarkdown(deferred.markdown),[deferred.markdown]);

  function showSettings() {
    configure(true);
    settings.current?.showModal();
  }

  function back() {
    if (!state.dirty || confirm("当前修改尚未同步，仍要返回文章列表？")) close();
  }

  return <main className="studio writer" data-view={view}
    onCompositionStart={()=>compose(true)} onCompositionEnd={()=>compose(false)}>
    {history && <Versions current={snapshot} close={()=>viewHistory(false)} restored={restored}/>}
    <header className="toolbar">
      <button className="back-list" disabled={blocked} onClick={back}><Icon name="right"/>文章列表</button>
      <EditorActions {...state} write={write}>
        <CommandMenu disabled={blocked} commands={[
          ...(snapshot.revision && !state.dirty ? [{label:"历史版本",icon:"articles" as const,run:()=>viewHistory(true)}] : []),
          {label:"文章设置",icon:"settings",run:showSettings},
          {label:"编辑正文",icon:"edit",run:()=>setView("edit")},
          {label:"预览文章",icon:"eye",run:()=>setView("read")},
          ...(state.dirty && !conflict ? [{label:"保存草稿",icon:"save" as const,run:()=>void write("draft")}] : []),
          {label:"返回文章列表",icon:"articles",run:back},
        ]}/>
        <button className="action" disabled={blocked} onClick={showSettings}><Icon name="settings"/>文章设置</button>
      </EditorActions>
    </header>
    {unavailable && <p role="alert">无法写入本地备份，请保持在线并确认草稿已保存。</p>}
    {!!backups && <p className="backup-note">此浏览器有 {backups} 份本地备份，可在文章列表中恢复。</p>}
    {error && <p role="alert">{error} {conflict ?
      <button disabled={blocked} onClick={()=>write("draft","copy")}>另存为新草稿</button> :
      failure!==undefined && <button disabled={blocked} onClick={()=>write("draft")}>重试保存草稿</button>}</p>}
    <div className="writer-title">
      <input aria-label="文章标题" value={data.title} placeholder="输入文章标题" disabled={pending || history} onChange={e=>change({title:e.target.value})}/>
      <div className="writer-meta">
        {!snapshot.revision && !snapshot.live ?
          <button disabled={blocked} onClick={showSettings}>首次保存前可设置网址</button> :
          <span>{data.category || "未分类"}　/　{data.topic || "未设置专题"}</span>}
        {!!snapshot.revision && <button aria-label="历史版本" title={state.dirty ? "请先保存当前修改" : "历史版本"}
          disabled={blocked || state.dirty} onClick={()=>viewHistory(true)}>历史</button>}
        {snapshot.live && <>
          <a href={articlePath(snapshot.articleId ?? snapshot.data.id)} target="_blank" rel="noopener">查看线上版<Icon name="link" size={14}/></a>
          <button disabled={blocked || conflict} onClick={()=>write("withdraw")}>撤回发布</button>
        </>}
        <SaveState {...state}/>
      </div>
    </div>
    <div className="view-strip">
      <span>Markdown</span>
      <div>
        <button aria-pressed={view==="edit"} onClick={()=>setView("edit")}>编辑</button>
        <button className="split-view" aria-pressed={view==="split"} onClick={()=>setView("split")}>分栏</button>
        <button aria-pressed={view==="read"} onClick={()=>setView("read")}>预览</button>
      </div>
      <span>实时预览</span>
    </div>
    <fieldset disabled={pending || history} className="writer-body">
      <MarkdownEditor value={data.markdown} change={markdown=>change({markdown})} chapters={chapters}/>
      <ArticleProof reading={reading} data={deferred} chapters={chapters}/>
    </fieldset>
    <dialog ref={settings} aria-label="文章设置" onClose={()=>configure(false)}>
      {error && <p role="alert">{error}</p>}
      <PostSettings reading={reading} data={data} articleId={snapshot.articleId} locked={!!snapshot.revision || blocked} options={options} busy={busy} setBusy={setBusy}
        change={change} close={()=>settings.current?.close()}/>
    </dialog>
  </main>;
}
