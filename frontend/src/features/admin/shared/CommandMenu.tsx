import { useEffect, useRef, useState } from "react";
import Icon, {type IconName} from "./Icon";
import "./commands.css";

export type Command = {label:string;icon:IconName;run:()=>void};

export default function CommandMenu({commands,disabled=false}:{commands:Command[];disabled?:boolean}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query,search] = useState("");
  const [index,select] = useState(0);
  const [visible,setVisible] = useState(false);
  const rows = visible ? commands.filter(item=>item.label.includes(query.trim())) : [];

  function open() {
    if (document.querySelector("dialog[open]")) return;
    search("");
    select(0);
    setVisible(true);
  }
  useEffect(()=>{
    if (!visible) return;
    dialog.current?.showModal();
    input.current?.focus();
  },[visible]);
  useEffect(()=>{
    function shortcut(e:KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase()==="k" && !e.isComposing) {
        e.preventDefault();
        if (!disabled) open();
      }
    }
    window.addEventListener("keydown",shortcut);
    return ()=>window.removeEventListener("keydown",shortcut);
  },[disabled]);

  function choose(item:Command) {
    dialog.current?.close();
    if (!disabled) item.run();
  }

  return <>
    <button className="command-open" aria-label="快捷操作" aria-keyshortcuts="Control+k Meta+k" title="快捷操作 (Ctrl / ⌘ + K)"
      onClick={open} disabled={disabled}><Icon name="search" size={16}/><span>快捷操作</span><kbd>Ctrl K</kbd></button>
    {visible && <dialog ref={dialog} onClose={()=>setVisible(false)} className="commands" aria-label="快捷操作" onClick={e=>{
      if (e.target===e.currentTarget) dialog.current?.close();
    }}>
      <div className="command-filter">
        <Icon name="search"/>
        <input ref={input} aria-label="搜索操作" role="combobox" aria-expanded="true" aria-controls="command-list"
          aria-activedescendant={rows.length ? "command-"+index : undefined} placeholder="搜索操作…" value={query}
          onChange={e=>{search(e.target.value);select(0);}}
          onKeyDown={e=>{
            if (e.nativeEvent.isComposing || !rows.length) return;
            if (e.key==="Enter" && rows[index]) choose(rows[index]);
            if (e.key==="ArrowDown" || e.key==="ArrowUp") {
              e.preventDefault();
              const next = (index+(e.key==="ArrowDown" ? 1 : -1)+rows.length)%rows.length;
              select(next);
              document.getElementById("command-"+next)?.scrollIntoView({block:"nearest"});
            }
          }}/>
        <button aria-label="关闭快捷操作" onClick={()=>dialog.current?.close()}><Icon name="close" size={16}/></button>
      </div>
      <div role="listbox" aria-label="可用操作" id="command-list">
        {rows.map((item,i)=><button key={item.label} role="option" id={"command-"+i} tabIndex={-1}
          aria-selected={index===i} onPointerMove={()=>select(i)} onClick={()=>choose(item)}>
          <Icon name={item.icon}/>{item.label}
          {index===i && <kbd aria-hidden="true">↵</kbd>}
        </button>)}
        {!rows.length && <p role="status">没有匹配的操作</p>}
      </div>
    </dialog>}
  </>;
}
