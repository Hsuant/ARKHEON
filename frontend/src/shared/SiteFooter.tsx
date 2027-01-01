import Link from "next/link";
import type { FooterContent, FooterLink } from "../contracts/footerConfig";
import "./site-footer.css";

function Links({ links, preview }:{ links:FooterLink[];preview:boolean }) {
  return <ul>{links.map(({ label, href },i)=><li key={i}>
    {preview ? <a>{label}{href && !href.startsWith("/") && " ↗"}</a> :
      href==="/rss.xml" ? <a href={href} type="application/rss+xml">{label}</a> :
      href.startsWith("/") ? <Link href={href}>{label}</Link> :
      <a href={href}>{label} <span aria-hidden="true">↗</span></a>}
  </li>)}</ul>;
}

function BackToTop({ label }:{ label:string }) {
  return <a className="footer-top" href="#top" aria-label={label}>
    <svg viewBox="-100 -78 200 156" fill="none" aria-hidden="true">
      <g stroke="currentColor" strokeWidth=".65">
        <use href="/footer-rings.svg#rings"/>
      </g>
      <circle cx="70" cy="-36" r="3.2" fill="var(--gold)"/>
      <circle cx="-73" cy="37" r="2.4" fill="var(--gold)"/>
      <circle cx="0" cy="0" r="26" fill="var(--footer-ink)"/>
      <path d="M0 12V-12M-9 -3L0 -12L9 -3" stroke="var(--footer-paper)" strokeWidth="1.8"/>
    </svg>
    <span>{label}</span>
  </a>;
}

export default function SiteFooter({ content, preview=false }:{ content:FooterContent;preview?:boolean }) {
  const { brand, tagline, description, groups, copyright, topLabel } = content;
  const configured = new Set([...content.links,...groups.flatMap(group=>group.links)].map(link=>link.href.replace(/\/$/,"")));
  const links = content.links.concat([
    {label:"留言板",href:"/guestbook"},
    {label:"友链",href:"/links"},
    {label:"RSS 订阅",href:"/rss"},
  ].filter(link=>!configured.has(link.href)));
  return <footer className="site-footer" aria-label="站点页脚">
    <div className="footer-main">
      <div className="footer-brand">
        {preview ? <a>{brand}</a> : <Link href="/">{brand}</Link>}
        {description && <p>{description}</p>}
      </div>
      {groups.some(group=>group.links.length>0) && <nav aria-label="页脚导航">
        {groups.map(({ title, links },i)=>links.length>0 && <div key={i}>
          <h2>{title}</h2>
          <Links links={links} preview={preview}/>
        </div>)}
      </nav>}
      {topLabel && <BackToTop label={topLabel}/>}
    </div>
    {(copyright || links.length>0 || tagline) && <div className="footer-meta">
      {copyright && <small>
        <img src="/icon.svg" width="22" height="22" alt=""/>
        {copyright}
      </small>}
      {links.length>0 && <Links links={links} preview={preview}/>}
      {tagline && <i>{tagline}</i>}
    </div>}
  </footer>;
}
