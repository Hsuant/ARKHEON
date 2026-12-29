import { useEffect, useEffectEvent, useRef, useState } from "react";
import { useBackup } from "./useBackup";
import { ApiError } from "../../../api/response";
import { writePost } from "../../../api/editor";
import { createDraft, type Draft, type Manuscript, type PostAction } from "../../../models/manuscript";
import { useEditorKeys } from "../shared/EditorActions";

export function useManuscript(initial:Draft,saved:()=>void,showSettings:()=>void) {
  const [snapshot,setSnapshot] = useState(initial);
  const [data,setData] = useState(initial.data);
  const [saving,setSaving] = useState<"auto"|PostAction>();
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState("");
  const [failure,setFailure] = useState<number>();
  const [configuring,configure] = useState(false);
  const [composing,compose] = useState(false);
  const active = useRef(false);
  const mounted = useRef(false);
  useEffect(()=>{
    mounted.current=true;
    return ()=>{mounted.current=false;};
  },[]);
  const dirty = (Object.keys(data) as (keyof Manuscript)[]).some(k=>k==="presentation"
    ? JSON.stringify(data.presentation)!==JSON.stringify(snapshot.data.presentation) : data[k]!==snapshot.data[k]);
  const unavailable = useBackup(data,snapshot.revision,dirty);
  const blocked = !!saving || busy;
  const conflict = failure===409;
  const status = saving==="auto" ? "自动保存中…" : saving ? "正在保存" : conflict ? "版本冲突" :
    failure!==undefined ? "未保存" : dirty ? "等待保存" : !snapshot.revision ? "新稿" :
    snapshot.changed ? "草稿已保存" : "已发布";

  function change(patch:Partial<Manuscript>) {
    setData(d=>({...d,...patch}));
    if (!conflict && failure!==401) {
      setFailure(undefined);
      setError("");
    }
  }

  async function write(action:PostAction,mode?:"auto"|"copy") {
    const copy = mode==="copy";
    if (active.current || busy || (conflict && !copy)) return;
    if (copy && !confirm("将当前内容另存为一篇新草稿？原文章保持不变。")) return;
    if (action==="publish" && !data.topic.trim() && !data.category.trim()) {
      setError("发布前请在文章设置中填写分类或专题。");
      showSettings();
      return;
    }
    if (action==="publish" && !confirm("发布当前版本并展示在首页？")) return;
    if (action==="withdraw" && !confirm("从前台撤下文章，并将当前内容保存为草稿？")) return;
    active.current=true;
    setSaving(mode==="auto" ? "auto" : action);
    setError("");
    setFailure(undefined);
    const sent = copy ? {...data,id:createDraft().data.id} : data;
    try {
      if (new Blob([JSON.stringify(sent)]).size>900000)
        throw new ApiError(413,"稿件和封面合计超过 900 KB，请精简内容或使用图片地址。");
      const result = await writePost(sent,copy ? 0 : snapshot.revision,action);
      if (!mounted.current) return;
      // Acknowledgements move the baseline, never overwrite newer keystrokes.
      if (copy) setData(sent);
      setSnapshot({data:sent,...result.state,live:result.item.live});
      const url = "/admin/articles?id="+encodeURIComponent(sent.id);
      if (location.pathname+location.search!==url) history.replaceState(null,"",url);
      saved();
    } catch (err) {
      setFailure(copy ? 409 : err instanceof ApiError ? err.status : 0);
      setError(err instanceof ApiError ? err.message : "未能保存，请检查网络并重试。");
    } finally {
      active.current=false;
      setSaving(undefined);
    }
  }

  useEditorKeys(dirty || !!saving,()=>{ if (dirty && !blocked) void write("draft"); });
  const ready = dirty && !blocked && !composing && !configuring && failure===undefined;
  const autosave = useEffectEvent(()=>{ if (ready) void write("draft","auto"); });
  useEffect(()=>{
    if (!ready) return;
    const timer = window.setTimeout(autosave,1800);
    return ()=>window.clearTimeout(timer);
  },[data,ready]);

  useEffect(()=>{
    if (failure!==0) return;
    const resume = ()=>{setFailure(undefined);setError("");};
    window.addEventListener("online",resume);
    return ()=>window.removeEventListener("online",resume);
  },[failure]);

  const state = {dirty,changed:!snapshot.live || snapshot.changed,pending:blocked || conflict,status};
  return {snapshot,data,unavailable,state,blocked,pending:!!saving && saving!=="auto",busy,setBusy,change,write,
    error,failure,conflict,configure,compose};
}
