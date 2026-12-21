"use client";
import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

import { recordVisit } from "../../api/stats";

function source() {
  if (!document.referrer) return "direct";
  const ref = new URL(document.referrer);
  if (ref.origin===location.origin) return "internal";
  if (/(^|\.)(google\.[a-z.]+|bing\.com|baidu\.com|sogou\.com|duckduckgo\.com|so\.com)$/.test(ref.hostname)) return "search";
  if (/(^|\.)(weixin\.qq\.com|weibo\.com|zhihu\.com|x\.com|t\.co|reddit\.com|bilibili\.com)$/.test(ref.hostname)) return "social";
  return "external";
}

function sessionId() {
  const fresh = ()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");
  try {
    const key = "arkheon-visit";
    const id = sessionStorage.getItem(key) || fresh();
    sessionStorage.setItem(key,id);
    return id;
  } catch { return fresh(); }
}

export default function Tracker() {
  const path = usePathname();
  const previous = useRef("");
  useEffect(()=>{
    if (window.top!==window || navigator.doNotTrack==="1" ||
      ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)) return;
    function count() {
      if (document.visibilityState!=="visible" || previous.current===path) return;
      recordVisit(path,sessionId(),previous.current ? "internal" : source());
      previous.current=path;
    }
    count();
    document.addEventListener("visibilitychange",count);
    return ()=>document.removeEventListener("visibilitychange",count);
  },[path]);
  return null;
}
