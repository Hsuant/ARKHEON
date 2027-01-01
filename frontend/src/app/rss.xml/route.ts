import { rssArticles, siteOrigin } from "../../api/read";
import { articlePath } from "../../shared/paths";

export const dynamic = "force-static";
export const revalidate = 300;

function xml(text:string) {
  return text.replace(/[^\t\n\r\x20-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu,"")
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
}

export async function GET() {
  const [origin,articles] = await Promise.all([siteOrigin(),rssArticles()]);
  const items = articles.map(article=>{
    const url = origin+articlePath(article.articleId);
    const date = new Date(article.date);
    // RSS readers interpret the description as HTML after decoding XML.
    return `    <item>
      <title>${xml(article.title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <description>${xml(xml(article.summary))}</description>
      ${article.author ? "<dc:creator>"+xml(article.author)+"</dc:creator>" : ""}
      ${Number.isFinite(date.valueOf()) ? "<pubDate>"+date.toUTCString()+"</pubDate>" : ""}
    </item>`;
  });
  const feed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>ARKHEON</title>
    <link>${origin}/</link>
    <atom:link href="${origin}/rss.xml" rel="self" type="application/rss+xml"/>
    <description>ARKHEON 的个人博客，收录研究笔记、项目记录与日常随笔。</description>
    <language>zh-CN</language>
${items.join("\n")}
  </channel>
</rss>`;
  return new Response(feed,{headers:{"Content-Type":"application/rss+xml; charset=utf-8","Cache-Control":"no-cache"}});
}
