import { useAppearance } from "../features/appearance/Experience";
import { thumbnailUrl, previewUrl } from "../models/media";
import AppearanceMenu from "../features/appearance/AppearanceMenu";
import Link from "next/link";
import type { IndexView } from "../scene/IndexDirector";
import { sections, labels } from "./paths";

export function HomeNavigation() {
  const { config:{logo}, preview } = useAppearance();
  return (
  <header className="mast flex items-center justify-between">
    <a className="signature flex items-center" href="#cover" aria-label="ARKHEON 首页">
      {logo ? <img className="site-logo" width="35" height="35" alt="" src={preview ? previewUrl(logo,true) : thumbnailUrl(logo)}/> :
      <svg width="35" height="35" viewBox="0 0 36 36" aria-hidden="true">
        <path d="m18 3 16 9-16 9-16-9zM2 18l16 9 16-9M2 24l16 9 16-9"
          stroke="currentColor" fill="none" strokeWidth="1.8"/>
      </svg>}
      <span>A Personal Journal</span>
    </a>
    <nav className="flex" aria-label="首页导航">
      {sections.map((id,i) => i<2 ? <a key={id} href={"#"+id}>{labels[i]}</a> :
        <Link key={id} href={"/"+id}>{labels[i]}</Link>)}
      <Link href="/about">关于</Link>
    </nav>
    <div className="mast-actions">
      <Link className="search flex items-center gap-3" href="/search" aria-label="搜索文章">
        <span>搜索</span>
        <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="1.6" fill="none">
          <circle cx="10" cy="10" r="7.4"/><path d="m15.4 15.4 6 6"/>
        </svg>
      </Link>
      <AppearanceMenu/>
    </div>
  </header>
  );
}

export function IndexNavigation({ view, suffix }: {view:IndexView; suffix:string}) {
  const home = view==="archive" || view==="topics" ? "/#"+view : "/";
  return <header className="mast flex items-center justify-between">
    <Link className="catalog-brand" href={home} aria-label="返回首页">←　ARKHEON</Link>
    <nav className="flex" aria-label="全站导航">
      <Link href={"/topics"+suffix} aria-current={view==="topics" ? "page" : undefined}>专题</Link>
      <Link href={"/archive"+suffix} aria-current={view==="archive" ? "page" : undefined}>归档</Link>
      {view==="search" ? <a href="#query" aria-current="page">搜索</a> :
        <Link href={"/search"+suffix}>搜索</Link>}
      <Link href="/about" aria-current={view==="about" ? "page" : undefined}>关于</Link>
    </nav>
    <div className="mast-actions">
      <Link className="catalog-cover" href="/">返回封面 ↑</Link>
      <AppearanceMenu/>
    </div>
  </header>;
}
