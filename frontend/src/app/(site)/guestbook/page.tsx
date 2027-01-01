import { loadLayout } from "../../../api/read";
import { guestbook } from "../../../contracts/comments";
import { pageDefaults } from "../../../contracts/pages";
import Comments from "../../../plugins/comments/Comments";
import IndexLayout from "../../../shared/IndexLayout";
import { pageMetadata } from "../../../shared/metadata";

export function generateMetadata() {
  return pageMetadata(guestbook,"留言板 — ARKHEON","给博主留言，或与其他读者聊聊最近的阅读和生活。");
}

export default async function Page() {
  const { plugins } = await loadLayout();
  return <IndexLayout view="custom" layout={{...pageDefaults("guestbook"),title:"留言板"}}>
    {plugins.comments?.enabled ? <Comments article={guestbook}/> : <p>留言板暂未开放。</p>}
  </IndexLayout>;
}
