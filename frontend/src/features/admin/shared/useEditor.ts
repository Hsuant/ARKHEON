import { useMemo, useState } from "react";
import { ApiError } from "../../../api/response";
import { save } from "../../../api/editor";
import type { Documents, DocumentName, Edition } from "../../../contracts/documents";

export function useEditor<K extends DocumentName,T extends Documents[K]=Documents[K]>(name:K,initial:Edition<T>) {
  const [snapshot,setSnapshot] = useState(initial);
  const [data,setData] = useState(initial.draft);
  const [error,setError] = useState("");
  const [pending,setPending] = useState(false);
  const json = useMemo(()=>JSON.stringify(data),[data]);
  const draft = useMemo(()=>JSON.stringify(snapshot.draft),[snapshot.draft]);
  const published = useMemo(()=>JSON.stringify(snapshot.published),[snapshot.published]);
  const dirty = json!==draft;
  const changed = json!==published;

  function edit(update:(draft:T)=>void) {
    const next = structuredClone(data);
    update(next);
    setData(next);
    setError("");
  }

  async function write(action:"draft"|"publish"|"restore") {
    const label = {reading:"文章模板",home:"首页模块",about:"个人资料和全部板块",theme:"站点主题",plugins:"整套插件配置",footer:"全站页脚",settings:"站点设置"}[name];
    if (action==="publish" && !confirm("将当前"+label+"发布到博客？")) return;
    if (action==="restore" && !confirm("用线上版本覆盖"+label+"的草稿和未保存修改？")) return;
    const value = action==="restore" ? snapshot.published : data;
    const publish = action==="publish";
    setPending(true);
    setError("");
    try {
      const result = await save(name,snapshot.revision,value,publish);
      setSnapshot({...snapshot,...result,draft:value,
        ...(publish ? {published:value,publishedAt:result.savedAt} : {})});
      setData(value);
      return true;
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "保存失败，请检查网络或内容大小后重试。");
    } finally {
      setPending(false);
    }
  }
  return {data,edit,write,dirty,changed,error,pending,snapshot};
}
