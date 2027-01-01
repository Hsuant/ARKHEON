import { circleUrl, friends, statusUrl } from "../../../api/friends";
import { pageDefaults } from "../../../contracts/pages";
import IndexLayout from "../../../shared/IndexLayout";
import { pageMetadata } from "../../../shared/metadata";
import "./links.css";

export function generateMetadata() {
  return pageMetadata("/links","友链 — ARKHEON","拜访朋友们的博客，阅读最近更新的文章，查看友链状态。");
}

export default async function Page() {
  const sites = await friends();
  return <IndexLayout view="custom" layout={{...pageDefaults("links"),title:"友链"}}>
    {(circleUrl || statusUrl) && <nav className="friend-services" aria-label="友链服务">
      {circleUrl && <a href={circleUrl}>
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="15"/><ellipse cx="24" cy="24" rx="24" ry="8" transform="rotate(-30 24 24)"/>
          <circle cx="42" cy="17" r="3" fill="currentColor"/>
        </svg>
        <span>朋友圈 <small>读朋友们的最新文章</small></span>
      </a>}
      {statusUrl && <a href={statusUrl}>
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <circle cx="24" cy="24" r="19" strokeDasharray="2 3"/>
          <path d="M2 25h13l5-11 8 20 5-9h13"/>
        </svg>
        <span>友链状态 <small>查看各站的可用性和响应时间</small></span>
      </a>}
    </nav>}
    {sites?.length ? <ul className="friend-list">
      {sites.map(({url,host,name,latency})=><li key={url}>
        <a href={url}>
          {name}{name!==host && <small>{host}</small>}
          {latency!==undefined && <small>{latency===-1 ? "上次检测不可达" : Math.round(latency*1000)+" ms"}</small>}
        </a>
      </li>)}
    </ul> : <p className="mt-8 text-(--muted)">{sites ? "暂时还没有公开的友链。" : "暂时无法读取列表，请稍后重试。"}</p>}
  </IndexLayout>;
}
