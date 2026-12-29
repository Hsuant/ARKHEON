import { useState } from "react";
import type { AboutContent, ProfileItem, ProfileSection } from "../../../contracts/profile";
import { Add, Field, Order, Toggle, type EditorProps } from "../shared/Controls";
import Icon from "../shared/Icon";
import { ImageField } from "../media/MediaPicker";

export function ProfileFields({data,edit,setBusy}:EditorProps<AboutContent> & {setBusy:(busy:boolean)=>void}) {
  return <div className="fields">
    <ImageField label="头像" value={data.avatar ?? ""} change={avatar=>edit(d=>d.avatar=avatar)} setBusy={setBusy}/>
    <Field label="姓名或署名" value={data.name} change={v=>edit(d=>d.name=v)}/>
    <Field label="身份或简介标题" value={data.headline} change={v=>edit(d=>d.headline=v)}/>
    <Field label="个人介绍" rows={6} value={data.intro} change={v=>edit(d=>d.intro=v)}/>
  </div>;
}

export function SectionFields({data,edit}:EditorProps<ProfileSection>) {
  return <div className="fields inner">
    <div className="pair">
      <Field label="板块标题" value={data.title} change={v=>edit(d=>d.title=v)}/>
      <Field label="副标题" value={data.subtitle} change={v=>edit(d=>d.subtitle=v)}/>
    </div>
    <Field label="正文" rows={3} value={data.text} change={v=>edit(d=>d.text=v)}/>
    {data.items?.map((item,j)=>{
      const set = (key:keyof ProfileItem)=>(v:string)=>edit(d=>d.items![j][key]=v);
      return <div className="nested" key={j}>
        <div className="row">条目 {j+1}<Order<ProfileItem> label={"条目 "+(item.title || j+1)}
          count={data.items!.length} index={j} update={fn=>edit(d=>fn(d.items!))}/></div>
        <div className="pair">
          <Field label="条目标题" value={item.title} change={set("title")}/>
          <Field label="时间" value={item.year} change={set("year")}/>
        </div>
        <Field label="说明" rows={2} value={item.detail} change={set("detail")}/>
        <Field label="链接" hint="/about 或 https://…" value={item.href} change={set("href")}/>
      </div>;
    })}
    <Add label="添加条目" click={()=>edit(d=>(d.items??=[]).push({title:""}))}/>
  </div>;
}

export function Sections({data,edit}:EditorProps<AboutContent>) {
  const [open,setOpen] = useState(-1);
  const {sections} = data;
  return <>
    <div className="row tools"><span>公开 {sections.filter(s=>s.visible!==false).length} / {sections.length}</span>
      <Add label="添加板块" click={()=>{
        edit(d=>d.sections.push({title:"",text:""}));
        setOpen(sections.length);
        requestAnimationFrame(()=>document.querySelector<HTMLInputElement>(".inner input")?.focus());
      }}/></div>
    {sections.map((section,i)=>{
      const update = (fn:(s:ProfileSection)=>void)=>edit(d=>fn(d.sections[i]));
      const title = section.title || "新板块";
      return <section className="block-editor" key={i}>
        <div className="row">
          <button className="summary" aria-expanded={open===i} onClick={()=>setOpen(open===i ? -1 : i)}>
            <Icon name={open===i ? "up":"down"}/><span>{title}<small>{section.subtitle}</small></span>
          </button>
          <Toggle label={"公开"+title} on={section.visible!==false} change={()=>update(s=>s.visible=s.visible===false)}/>
          <Order<ProfileSection> label={"板块 "+title} index={i} count={sections.length}
            update={fn=>edit(d=>fn(d.sections))} moved={to=>setOpen(open===i ? to : -1)}/>
        </div>
        {open===i && <SectionFields data={section} edit={update}/>}
      </section>;
    })}
  </>;
}
