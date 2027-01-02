import Link from "next/link";
import { rssArticles, siteOrigin } from "../../../api/read";
import { pageDefaults } from "../../../contracts/pages";
import IndexLayout from "../../../shared/IndexLayout";
import { pageMetadata } from "../../../shared/metadata";
import { articlePath } from "../../../shared/paths";
import FeedAddress from "./FeedAddress";

export const dynamic = "force-dynamic";

export function generateMetadata() {
  return pageMetadata("/rss","RSS 订阅 — ARKHEON","用 RSS 阅读器订阅本站最近 20 篇公开文章的摘要。");
}

export default async function Page() {
  const [origin,articles] = await Promise.all([siteOrigin(),rssArticles()]);
  return <IndexLayout view="custom" layout={{...pageDefaults("rss"),title:"RSS 订阅"}}>
    <p>复制下方地址，在 RSS 阅读器里选择「添加订阅」并粘贴，即可收到本站最近 20 篇公开文章的摘要。</p>
    <FeedAddress url={origin+"/rss.xml"}/>
    {!!articles.length && <section className="page-block">
      <h2>最近更新</h2>
      <ul>{articles.slice(0,5).map(article=><li key={article.id}>
        <small><time dateTime={article.date}>{article.date.slice(0,10)}</time></small>
        <h3><Link href={articlePath(article.articleId)}>{article.title}</Link></h3>
      </li>)}</ul>
    </section>}
  </IndexLayout>;
}
