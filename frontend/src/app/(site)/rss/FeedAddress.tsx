"use client";

import { useState } from "react";

export default function FeedAddress({url}:{url:string}) {
  const [notice,setNotice] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNotice("已复制订阅地址。");
    } catch {
      setNotice("请选中上方地址，手动复制到阅读器。");
    }
  }
  return <>
    <div className="flex flex-wrap items-center gap-4 border-t border-(--hair) py-5 mt-6">
      <a href="/rss.xml" type="application/rss+xml" className="select-all text-(--blue) hover:underline">{url}</a>
      <button className="sm:ml-auto rounded bg-(--blue) text-(--paper) px-5 py-3 hover:bg-(--ink)" onClick={copy}>复制地址</button>
    </div>
    <p role="status" className="text-sm text-(--muted) empty:hidden mb-5">{notice}</p>
  </>;
}
