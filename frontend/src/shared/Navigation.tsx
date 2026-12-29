import { useAppearance } from "../features/appearance/Experience";
import { thumbnailUrl, previewUrl } from "../models/media";
import AppearanceMenu from "../features/appearance/AppearanceMenu";
import PageMenu from "./PageMenu";
import Link from "next/link";
import type { IndexView } from "../scene/IndexDirector";
import type { HomeBlock } from "../contracts/home";

export function HomeNavigation({blocks}:{blocks:HomeBlock[]}) {
  const { config:{logo,design}, preview } = useAppearance();
  const prefetch = design==="minimal" ? false : undefined;
  return (
  <header className="mast flex items-center justify-between">
    <a className="signature flex items-center" href={"#"+blocks[0].id} aria-label="ARKHEON 首页">
      <img className="site-logo" width="35" height="35" alt=""
        src={logo ? (preview ? previewUrl(logo,true) : thumbnailUrl(logo)) : "/icon.svg"}/>
      <span>A Personal Journal</span>
    </a>
    <nav className="flex" aria-label="首页导航">
      {blocks.map(({id,label})=>id==="topics" || id==="archive"
        ? <Link key={id} data-sheet={id} prefetch={prefetch} href={"/"+id}>{label}</Link>
        : <a key={id} data-sheet={id} href={"#"+id}>{label}</a>)}
      <Link href="/about" prefetch={prefetch}>关于</Link>
    </nav>
    <div className="mast-actions">
      <PageMenu/>
      <Link className="search flex items-center gap-3" href="/search" prefetch={prefetch} aria-label="搜索文章">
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

export function IndexNavigation({ view, suffix }: {view:IndexView|"custom"; suffix:string}) {
  const {config} = useAppearance();
  return <header className="mast flex items-center justify-between">
    <Link className="catalog-brand" href="/" aria-label="返回首页">←<span>　ARKHEON</span></Link>
    <nav className="flex" aria-label="全站导航">
      <Link href={"/topics"+suffix} aria-current={view==="topics" ? "page" : undefined}>专题</Link>
      <Link href={"/archive"+suffix} aria-current={view==="archive" ? "page" : undefined}>归档</Link>
      {view==="search" ? <a href="#query" aria-current="page">搜索</a> :
        <Link href={"/search"+suffix}>搜索</Link>}
      <Link href="/about" aria-current={view==="about" ? "page" : undefined}>关于</Link>
    </nav>
    <div className="mast-actions">
      <PageMenu/>
      <Link className="catalog-cover" href="/">{config.design==="minimal" ? "返回首页" : "返回封面 ↑"}</Link>
      <AppearanceMenu/>
    </div>
  </header>;
}
