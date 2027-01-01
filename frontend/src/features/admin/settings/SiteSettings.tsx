"use client";

import type { ArticleIdMethod, Documents, Edition } from "../../../contracts/documents";
import { useState } from "react";
import type { StorageState } from "../../../contracts/mediaStorage";
import MediaStorage from "./MediaStorage";
import MediaKey from "./MediaKey";
import AccountSecurity from "./AccountSecurity";
import { Field } from "../shared/Controls";
import EditorActions, { useEditorKeys } from "../shared/EditorActions";
import Rail from "../shared/Rail";
import { useEditor } from "../shared/useEditor";

const methods = {uuid:"随机 UUID v4",sequence:"递增数字",sha256:"随机 SHA-256 摘要"};

export default function SiteSettings({initial,storage}:{initial:Edition<Documents["settings"]>;storage:StorageState|{needsKey:true}}) {
  const [storageDirty,setStorageDirty] = useState(false);
  const [recovered,setRecovered] = useState("");
  const {data,edit,write,dirty,changed,pending,error,snapshot} = useEditor("settings",initial);
  useEditorKeys(dirty || storageDirty,()=>{ if (dirty && !pending) void write("draft"); });
  return <div className="studio workspace">
    <Rail page="settings" dirty={dirty || storageDirty} pending={pending}/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 站点设置</div>
        <EditorActions dirty={dirty} changed={changed} pending={pending} write={write}/>
      </header>
      <div className="desk" style={{marginRight:0}}>
        <h1>站点设置</h1>
        <p>发布后，规范链接、分享信息、文章结构化数据和站点地图将统一使用此域名。请先确认新域名已能通过 HTTPS 访问博客。</p>
        {error && <p role="alert">{error}</p>}
        <fieldset disabled={pending} className="fields">
          <Field label="公开域名（不含协议、端口和路径）" value={data.domain}
            change={value=>edit(d=>d.domain=value.trim().toLowerCase())}/>
          <label className="field">文章 ID 生成方式
            <select value={data.idMethod ?? "uuid"} onChange={e=>edit(d=>d.idMethod=e.target.value as ArticleIdMethod)}>
              {Object.entries(methods).map(([key,label])=><option key={key} value={key}>{label}</option>)}
            </select>
          </label>
          <p>首次保存时分配 ID，公开地址为 /articles/文章ID。更改生成方式只影响新文章。</p>
        </fieldset>
        <div className="footnote">
          <span>当前线上地址　https://{snapshot.published.domain}<br/>文章 ID　{methods[snapshot.published.idMethod ?? "uuid"]}</span>
          {(dirty || changed) && <button disabled={pending} onClick={()=>write("restore")}>恢复线上版</button>}
        </div>
        <AccountSecurity blocked={dirty || storageDirty || pending}/>
        {recovered && <p role="status">{recovered}</p>}
        {"needsKey" in storage ? <section className="storage-settings">
          <h3>图片存储</h3>
          <p>无法解密本站的对象存储凭据。请用原站的主密钥备份恢复，或检查服务器主密钥路径。</p>
          <MediaKey onRecovery={setRecovered}/>
        </section> : <MediaStorage initial={storage} onDirty={setStorageDirty}/>}
      </div>
    </main>
  </div>;
}
