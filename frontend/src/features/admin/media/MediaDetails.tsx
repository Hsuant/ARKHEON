import { useEffect, useRef, useState } from "react";
import { imageMarkdown, mediaUrl, privateUrl, type MediaItem } from "../../../models/media";
import { message, sizeLabel } from "../shared/format";
import { updateImages } from "../../../api/media";
import Icon from "../shared/Icon";
import { Field } from "../shared/Controls";

export default function MediaDetails({item,close,refresh}:{
  item:MediaItem;close:()=>void;refresh:(message:string)=>void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name,setName] = useState(item.name);
  const [alt,setAlt] = useState(item.alt);
  const [category,setCategory] = useState(item.category);
  const [notice,setNotice] = useState("");
  const [busy,setBusy] = useState(false);
  useEffect(()=>{dialog.current?.showModal();},[]);

  async function copy(value:string) {
    try {
      await navigator.clipboard.writeText(value);
      setNotice("已复制到剪贴板");
    } catch { setNotice(value); }
  }

  async function submit(remove:boolean) {
    if (remove && !confirm("永久删除这张图片？")) return;
    setBusy(true);
    try {
      await updateImages([item.id],remove ? undefined : {category,name,alt});
      refresh(remove ? "已删除图片" : "图片信息已保存");
      close();
    } catch (err) { setNotice(message(err)); }
    finally { setBusy(false); }
  }

  return <dialog ref={dialog} onClose={close} aria-label="图片详情" className="media-detail">
    <div className="media-inspector">
      <figure>
        <img src={privateUrl(item.id)} alt={item.alt || item.name}/>
        <figcaption>{item.width} × {item.height} px　 WebP
          <a href={privateUrl(item.id)} target="_blank" rel="noopener">查看大图 <Icon name="link" size={14}/></a>
        </figcaption>
      </figure>
      <div className="media-info">
        <header><h2>图片详情</h2><button aria-label="关闭详情" onClick={close}><Icon name="close"/></button></header>
        <div className="media-facts">
          <span>{new Date(item.createdAt).toLocaleDateString("zh-CN")}</span>
          <span>{sizeLabel(item.originalSize)} → {sizeLabel(item.size)}
            {item.originalSize>item.size && "　节省 "+Math.round(100*(1-item.size/item.originalSize))+"%"}</span>
        </div>
        <Field label="图片名称" value={name} change={setName}/>
        <label className="field">分类<input list="media-groups" value={category} maxLength={40} onChange={e=>setCategory(e.target.value)}/></label>
        <Field label="替代文字" value={alt} change={setAlt} hint="插入正文时用作图片说明"/>
        <div className="media-copy">
          <button onClick={()=>copy(mediaUrl(item.id))}><Icon name="copy" size={15}/>复制地址</button>
          <button onClick={()=>copy(imageMarkdown({...item,name,alt}))}>复制 Markdown</button>
        </div>
        <div className="media-refs">
          <strong>引用位置 · {item.refs.length}</strong>
          {!item.refs.length && <p>尚未引用，只有管理员可以查看。</p>}
          {item.refs.map((ref,i)=>{
            const live = ref.version==="published";
            const id = encodeURIComponent(ref.ownerId);
            const href = ref.owner==="plugin" ? "/admin/plugins?id="+id : ref.owner==="theme" ? (live ? "/" : "/admin/themes") : ref.owner==="profile" ? (live ? "/about" : "/admin?tab=profile") : ref.owner==="article" ?
              (live ? "/articles/"+id : "/admin/articles?id="+id) : undefined;
            return <a key={i} href={href} target="_blank" rel="noopener">
              <span>{ref.title}</span><small>{ref.slot} · {ref.version==="published" ? "线上" : "草稿"}</small>
              {href && <Icon name="link" size={14}/>}
            </a>;
          })}
          {!!item.refs.length && <p>先在对应内容中移除引用并更新发布，才能删除图片。</p>}
        </div>
        {notice && <p role="status">{notice}</p>}
        <footer>
          <button className="media-remove" disabled={busy || !!item.refs.length} onClick={()=>submit(true)}>删除图片</button>
          <button className="action primary" disabled={busy} onClick={()=>submit(false)}>保存信息</button>
        </footer>
      </div>
    </div>
  </dialog>;
}
