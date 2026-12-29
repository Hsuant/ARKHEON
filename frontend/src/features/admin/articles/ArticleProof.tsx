import type { ReadingConfig } from "../../../contracts/reading";
import { memo } from "react";
import type { ParsedChapter } from "../../../models/markdown";
import { tagList, validImage, type Manuscript } from "../../../models/manuscript";
import { previewUrl } from "../../../models/media";
import Markdown from "../../articles/Markdown";

export default memo(function ArticleProof({data,chapters,reading}:{data:Manuscript;chapters:ParsedChapter[];reading:ReadingConfig}) {
  const settings = {...reading,...data.presentation};
  return <article className="article-proof">
    <div className="proof-meta">{[data.topic || data.category,settings.date && data.date,settings.author && data.author].filter(Boolean).join("　/　")}</div>
    <h2>{data.title || "未命名文章"}</h2>
    {settings.cover && (data.cover.startsWith("data:image/webp;") || validImage(data.cover)) && <img className="proof-cover" src={previewUrl(data.cover)} alt=""/>}
    {(data.summary.trim() || chapters[0]?.excerpt) &&
      <p className="proof-summary">{data.summary.trim() || chapters[0].excerpt}</p>}
    {tagList(data.tags).length>0 && <div className="proof-tags">{tagList(data.tags).map(t=>"#"+t).join("　")}</div>}
    {chapters.map((chapter,i)=><section key={chapter.id} id={"proof-"+chapter.id}>
      <h3><i>{String(i+1).padStart(2,"0")}</i>{chapter.title}</h3>
      <Markdown text={chapter.markdown} preview/>
      {settings.notes && chapter.note && <aside>旁注　{chapter.note}</aside>}
    </section>)}
    {!chapters.length && <p className="empty-proof">开始写作后，正文和章节将在这里实时排版。</p>}
  </article>;
});
