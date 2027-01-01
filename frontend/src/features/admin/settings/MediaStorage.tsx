import { useEffect, useState } from "react";
import type { StorageInput, StorageState } from "../../../contracts/mediaStorage";
import { storageAction, storageProgress } from "../../../api/editor";
import { Field } from "../shared/Controls";
import { message } from "../shared/format";
import MediaKey from "./MediaKey";
import "./media-storage.css";

const names = {local:"本地存储",s3:"对象存储"};

function fields({target,directory,region,bucket,endpoint}:StorageState):StorageInput {
  return {target,directory,region,bucket,endpoint,accessKey:"",secretKey:""};
}

export default function MediaStorage({initial,onDirty}:{initial:StorageState;onDirty:(value:boolean)=>void}) {
  const [state,setState] = useState(initial);
  const [input,setInput] = useState(()=>fields(initial));
  const [busy,setBusy] = useState("");
  const [notice,tell] = useState("");
  const [error,fail] = useState("");
  const {counts,migration,target} = state;
  const remaining = counts.sqlite + (target==="local" ? counts.s3 : counts.local);
  const dirty = input.target!==target || (target==="local" ? input.directory!==state.directory :
    input.bucket!==state.bucket || input.region!==state.region || input.endpoint!==state.endpoint ||
    !!input.accessKey || !!input.secretKey);
  useEffect(()=>onDirty(dirty),[dirty,onDirty]);

  useEffect(()=>{
    if (!migration?.running) return;
    const controller = new AbortController();
    let timer:ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const next = await storageProgress(controller.signal);
        if (controller.signal.aborted) return;
        setState(next);
        fail("");
        if (!next.migration?.running) return;
      } catch (err) {
        if (controller.signal.aborted) return;
        fail(message(err));
      }
      timer=setTimeout(poll,1500);
    }
    timer=setTimeout(poll,600);
    return ()=>{controller.abort();clearTimeout(timer);};
  },[migration?.running]);

  function edit(change:Partial<StorageInput>) {
    tell(""); fail("");
    setInput({...input,...change});
  }

  async function run(action:"test"|"save"|"migrate") {
    if (action==="migrate" && !confirm("将 "+remaining+" 张图片迁至"+names[target]+"？校验后将清空对应的 SQLite 图片数据，保留原目录或桶中的副本。请确认已备份。")) return;
    setBusy(action); fail(""); tell("");
    try {
      const next = await storageAction(action,state.revision,action==="migrate" ? undefined : input);
      setState(next);
      if (action==="test") tell("连接成功，已验证写入、读取和删除权限。");
      if (action==="save") {
        setInput(fields(next));
        tell("已保存。新上传的图片将使用"+names[next.target]+"。");
      }
    } catch (err) { fail(message(err)); }
    finally { setBusy(""); }
  }

  return <section className="storage-settings" aria-labelledby="storage-heading">
    <div className="row"><h3 id="storage-heading">图片存储</h3><span>当前使用{names[target]}</span></div>
    <p>单独保存后立即生效，只影响新上传的图片。已有图片可在下方迁移。</p>
    <fieldset className="fields" disabled={!!busy || migration?.running}>
      <div className="storage-target" role="group" aria-label="图片存储方式">
        {(["local","s3"] as const).map(key=><button key={key} aria-pressed={input.target===key}
          onClick={()=>edit({target:key})}>{names[key]}</button>)}
      </div>
      {input.target==="local" ?
        <Field label="服务器本地目录" value={input.directory} hint="留空使用站点数据目录下的 media 文件夹"
          change={directory=>edit({directory})}/> : <>
        <Field label="S3 兼容服务地址" value={input.endpoint} change={endpoint=>edit({endpoint})} hint="使用 AWS S3 时留空"/>
        <div className="pair">
          <Field label="存储桶名称" value={input.bucket} change={bucket=>edit({bucket})}/>
          <Field label="区域" value={input.region} change={region=>edit({region})} hint="us-east-1"/>
        </div>
        <div className="pair">
          <label className="field">访问密钥 ID<input autoComplete="off" value={input.accessKey}
            onChange={e=>edit({accessKey:e.target.value})}/></label>
          <label className="field">私密密钥<input type="password" autoComplete="new-password" value={input.secretKey}
            onChange={e=>edit({secretKey:e.target.value})}/></label>
        </div>
        <p>{state.hasCredentials ? "两项密钥留空可沿用已保存的密钥。" : "两项密钥留空时使用服务器凭据。"}更换服务地址时请重新填写。手填密钥会加密保存，请单独备份服务器主密钥。</p>
      </>}
      <div className="storage-actions">
        <button className="action" onClick={()=>run("test")}>{busy==="test" ? "测试中…" : "测试连接"}</button>
        <button className="action primary" disabled={!dirty} onClick={()=>run("save")}>{busy==="save" ? "验证并保存中…" : "保存存储设置"}</button>
      </div>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      <div className="storage-transfer">
        <div><strong>迁移已有图片</strong>
          <p>本地 {counts.local} 张　对象存储 {counts.s3} 张　SQLite {counts.sqlite} 张</p>
          <p>{dirty ? "请先保存存储设置。" : remaining ? "待迁移到"+names[target]+"的图片有 "+remaining+" 张。" : "没有待迁移的图片。"}</p>
        </div>
        <button className="action" disabled={dirty || !remaining} onClick={()=>run("migrate")}>一键迁移</button>
      </div>
      {migration && <div role={migration.error ? "alert" : "status"}>
        {migration.running && <progress value={migration.done} max={migration.total || 1}/>}
        {migration.error || (migration.running ? "正在迁移" : "迁移完成")}　{migration.done} / {migration.total} 张
      </div>}
      {state.hasCredentials ? <MediaKey/> : <div className="storage-key">
        <strong>主密钥备份与恢复</strong>
        <p>保存对象存储密钥后可下载加密备份。迁站时请先复制原站数据目录，包括 media-storage.json。</p>
      </div>}
    </fieldset>
  </section>;
}
