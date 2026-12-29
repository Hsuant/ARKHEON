"use client";

import Link from "next/link";
import { useState } from "react";
import { loadDashboard } from "../../../api/stats";
import Rail from "../shared/Rail";
import Icon from "../shared/Icon";
import { sizeLabel } from "../shared/format";
import { count, clock, type Overview, type Report } from "./model";
import Trend from "./Trend";
import Sources from "./Sources";
import "./dashboard.css";

function Modules({site}:{site:Overview}) {
  const rows = [
    ["articles","已发布文章",count(site.articles),site.external ? "外部内容源" : site.drafts+" 篇待发布"],
    ["media","媒体资源",count(site.media.count),"占用 "+sizeLabel(site.media.bytes)],
    ["themes","当前主题",site.theme,site.scene],
    ["plugins","启用插件",count(site.enabled),"共安装 "+site.installed+" 款"],
  ] as const;
  return <div className="dash-modules">
    {rows.map(([id,label,value,detail])=><Link key={id} href={"/admin/"+id}>
      <span><Icon name={id} size={17}/>{label}</span>
      <strong>{value}</strong><small>{detail}</small>
    </Link>)}
  </div>;
}

const routes:Record<string,string> = {
  pages:"pages",reading:"reading",home:"home",settings:"settings",
  articles:"articles",media:"media",plugins:"plugins",theme:"themes",about:"?tab=profile",footer:"?tab=footer",
};

function Feed({report}:{report:Report}) {
  const [more,expand] = useState(false);
  return <>
    <section className="dash-ranking">
      <div className="dash-heading"><h2>文章阅读排行</h2>
        {report.ranking.length>5 && <button onClick={()=>expand(!more)}>{more ? "收起":"查看全部 "+report.ranking.length+" 篇"}</button>}
      </div>
      {report.ranking.length ? <ol>{report.ranking.slice(0,more ? 10 : 5).map((item,i)=><li key={item.id}>
        <i>{String(i+1).padStart(2,"0")}</i>
        <a href={"/articles/"+encodeURIComponent(item.id)} target="_blank" rel="noopener">{item.title}
          <b style={{width:100*item.views/report.ranking[0].views+"%"}}/>
        </a><span>{count(item.views)}</span>
      </li>)}</ol> : <p>所选时段内，已发布的文章还没有阅读记录。</p>}
    </section>
    <section className="dash-activity">
      <div className="dash-heading"><h2>近期动态</h2><span>编辑室</span></div>
      {report.activity.length ? <ul>{report.activity.map((item,i)=><li key={i}>
        <Link href={"/admin"+(routes[item.area].startsWith("?") ? "" : "/")+routes[item.area]}>
          <span>{item.action}</span>{item.detail}
        </Link>
        <time>{clock(item.at)}</time>
      </li>)}</ul> : <p>保存、发布和媒体操作会显示在这里。</p>}
    </section>
  </>;
}

export default function Dashboard({initial}:{initial:Report}) {
  const [data,show] = useState(initial);
  const [loading,load] = useState(false);
  const [error,fail] = useState("");
  async function refresh(days:number) {
    load(true);
    fail("");
    try {
      const report = await loadDashboard(days);
      if (!report) {location.reload();return;}
      show(report);
    } catch { fail("更新失败，已保留上次数据。请稍后重试。"); }
    finally { load(false); }
  }

  const {overview,system} = data;
  return <div className="studio workspace dashboard">
    <Rail page="dashboard"/>
    <main>
      <header className="toolbar">
        <div className="location">编辑室 <span>/</span> 控制面板</div>
        <button className="dash-refresh" disabled={loading} onClick={()=>refresh(data.days)} aria-label="刷新统计">
          <Icon name="reset" size={16}/>{loading ? "更新中…" : clock(data.now)+" 更新"}</button>
        <Link className="action" href="/admin/media"><Icon name="media"/>媒体库</Link>
        {!overview.external && <Link className="action primary" href="/admin/articles?new=1"><Icon name="plus"/>写文章</Link>}
      </header>
      <div className="dash-content">
        {error && <p role="alert">{error}</p>}
        <div className="dash-top">
          <h1>站点概览</h1>
          <div>{[7,30,90].map(n=><button key={n} aria-pressed={n===data.days} disabled={loading}
            onClick={()=>refresh(n)}>近 {n} 天</button>)}</div>
        </div>
        <Modules site={overview}/>
        <div className="dash-grid" aria-busy={loading}>
          <Trend key={data.days} series={data.series} previous={data.previous}/>
          <Sources items={data.sources}/>
          <Feed report={data}/>
        </div>
        <section className="dash-system">
          <h2>系统运行状态</h2>
          <span role={error ? "alert" : undefined}>{error ? "连接异常" : "服务在线"}</span>
          <div>运行 {Math.floor(system.uptime/3600)} 小时 {Math.floor(system.uptime/60)%60} 分钟</div>
          <div>进程内存 {sizeLabel(system.memory)}</div><div>SQLite {sizeLabel(system.database)}</div>
        </section>
      </div>
    </main>
  </div>;
}
