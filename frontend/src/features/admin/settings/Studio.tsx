"use client";

import { useDeferredValue, useState } from "react";
import EditorActions, { useEditorKeys } from "../shared/EditorActions";
import Rail from "../shared/Rail";
import type { Documents, Edition } from "../../../contracts/documents";
import { useEditor } from "../shared/useEditor";
import { ProfileFields, Sections } from "./ProfileFields";
import FooterFields from "./FooterFields";
import Preview from "./Preview";
import Icon from "../shared/Icon";

const pages = {
  profile:{title:"个人资料",note:"编辑「关于我」页面的基本资料与自定义板块。"},
  footer:{title:"页脚配置",note:"设置全站底部的品牌、导航与版权信息。"},
};
type Page = keyof typeof pages;
type DocumentName = "about"|"footer";
type Props = {initial:Page|"blocks"} & {[K in DocumentName]:Edition<Documents[K]>} & {remote:Record<DocumentName,boolean>};

function time(timestamp:number) {
  return new Date(timestamp).toLocaleString("zh-CN",{
    timeZone:"Asia/Shanghai",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hour12:false,
  });
}

export default function Studio(props:Props) {
  const [page,select] = useState<Page>(props.initial==="blocks" ? "profile" : props.initial);
  const [blocks,showBlocks] = useState(props.initial==="blocks");
  const about = useEditor("about",props.about);
  const footer = useEditor("footer",props.footer);
  const previewAbout = useDeferredValue(about.data);
  const previewFooter = useDeferredValue(footer.data);
  const name = page==="footer" ? "footer":"about";
  const current = name==="footer" ? footer : about;
  const [uploading,setUploading] = useState(false);
  const {snapshot,dirty,changed,error,write} = current;
  const pending = current.pending || uploading;
  const unsaved = about.dirty || footer.dirty;
  const remote = props.remote[name];
  const date = changed ? snapshot.savedAt : snapshot.publishedAt;

  useEditorKeys(unsaved,()=>{ if (dirty && !pending && !remote) void write("draft"); });

  return <div className="studio workspace">
    <Rail page={page} select={select} pending={pending} aboutDirty={about.dirty} footerDirty={footer.dirty}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> {pages[page].title}</div>
        {!remote && <EditorActions dirty={dirty} changed={changed} pending={pending} write={write}
          status={uploading ? "上传中…" : undefined} detail={!dirty && date ? <time>{time(date)}</time> : null}>
          <Preview key={name} {...(name==="about" ? {about:previewAbout} : {footer:previewFooter})}/>
        </EditorActions>}
      </header>
      <div className="desk">
        <h1>{pages[page].title}</h1>
        <p>{pages[page].note}</p>
        {remote ? <p role="alert">当前模块由外部接口管理。移除 ARKHEON_{name.toUpperCase()}_URL 并重启后可使用内置编辑器。</p> :
        <>
          {error && <p role="alert">{error}</p>}
          {page==="profile" && <div className="profile-tabs">
            <button disabled={pending} aria-pressed={!blocks} onClick={()=>showBlocks(false)}>基本资料</button>
            <button disabled={pending} aria-pressed={blocks} onClick={()=>showBlocks(true)}>自定义板块</button>
          </div>}
          <fieldset disabled={pending}>
            {page==="footer" ? <FooterFields {...footer}/> : blocks ? <Sections {...about}/> : <ProfileFields {...about} setBusy={setUploading}/>}
          </fieldset>
          <div className="footnote">
            <span>{name==="about" ? "个人资料与板块一同保存和发布" : "页脚发布后全站生效"}</span>
            {(dirty || changed) && <button onClick={()=>write("restore")} disabled={pending}><Icon name="reset" size={15}/>恢复线上版</button>}
          </div>
        </>}
      </div>
    </main>
  </div>;
}
