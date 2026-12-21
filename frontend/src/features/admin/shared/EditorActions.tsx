import { useEffect, useEffectEvent, type ReactNode } from "react";
import Icon from "./Icon";

export function useEditorKeys(unsaved:boolean,save:()=>void) {
  const saveLatest = useEffectEvent(save);
  useEffect(()=>{
    function shortcut(event:KeyboardEvent) {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase()==="s") {
        event.preventDefault();
        if (!event.repeat && !event.isComposing) saveLatest();
      }
    }
    const warn = (event:BeforeUnloadEvent)=>event.preventDefault();
    // Client-side history traversal can skip beforeunload.
    const navigation = (window as Window & {navigation?:EventTarget}).navigation;
    function traverse(event:Event) {
      const {navigationType,destination} = event as Event & {navigationType:string;destination:{sameDocument:boolean}};
      if (navigationType==="traverse" && destination.sameDocument && event.cancelable &&
          !confirm("离开后将放弃未保存的修改，继续吗？")) event.preventDefault();
    }
    if (unsaved) navigation?.addEventListener("navigate",traverse);
    window.addEventListener("keydown",shortcut);
    if (unsaved) window.addEventListener("beforeunload",warn);
    return ()=>{
      navigation?.removeEventListener("navigate",traverse);
      window.removeEventListener("keydown",shortcut);
      window.removeEventListener("beforeunload",warn);
    };
  },[unsaved]);
}

type State = {dirty:boolean;changed:boolean;pending:boolean;status?:string;detail?:ReactNode};

export function SaveState({dirty,changed,pending,status,detail}:State) {
  return <div role="status" className="state" data-changed={dirty || changed}>
    {status ?? (pending ? "保存中…" : dirty ? "未保存" : changed ? "草稿已保存" : "已发布")}{detail}
  </div>;
}

export default function EditorActions({write,children,canPublish,...state}:State & {
  write:(action:"draft"|"publish")=>void;children?:ReactNode;canPublish?:boolean;
}) {
  return <>
    <SaveState {...state}/>
    {children}
    <button className="action" disabled={state.pending || !state.dirty} onClick={()=>write("draft")} title="Ctrl / ⌘ + S">
      <Icon name="save"/>保存草稿</button>
    <button className="action primary" disabled={state.pending || !(canPublish ?? (state.dirty || state.changed))}
      onClick={()=>write("publish")}><Icon name="send"/>发布</button>
  </>;
}
