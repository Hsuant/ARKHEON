import { useEffect, useRef, useState } from "react";
import type { Draft, Manuscript, PostVersion } from "../../../models/manuscript";
import { createDraft } from "../../../models/manuscript";
import { ApiError } from "../../../api/response";
import { listHistory, readVersion, writePost } from "../../../api/editor";
import { listBackups, removeBackup, type Backup } from "./backups";
import Icon from "../shared/Icon";
import "./versions.css";

type Entry = PostVersion | Backup;

export default function Versions({current,close,restored}:{
  current?:Draft;close:()=>void;restored:(draft:Draft)=>void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [entries,setEntries] = useState<Entry[]>([]);
  const [selected,select] = useState<Entry>();
  const [preview,show] = useState<Manuscript>();
  const [writing,setWriting] = useState(false);
  const [pending,setPending] = useState(true);
  const [error,warn] = useState("");
  const title = current ? "历史版本" : "本地恢复";
  useEffect(()=>{
    dialog.current?.showModal();
    const read = current ? listHistory(current.data.id) : listBackups();
    read.then(setEntries,()=>warn("无法读取版本，请稍后重试。")).finally(()=>setPending(false));
  },[current]);

  async function inspect(entry:Entry) {
    setPending(true);
    warn("");
    try {
      show("data" in entry ? entry.data : await readVersion(current!.data.id,entry.revision));
      select(entry);
    } catch (err) {
      warn(err instanceof ApiError ? err.message : "读取失败。");
    } finally { setPending(false); }
  }

  async function restore(copy:boolean) {
    if (!preview || !selected || pending) return;
    if (!confirm(copy ? "将此版本另存为新草稿？" : "将此版本保存为当前草稿？线上文章保持不变。")) return;
    setWriting(true);
    setPending(true);
    const data = copy ? {...preview,id:createDraft().data.id} : preview;
    try {
      const result = await writePost(data,copy ? 0 : current?.revision ?? selected.revision,"draft");
      if ("key" in selected) await removeBackup(selected.key,selected.at).catch(()=>{});
      restored({data,...result.state,live:result.item.live});
    } catch (err) {
      warn(err instanceof ApiError && err.status===409 ? "当前稿件已更新，请另存为新草稿或重新打开文章。" :
        err instanceof ApiError ? err.message : "恢复失败，请重试。");
    } finally { setWriting(false); setPending(false); }
  }

  async function discard(entry:Backup) {
    if (!confirm("删除此设备上的这份备份？")) return;
    try {
      await removeBackup(entry.key,entry.at);
      setEntries(await listBackups());
      select(undefined);
      show(undefined);
    } catch { warn("删除失败，请重试。"); }
  }

  return <dialog className="versions" ref={dialog} aria-label={title}
    onCancel={e=>{if (writing) e.preventDefault();}} onClose={close}>
    <header><h2>{title}</h2><button disabled={writing} aria-label="关闭版本" onClick={close}><Icon name="close"/></button></header>
    <p>{current ? "保留最近 20 个旧版本，恢复只更新草稿。" : "仅保存在此浏览器，7 天后清理。其他标签页可能仍在编辑。"}</p>
    {error && <p role="alert">{error}</p>}
    {pending && <p role="status">处理中…</p>}
    {!pending && !entries.length && <p>暂无可恢复的版本</p>}
    {!preview ? entries.map(entry=>{
      const local = "key" in entry;
      const date = local ? entry.at : entry.savedAt;
      return <button className="version-item" disabled={pending} key={local ? entry.key : entry.revision} onClick={()=>inspect(entry)}>
        <strong>{(local ? entry.data.title : entry.title) || "未命名文章"}</strong>
        <small>{date ? new Date(date).toLocaleString("zh-CN") : "初始版本"} · {local ? entry.data.id :
          "v"+entry.revision+(entry.published ? " · 已发布" : " · 草稿")}</small>
      </button>;
    }) : <fieldset disabled={pending}>
      <h3>{preview.title || "未命名文章"}</h3>
      <pre>{preview.markdown}</pre>
      <footer>
        <button onClick={()=>{show(undefined);select(undefined);warn("");}}>返回</button>
        {selected && "key" in selected && <button onClick={()=>discard(selected)}>删除备份</button>}
        <button className="action" onClick={()=>restore(true)}>另存为新稿</button>
        <button className="action primary" onClick={()=>restore(false)}>恢复为草稿</button>
      </footer>
    </fieldset>}
  </dialog>;
}
