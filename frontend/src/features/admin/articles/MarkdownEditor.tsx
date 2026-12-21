import { useRef } from "react";
import type { ParsedChapter } from "../../../models/markdown";
import Icon from "../shared/Icon";
import { MediaPicker } from "../media/MediaPicker";
import { mediaUrl } from "../../../models/media";

const tools = [
  ["章节","H2","## ","章节标题",""],
  ["加粗","B","**","粗体","**"],
  ["斜体","I","*","斜体","*"],
  ["引用","❝","> ","引用",""],
  ["列表","☷","- ","条目",""],
  ["行内代码","<>","`","代码","`"],
  ["代码块","{ }","```\n","代码","\n```"],
  ["链接","链接","[","链接文字","](https://)"],
  ["外链图片","外链图","![","图片说明","](https://)"],
  ["旁注","旁注","> [!note] ","注释内容",""],
];

export default function MarkdownEditor({value,change,chapters}:{
  value:string; change:(markdown:string)=>void; chapters:ParsedChapter[];
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  function insert([label,,prefix,sample,suffix]:string[]) {
    const el = input.current!;
    const {selectionStart:start,selectionEnd:end} = el;
    const selected = value.slice(start,end) || sample;
    const text = label==="图片" ? selected.replace(/[\\[\]]/g,"\\$&") : selected;
    const block = ["章节","引用","列表","旁注","代码块"].includes(label);
    const before = block && start && value[start-1]!=="\n" ? "\n\n" : "";
    const after = block && value[end]!=="\n" ? "\n\n" : "";
    change(value.slice(0,start)+before+prefix+text+suffix+after+value.slice(end));
    const position = start+before.length+prefix.length;
    requestAnimationFrame(()=>{el.focus();el.setSelectionRange(position,position+text.length);});
  }
  return <div className="source-pane">
    <div className="format-bar">
      {tools.map(tool=><button key={tool[0]} title={tool[0]} aria-label={tool[0]} onClick={()=>insert(tool)}>{tool[1]}</button>)}
      <MediaPicker choose={item=>insert(["图片","","![",item.alt || item.name,"]("+mediaUrl(item.id)+")"])}>
        <Icon name="media" size={15}/>图片
      </MediaPicker>
    </div>
    <textarea ref={input} aria-label="Markdown 正文" value={value} onChange={e=>change(e.target.value)}
      placeholder={"## 第一章\n\n在这里开始写作。用 ## 划分章节，用 > [!note] 添加旁注。"} spellCheck={false}/>
    <div className="source-foot">
      <label><Icon name="blocks" size={15}/>目录 · {chapters.length}
        <select aria-label="章节目录" value="" onChange={e=>{
          const el = input.current!;
          const chapter = chapters[Number(e.target.value)];
          el.focus();
          el.setSelectionRange(chapter.offset,chapter.offset);
          // Measure wrapped lines at the editor's actual width before jumping.
          const mirror = el.cloneNode() as HTMLTextAreaElement;
          mirror.style.cssText="position:absolute;visibility:hidden;flex:none;height:0;width:"+el.offsetWidth+"px";
          mirror.value=value.slice(0,chapter.offset);
          el.after(mirror);
          const style = getComputedStyle(mirror);
          el.scrollTop=mirror.scrollHeight-parseFloat(style.paddingTop)-parseFloat(style.paddingBottom)-parseFloat(style.lineHeight);
          mirror.remove();
          const preview = document.getElementById("proof-"+chapter.id);
          preview?.scrollIntoView({block:"start"});
        }}>
          <option value="" disabled>定位章节</option>
          {chapters.map((chapter,i)=><option key={chapter.id} value={i}>{i+1}　{chapter.title}</option>)}
        </select>
      </label>
      <span>{value.replace(/\s/g,"").length} 字</span>
    </div>
  </div>;
}
