import { useEffect, useRef, useState } from "react";
import type { Manuscript } from "../../../models/manuscript";
import { removeBackup, saveBackup } from "./backups";

export function useBackup(data:Manuscript,revision:number,dirty:boolean) {
  const key = useRef("");
  const last = useRef(0);
  const pending = useRef<()=>void>(undefined);
  const [unavailable,setUnavailable] = useState(false);
  // A client-side return to the library doesn't fire pagehide.
  useEffect(()=>()=>pending.current?.(),[]);
  useEffect(()=>{
    if (!dirty) {
      pending.current=undefined;
      if (key.current) void removeBackup(key.current).catch(()=>setUnavailable(true));
      return;
    }
    key.current ||= crypto.randomUUID();
    let written = false;
    function flush() {
      if (written) return;
      written=true;
      last.current=Date.now();
      void saveBackup({key:key.current,at:Date.now(),data,revision})
        .then(()=>setUnavailable(false),()=>setUnavailable(true));
    }
    pending.current=flush;
    const hidden = ()=>{ if (document.hidden) flush(); };
    // Keep a checkpoint even during uninterrupted typing.
    if (!last.current) last.current=Date.now();
    const timer = window.setTimeout(flush,Math.min(300,Math.max(0,last.current+2000-Date.now())));
    window.addEventListener("pagehide",flush);
    document.addEventListener("visibilitychange",hidden);
    return ()=>{
      clearTimeout(timer);
      window.removeEventListener("pagehide",flush);
      document.removeEventListener("visibilitychange",hidden);
    };
  },[data,revision,dirty]);
  return unavailable;
}
