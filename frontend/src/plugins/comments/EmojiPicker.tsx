import { useRef, useState, type RefObject } from "react";
import "./emoji.css";

const choices = [
  ["😊","微笑"],["😂","笑哭"],["🥰","喜欢"],["😎","酷"],["🤔","思考"],["😮","惊讶"],
  ["🥹","感动"],["😅","汗颜"],["😢","难过"],["😴","困了"],["🤗","拥抱"],["😉","眨眼"],
  ["👍","赞"],["👏","鼓掌"],["🙌","欢呼"],["🙏","感谢"],["🤝","握手"],["❤️","红心"],
  ["🎉","庆祝"],["✨","闪光"],["💡","灵感"],["📖","读书"],["☕","咖啡"],["🌱","新芽"],
];

export default function EmojiPicker({editor,disabled,change}:{
  editor:RefObject<HTMLTextAreaElement|null>;disabled:boolean;change:(value:string)=>void;
}) {
  const [open,setOpen] = useState(false);
  const [available,setAvailable] = useState(0);
  const toggle = useRef<HTMLButtonElement>(null);

  function insert(emoji:string) {
    const field = editor.current!;
    const {value,selectionStart:start,selectionEnd:end} = field;
    const next = value.slice(0,start)+emoji+value.slice(end);
    if (next.length>field.maxLength) return;
    change(next);
    setOpen(false);
    field.focus({preventScroll:true});
    requestAnimationFrame(()=>field.setSelectionRange(start+emoji.length,start+emoji.length));
  }

  return <div className="emoji-picker" onBlur={e=>{
    if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
  }} onKeyDown={e=>{
    if (open && e.key==="Escape") { setOpen(false); toggle.current?.focus(); }
  }}>
    <button type="button" ref={toggle} disabled={disabled} aria-expanded={open} onClick={()=>{
      const field = editor.current!;
      setAvailable(field.maxLength-field.value.length+field.selectionEnd-field.selectionStart);
      setOpen(!open);
    }}>
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5"/><path d="M8 14q4 5 8 0M9 9v1m6-1v1"/>
      </svg>表情
    </button>
    {open && <div className="emoji-grid" role="group" aria-label="插入表情">
      {choices.map(([emoji,name])=><button type="button" key={emoji} title={name} aria-label={name}
        disabled={disabled || emoji.length>available} onMouseDown={e=>e.preventDefault()}
        onClick={()=>insert(emoji)}>{emoji}</button>)}
      {available<2 && <small>请先删减内容或选中文字。</small>}
    </div>}
  </div>;
}
