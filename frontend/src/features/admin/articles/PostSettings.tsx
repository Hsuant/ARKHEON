import type { ReadingConfig } from "../../../contracts/reading";
import ReadingFields from "../reading/ReadingFields";
import { tagList, type Manuscript, type PostOptions } from "../../../models/manuscript";
import { Field } from "../shared/Controls";
import Icon from "../shared/Icon";
import { ImageField } from "../media/MediaPicker";

type Props = {reading:ReadingConfig;data:Manuscript;options:PostOptions;locked:boolean;change:(patch:Partial<Manuscript>)=>void;
  articleId?:string;busy:boolean;setBusy:(value:boolean)=>void;close:()=>void};

export default function PostSettings({reading,data,articleId,options,locked,change,busy,setBusy,close}:Props) {
  const tags = tagList(data.tags);
  const suggestions = options.tags.filter(tag=>!tags.includes(tag)).slice(0,8);

  return <div className="settings-body">
    <div className="row"><h2>文章设置</h2><button title="关闭设置" onClick={close}><Icon name="close"/></button></div>
    <div className="fields">
      {!data.topic.trim() && !data.category.trim() && <small>发布时至少填写分类或专题中的一项，另一项将沿用相同名称。</small>}
      <div className="pair">
        {(["category","topic"] as const).map(key=><label className="field" key={key}>
          {key==="category" ? "分类" : "专题"}
          <input list={key} value={data[key]} placeholder="选择或输入" onChange={e=>change({[key]:e.target.value})}/>
          <datalist id={key}>{options[key].map(v=><option key={v} value={v}/>)}</datalist>
        </label>)}
      </div>
      <div>
        <Field label="标签" hint="多个标签用逗号分隔" value={data.tags} change={tags=>change({tags})}/>
        <div className="tag-options">
          {tags.map(tag=><button key={tag} onClick={()=>change({tags:tags.filter(t=>t!==tag).join(", ")})}>{tag}<Icon name="close" size={14}/></button>)}
          {suggestions.map(tag=><button key={tag} onClick={()=>change({tags:[...tags,tag].join(", ")})}>+ {tag}</button>)}
        </div>
      </div>
      <Field label="摘要" rows={3} value={data.summary} hint="留空时自动截取正文开头" change={summary=>change({summary})}/>
      <div className="pair">
        <Field label="作者" value={data.author} change={author=>change({author})}/>
        <label className="field">文章日期<input type="date" value={data.date} onChange={e=>change({date:e.target.value})}/></label>
      </div>
      <label className="field">文章 ID<input readOnly value={articleId ?? "首次保存时自动生成"}/></label>
      {articleId && <small>公开地址　/articles/{articleId}</small>}
      <label className="field">旧版网址标识<input value={data.id} disabled={locked} onChange={e=>change({id:e.target.value})}/>
        <small>旧链接自动跳转到 ID 地址。{locked ? "标识已固定" : "首次保存（含自动保存）后固定"}</small></label>
      <ImageField label="封面" value={data.cover} change={cover=>change({cover})} setBusy={setBusy}/>
      <details className="reading-options">
        <summary>页面设置 · {data.presentation ? "已自定义" : "继承全站"}</summary>
        <ReadingFields defaults={reading} value={data.presentation ?? {}}
          change={next=>change({presentation:Object.keys(next).length ? next : undefined})}/>
      </details>
      <button className="action primary" disabled={busy} onClick={close}>完成设置</button>
    </div>
  </div>;
}
