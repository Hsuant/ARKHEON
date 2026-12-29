import type { ReadingConfig } from "./reading.ts";

export type Chapter = {
  id: string;
  title: string;
  paragraphs: string[];
  note?: string;
  markdown?: string;
};
export type ArticleSummary = {
  id: string;
  articleId?: string;
  title: string;
  summary: string;
  topic: string;
  date: string;
  author?: string;
  category?: string;
  tags?: string[];
  cover?: string;
};
export type Article = ArticleSummary & { presentation?:Partial<ReadingConfig>; chapters: Chapter[]; links?:Record<string,string> };
export type Issue = { volume:string; year:string; title:string; intro:string; articles:Article[] };
export type IssueIndex = Omit<Issue,"articles"> & {articles:ArticleSummary[]};
