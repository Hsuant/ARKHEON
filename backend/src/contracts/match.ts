import type { ArticleSummary } from "./article.ts";

export type SearchHit = ArticleSummary & { excerpt:string; chapterId?:string; chapterTitle?:string };
