import Link from "next/link";
import { useAppearance } from "../features/appearance/Experience";
import "./page-menu.css";

export default function PageMenu() {
  const {pages} = useAppearance();
  if (!pages.length) return null;
  return <>
    <button className="pages-trigger" popoverTarget="pages-menu" aria-label="更多页面">更多</button>
    <div id="pages-menu" popover="auto" aria-label="更多页面" data-lenis-prevent="">
      {pages.map(page=><Link key={page.id} href={"/"+page.id} prefetch={false}
        onClick={e=>e.currentTarget.parentElement?.hidePopover()}>{page.title}</Link>)}
    </div>
  </>;
}
