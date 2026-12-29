import { loadIssue } from "../../api/read";
import ThemeHome from "../../themes/registry";
import { pageMetadata } from "../../shared/metadata";

export function generateMetadata() {
  return pageMetadata("/","ARKHEON — A Personal Journal","ARKHEON 的个人博客，收录研究笔记、项目记录与日常随笔。");
}

export default async function Home() {
  return <ThemeHome issue={await loadIssue()}/>;
}
