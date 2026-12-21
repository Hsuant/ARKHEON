"use client";

export default function GlobalError({retry}:{retry:()=>void}) {
  return <html lang="zh-CN">
    <body>
      <main role="alert">
        <h1>页面暂时无法加载</h1>
        <p>请检查连接后再试。</p>
        <button onClick={()=>retry()}>重新加载</button>
      </main>
    </body>
  </html>;
}
