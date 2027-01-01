import type { Article } from "../contracts/article.ts";

import type { SearchHit } from "../contracts/match.ts";
export type { SearchHit } from "../contracts/match.ts";

function blocksFor(article:Omit<Article,"articleId">) {
  const { chapters } = article;
  const meta = [article.title,article.author,article.topic,article.category,...(article.tags ?? [])].join(" ");
  return [
    { text:article.summary, chapter:undefined },
    ...chapters.flatMap(chapter => [chapter.title,...chapter.paragraphs,chapter.note ?? ""]
      .map(text => ({text,chapter}))),
    { text:meta, chapter:undefined },
  ];
}

export function searchText(article:Omit<Article,"articleId">) {
  return blocksFor(article).map(block=>block.text.toLowerCase()).join("\n");
}

export function matchArticle(article:Article, terms:string[]): SearchHit | null {
  const { chapters, ...summary } = article;
  const blocks = blocksFor(article);
  const found = new Set<string>();
  let best = blocks[0], score = 0, position = 0;
  for (const block of blocks) {
    const lower = block.text.toLowerCase();
    let hits = 0, first = lower.length;
    for (const term of terms) {
      const offset = lower.indexOf(term);
      if (offset === -1) continue;
      hits++;
      found.add(term);
      first = Math.min(first,offset);
    }
    if (hits>score) {
      best = block;
      position = first;
      score = hits;
    }
  }
  if (found.size !== terms.length) return null;
  const start = Math.max(0,position-32);
  const end = start+Math.max(112,...terms.map(t=>t.length+50));
  let excerpt = (start ? "…" : "")+best.text.slice(start,end)+(end<best.text.length ? "…" : "");
  if (best===blocks.at(-1)) excerpt = article.summary;
  if (best.chapter && best.text===best.chapter.title) {
    const intro = best.chapter.paragraphs[0];
    excerpt = intro.slice(0,112)+(intro.length>112 ? "…" : "");
  }
  return { ...summary, excerpt, chapterId:best.chapter?.id, chapterTitle:best.chapter?.title };
}
