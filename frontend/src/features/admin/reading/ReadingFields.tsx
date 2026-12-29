import { useContext } from "react";
import type { ReadingConfig } from "../../../contracts/reading";
import { CommentsEnabled } from "../shared/AdminNavigation";
import { Toggle } from "../shared/Controls";
import "./reading-fields.css";

const templates = {immersive:"沉浸式",simple:"简洁单栏"};
const labels = {
  cover:"文章封面图",author:"作者",date:"发布日期",toc:"章节目录",progress:"阅读进度",
  notes:"章节旁注",animated:"3D 与章节动效",related:"相关文章",adjacent:"上一篇与下一篇",comments:"读者评论",
};

export default function ReadingFields({value,defaults,change}:{
  value:Partial<ReadingConfig>;defaults?:ReadingConfig;change:(next:Partial<ReadingConfig>)=>void;
}) {
  const installed = useContext(CommentsEnabled);
  function update(key:keyof ReadingConfig,option:string|boolean) {
    const next = {...value};
    if (option==="") delete next[key];
    else Object.assign(next,{[key]:option});
    change(next);
  }
  return <div className="reading-fields">
    <label>阅读模板
      <select value={value.template ?? ""} onChange={e=>update("template",e.target.value)}>
        {defaults && <option value="">继承（{templates[defaults.template]}）</option>}
        <option value="immersive">{templates.immersive}</option>
        <option value="simple">{templates.simple}</option>
      </select>
    </label>
    {(Object.keys(labels) as (keyof typeof labels)[]).map(key=>defaults ?
      <label key={key}>{labels[key]}
        <select value={value[key]===undefined ? "" : String(value[key])}
          onChange={e=>update(key,e.target.value==="" ? "" : e.target.value==="true")}>
          <option value="">继承（{defaults[key] ? "开启" : "关闭"}）</option>
          <option value="true">开启</option><option value="false">关闭</option>
        </select>
      </label> :
      <div key={key}>{labels[key]}<Toggle label={labels[key]} on={!!value[key]} change={()=>update(key,!value[key])}/></div>)}
    {!installed && <small>评论插件未启用。启用并发布插件后，评论设置才会生效。</small>}
    {defaults && <button disabled={!Object.keys(value).length} onClick={()=>change({})}>全部继承全站设置</button>}
  </div>;
}
