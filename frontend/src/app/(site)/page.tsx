import { loadIssue } from "../../api/read";
import Journal from "../../features/home/Journal";
import { pageMetadata } from "../../shared/metadata";

export function generateMetadata() {
  return pageMetadata("/","ARKHEON — A Personal Journal","ARKHEON 的个人博客，收录研究笔记、项目记录与日常随笔。");
}

export default async function Home() {
  const issue = await loadIssue();
  return <Journal issue={issue} />;
}
