"use client";

import { useRef, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { mediaUrl, previewUrl, type MediaItem } from "../../../models/media";
import { validImage } from "../../../contracts/links";
import { message } from "../shared/format";
import { uploadImage } from "../../../api/media";
import Icon from "../shared/Icon";
import "./picker.css";

const MediaBrowser = dynamic(()=>import("./MediaBrowser"),{loading:()=> <p>正在打开媒体库…</p>});

export function MediaPicker({children,choose,disabled}:{children:ReactNode;choose:(item:MediaItem)=>void;disabled?:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [opened,open] = useState(false);
  const close = ()=>dialog.current?.close();
  return <>
    <button className="pick-media" disabled={disabled} onClick={()=>{open(true);dialog.current?.showModal();}}>
      {children}
    </button>
    <dialog className="media-picker" aria-label="选择图片" ref={dialog} onClose={()=>open(false)}>
      {opened && <MediaBrowser choose={item=>{close();choose(item);}} close={close}/>}
    </dialog>
  </>;
}

export function ImageField({label,value,change,setBusy}:{
  label:"封面"|"头像";value:string;change:(url:string)=>void;setBusy?:(busy:boolean)=>void;
}) {
  const [pending,setPending] = useState(false);
  const [error,setError] = useState("");
  const avatar = label==="头像";
  const legacy = value.startsWith("data:image/webp;");
  async function upload(file:File) {
    setPending(true);
    setBusy?.(true);
    setError("");
    try {
      const result = await uploadImage(file,avatar ? "头像" : "文章封面");
      change(mediaUrl(result.id));
    } catch (err) { setError(message(err)); }
    finally { setPending(false);setBusy?.(false); }
  }
  return <div className="image-field" data-avatar={avatar}>
    <div className="image-options">
      <span>{avatar ? "个人头像" : "封面图片"}</span>
      <MediaPicker disabled={pending} choose={item=>{setError("");change(mediaUrl(item.id));}}>
        <Icon name="media" size={16}/>媒体库
      </MediaPicker>
      <label>{pending ? "处理中…" : "上传"+label}
        <input type="file" aria-label={"上传"+label} disabled={pending} accept="image/jpeg,image/png,image/webp"
          onChange={e=>{const file=e.target.files?.[0];if (file) void upload(file);e.target.value="";}}/>
      </label>
    </div>
    {error && <p role="alert">{error}</p>}
    <div className="image-selection">
      {(legacy || validImage(value)) && <img src={previewUrl(value,true)} alt={label+"预览"}/>}
      {!legacy && <input type="text" disabled={pending} aria-label={avatar ? "头像地址" : "封面图片地址"}
        value={value} placeholder="也可填写站内路径或图片网址" onChange={e=>change(e.target.value)}/>}
      {value && <button disabled={pending} aria-label={"移除"+label} title={"移除"+label} onClick={()=>change("")}>
        <Icon name="trash" size={16}/></button>}
    </div>
  </div>;
}
